import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import * as authController from "./auth.controller.js"
import {
  loginSchema,
  registerSchema,
  updatePasswordSchema,
  updateProfileSchema,
} from "./auth.schema.js";

const router = Router();

// Brute-force attack rokne ke liye login/register pe rate limit (15 min me max 20 attempts)

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: "Too many auth attempts, please try again later" },
});

const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { success: false, message: "Too many token refresh requests, please try again later" },
});

router.post("/register", authLimiter, validateBody(registerSchema), authController.register);
router.post("/login", authLimiter, validateBody(loginSchema), authController.login);
router.post("/refresh", refreshLimiter, authController.refresh);
router.post("/logout", authController.logout);
router.get("/me", authenticate, authController.me);
router.patch("/profile", authenticate, validateBody(updateProfileSchema), authController.updateProfile);
router.post("/password", authLimiter, authenticate, validateBody(updatePasswordSchema), authController.updatePassword);

// Google OAuth2 (Login & Auto-Register)
router.get("/google", authController.googleStart);
router.get("/google/callback", authController.googleCallback);
router.post("/oauth/exchange", authLimiter, authController.oauthExchange);

export default router;