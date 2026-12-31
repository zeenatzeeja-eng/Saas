import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";
import { cleanDescription } from "../utils/sanitizeDescription.js";
import { aiCreditsOf, currentPlan, refundAiCredit, takeAiCredit } from "./accessService.js";
import { aiEnabled, writeProductDescription } from "./aiService.js";

// "Write with AI" on the product form (docs/premium-plans.md, step 6).

export async function aiWritingStatus(storeId) {
	const store = await Store.findById(storeId).select("planId subscription aiUsage").populate("planId");
	if (!store) throw new AppError(404, "Store not found");
	return { enabled: aiEnabled(), credits: aiCreditsOf(store, await currentPlan(store)) };
}

// One credit per answer: taken first, given back if the AI fails.
export async function describeProduct(storeId, details) {
	if (!aiEnabled()) throw new AppError(503, "AI writing is not set up on this server yet");
	const credit = await takeAiCredit(storeId);
	try {
		const { html } = await writeProductDescription(details);
		return { description: cleanDescription(html), credits: { used: credit.used, limit: credit.limit } };
	} catch (err) {
		await refundAiCredit(storeId, credit.month);
		throw err;
	}
}
