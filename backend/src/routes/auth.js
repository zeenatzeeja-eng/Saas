import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/authenticate.js";
import { forgotLimiter, loginLimiter, registerLimiter, resetLimiter } from "../middleware/rateLimit.js";
import { registerSchema, loginSchema, forgotSchema, resetSchema } from "../validators/auth.js";
import {
	register,
	login,
	logout,
	me,
	forgotPassword,
	resetPassword,
} from "../controllers/authControllers.js";

const router = Router();

router.post("/register", registerLimiter, validate(registerSchema), register);
router.post("/login", loginLimiter, validate(loginSchema), login);
router.post("/logout", logout);
router.get("/me", authenticate, me);
router.post("/forgot-password", forgotLimiter, validate(forgotSchema), forgotPassword);
router.post("/reset-password", resetLimiter, validate(resetSchema), resetPassword);

export default router;
