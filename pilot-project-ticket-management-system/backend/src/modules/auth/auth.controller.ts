import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { env } from "../../config/env.js";
import * as authService from "./auth.service.js";

const BASE_COOKIE_OPTIONS = {
  httpOnly: true, // Browser JS (document.cookie) isko padh nahi sakta -> XSS se safe!
  sameSite: "lax" as const, // CSRF protection ke saath cross-port localhost pe kaam karta hai
  secure: env.NODE_ENV === "production",
  path: "/",
};

export function setAuthCookies(res: Response, token: string, refreshToken: string) {
  res.cookie("token", token, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: 15 * 60 * 1000, // 15 minutes
  });
  res.cookie("refreshToken", refreshToken, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const { user, token, refreshToken } = await authService.registerUser(req.body);
    setAuthCookies(res, token, refreshToken);
    res.status(201).json({ success: true, user, token, refreshToken });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { user, token, refreshToken } = await authService.loginUser(req.body);
    setAuthCookies(res, token, refreshToken);
    res.json({ success: true, user, token, refreshToken });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const rawRefreshToken =
      (req.cookies?.refreshToken as string | undefined) ??
      (req.body?.refreshToken as string | undefined);
    const { token, refreshToken } = await authService.refreshSession(rawRefreshToken);
    setAuthCookies(res, token, refreshToken);
    res.json({ success: true, token, refreshToken });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response) {
  const rawRefreshToken =
    (req.cookies?.refreshToken as string | undefined) ??
    (req.body?.refreshToken as string | undefined);
  await authService.revokeRefreshToken(rawRefreshToken);
  res.clearCookie("token", { path: "/" });
  res.clearCookie("refreshToken", { path: "/" });
  res.json({ success: true, message: "Logged out successfully" });
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.getCurrentUser(req.user!.userId);
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}

export function googleStart(_req: Request, res: Response, next: NextFunction) {
  try {
    const state = crypto.randomBytes(24).toString("hex");
    res.cookie("oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      maxAge: 10 * 60 * 1000, // 10 minutes
      path: "/",
    });
    const url = authService.buildGoogleAuthUrl(state);
    res.redirect(url);
  } catch (err) {
    next(err);
  }
}

export async function googleCallback(req: Request, res: Response) {
  const frontendUrl = env.FRONTEND_URL;
  const code = req.query.code as string | undefined;
  const state = req.query.state as string | undefined;
  const expectedState = req.cookies?.oauth_state as string | undefined;

  res.clearCookie("oauth_state", { path: "/" });

  if (!code || !state || !expectedState || state !== expectedState) {
    return res.redirect(`${frontendUrl}/login?error=Google+authentication+session+expired.+Please+try+again.`);
  }

  try {
    const { user } = await authService.googleLoginOrRegister(code);
    // Cross-domain safe: pass a 60s signed exchange code to frontend /auth/callback
    // so HttpOnly cookies are set directly on the frontend domain (works on Render <-> Vercel AND localhost!)
    const exchangeCode = authService.createOAuthExchangeCode(user.id, user.role);
    return res.redirect(`${frontendUrl}/auth/callback?code=${encodeURIComponent(exchangeCode)}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Google sign-in failed";
    return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(message)}`);
  }
}

export async function oauthExchange(req: Request, res: Response, next: NextFunction) {
  try {
    const code = req.body?.code as string | undefined;
    const { user, token, refreshToken } = await authService.exchangeOAuthCode(code);
    setAuthCookies(res, token, refreshToken);
    res.json({ success: true, user, token, refreshToken });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.updateProfile(req.user!.userId, req.body.name);
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}

export async function updatePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.setAccountPassword(
      req.user!.userId,
      req.body.newPassword,
      req.body.currentPassword
    );
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}
