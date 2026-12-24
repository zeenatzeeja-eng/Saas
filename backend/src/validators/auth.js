import { z } from "zod";

const email = z.string().trim().toLowerCase().email().max(254);

// Unknown keys (like "role") are stripped by zod, so they never reach the database.
export const registerSchema = z.object({
	name: z.string().trim().min(2).max(80),
	email,
	password: z.string().min(8).max(72), // bcrypt only uses the first 72 bytes
});

export const forgotSchema = z.object({ email });

export const resetSchema = z.object({
	token: z.string().regex(/^[a-f0-9]{64}$/, "This reset link is invalid"),
	password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

export const loginSchema = z.object({
	email,
	password: z.string().min(1).max(72),
});
