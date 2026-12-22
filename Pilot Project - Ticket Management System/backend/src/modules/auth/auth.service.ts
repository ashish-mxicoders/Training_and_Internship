import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import type { Role } from "../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function signAccessToken(userId: string, role: Role): string {
  const options: SignOptions = {
    expiresIn: env.ACCESS_TOKEN_EXPIRES_IN as NonNullable<SignOptions["expiresIn"]>,
  };
  return jwt.sign({ userId, role }, env.JWT_SECRET, options);
}

function signRefreshToken(userId: string, role: Role): string {
  const options: SignOptions = {
    expiresIn: env.REFRESH_TOKEN_EXPIRES_IN as NonNullable<SignOptions["expiresIn"]>,
  };
  return jwt.sign(
    { userId, role, jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    options
  );
}

// Reusable helper: OAuth aur Local Login/Register dono yahi use karenge
export async function issueTokenPair(userId: string, role: Role) {
  const token = signAccessToken(userId, role);
  const refreshToken = signRefreshToken(userId, role);

  await prisma.refreshToken.create({
    data: {
      tokenHash: hashToken(refreshToken),
      userId,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  });

  return { token, refreshToken };
}

export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (existing) {
    throw new AppError(409, "Email is already registered.");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      authProvider: "LOCAL",
    },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });

  const tokens = await issueTokenPair(user.id, user.role);
  return { user, ...tokens };
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (!user || !user.isActive) {
    throw new AppError(401, "Invalid email or password");
  }

  // Google-only user ke paas passwordHash null hoga — bcrypt crash se bachao!
  if (user.authProvider === "GOOGLE" || !user.passwordHash) {
    throw new AppError(
      400,
      "This account uses Google Sign-In. Please continue with Google."
    );
  }

  const isMatch = await bcrypt.compare(input.password, user.passwordHash);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password");
  }

  const tokens = await issueTokenPair(user.id, user.role);
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    ...tokens,
  };
}

export async function refreshSession(rawRefreshToken: string | undefined) {
  if (!rawRefreshToken) {
    throw new AppError(401, "Refresh token missing.");
  }

  let decoded: { userId: string; role: Role };
  try {
    decoded = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET) as {
      userId: string;
      role: Role;
    };
  } catch {
    throw new AppError(401, "Invalid or expired refresh token.");
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, role: true, isActive: true } } },
  });

  if (!stored) {
    throw new AppError(401, "Refresh token revoked or expired.");
  }

  // Reuse detection: agar pehle se revoked refresh token dubara replay ho -> potential theft,
  // is user ke saare active refresh sessions revoke kar do!
  if (stored.revokedAt) {
    await prisma.refreshToken
      .updateMany({
        where: { userId: stored.user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
    throw new AppError(401, "Refresh token reuse detected. Please log in again.");
  }

  if (stored.expiresAt < new Date() || !stored.user.isActive) {
    throw new AppError(401, "Refresh token revoked or expired.");
  }

  // Token Rotation: purana refresh token revoke karo aur naya pair issue karo
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  return issueTokenPair(decoded.userId, stored.user.role);
}

export async function revokeRefreshToken(rawRefreshToken: string | undefined) {
  if (!rawRefreshToken) return;
  await prisma.refreshToken
    .updateMany({
      where: { tokenHash: hashToken(rawRefreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    })
    .catch(() => {});
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      authProvider: true,
      avatarUrl: true,
      passwordHash: true,
      createdAt: true,
    },
  });
  if (!user) throw new AppError(404, "User not found.");
  const { passwordHash, ...safeUser } = user;
  return { ...safeUser, hasPassword: Boolean(passwordHash) };
}

function getGoogleOAuthClient() {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new AppError(503, "Google OAuth is not configured on the server.");
  }
  return new OAuth2Client(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_CALLBACK_URL
  );
}

export function buildGoogleAuthUrl(state: string): string {
  const client = getGoogleOAuthClient();
  return client.generateAuthUrl({
    access_type: "offline",
    prompt: "select_account",
    scope: ["openid", "email", "profile"],
    state,
  });
}

export async function googleLoginOrRegister(code: string) {
  const client = getGoogleOAuthClient();
  const { tokens } = await client.getToken(code);

  if (!tokens.id_token) {
    throw new AppError(401, "Google did not return an ID token.");
  }

  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: env.GOOGLE_CLIENT_ID!,
  });

  const payload = ticket.getPayload();
  if (!payload?.email || !payload.email_verified || !payload.sub) {
    throw new AppError(401, "Google account email is not verified.");
  }

  const email = payload.email.toLowerCase();
  const googleId = payload.sub;
  const name = payload.name ?? email.split("@")[0] ?? "User";
  const avatarUrl = payload.picture ?? null;

  let user = await prisma.user.findFirst({
    where: { OR: [{ googleId }, { email }] },
  });

  if (user) {
    if (!user.isActive) {
      throw new AppError(403, "Your account has been deactivated. Contact admin.");
    }

    if (!user.googleId) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId,
          avatarUrl: user.avatarUrl ?? avatarUrl,
          authProvider: user.passwordHash ? "BOTH" : "GOOGLE",
        },
      });
    }
  } else {
    user = await prisma.user.create({
      data: {
        name,
        email,
        googleId,
        avatarUrl,
        passwordHash: null,
        authProvider: "GOOGLE",
        role: "USER",
      },
    });
  }

  const authTokens = await issueTokenPair(user.id, user.role);
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    ...authTokens,
  };
}

// Short-lived (60s) signed exchange token for cross-domain OAuth redirects (Render <-> Vercel)
export function createOAuthExchangeCode(userId: string, role: Role): string {
  return jwt.sign({ userId, role, type: "oauth_exchange" }, env.JWT_SECRET, {
    expiresIn: "60s",
  });
}

export async function exchangeOAuthCode(code: string | undefined) {
  if (!code) {
    throw new AppError(400, "Missing OAuth exchange code.");
  }

  let decoded: { userId: string; role: Role; type?: string };
  try {
    decoded = jwt.verify(code, env.JWT_SECRET) as {
      userId: string;
      role: Role;
      type?: string;
    };
  } catch {
    throw new AppError(401, "OAuth session expired. Please sign in again.");
  }

  if (decoded.type !== "oauth_exchange") {
    throw new AppError(401, "Invalid OAuth exchange token.");
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new AppError(403, "Your account is unavailable or deactivated.");
  }

  const tokens = await issueTokenPair(user.id, user.role);
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    ...tokens,
  };
}

export async function updateProfile(userId: string, name: string) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { name },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      authProvider: true,
      avatarUrl: true,
      passwordHash: true,
      createdAt: true,
    },
  });
  const { passwordHash, ...safeUser } = user;
  return { ...safeUser, hasPassword: Boolean(passwordHash) };
}

export async function setAccountPassword(
  userId: string,
  newPassword: string,
  currentPassword?: string
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(404, "User not found.");

  // Agar user ke paas pehle se password hai, toh current password verify karna zaroori hai
  if (user.passwordHash) {
    if (!currentPassword) {
      throw new AppError(400, "Current password is required.");
    }
    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new AppError(400, "Current password is incorrect.");
    }
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash,
      authProvider: user.googleId ? "BOTH" : "LOCAL",
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      authProvider: true,
      avatarUrl: true,
      createdAt: true,
    },
  });

  // Password change par baaki saare existing refresh sessions revoke kar do
  await prisma.refreshToken
    .updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
    .catch(() => {});

  return { ...updated, hasPassword: true };
}