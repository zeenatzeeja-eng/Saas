// Premium plans ke default rules (design: docs/premium-plans.md).
// Asal rules database mein hain taake super admin unhein badal sake; ye defaults
// sirf naye plans banane aur purane plans ke missing fields bharne ke liye hain.

export const PLAN_KEYS = ["free", "pro", "business"];

// Numbers a plan allows. maxProducts null = unlimited.
export const LIMIT_KEYS = ["maxProducts", "aiCredits", "staffSeats"];

// On/off features. Some are built in later phases; the switch exists from day one
// so plans can be set up once.
export const FEATURE_KEYS = [
	"premiumThemes",
	"removeBranding",
	"tracking",
	"abandonedCartEmails",
	"advancedReports",
	"productReviews",
	"customDomain",
];

const features = (on, except = []) =>
	Object.fromEntries(FEATURE_KEYS.map((k) => [k, on && !except.includes(k)]));

// Prices are in paisa, like product prices (Rs 2,500 = 250000).
export const PLAN_DEFAULTS = {
	free: {
		name: "Free",
		sortOrder: 0,
		priceMonthly: 0,
		trialDays: 0,
		limits: { maxProducts: 20, aiCredits: 10, staffSeats: 0 },
		features: features(false),
	},
	pro: {
		name: "Pro",
		sortOrder: 1,
		priceMonthly: 250000,
		trialDays: 14,
		limits: { maxProducts: 500, aiCredits: 200, staffSeats: 2 },
		features: features(true, ["customDomain"]),
	},
	business: {
		name: "Business",
		sortOrder: 2,
		priceMonthly: 600000,
		trialDays: 14,
		limits: { maxProducts: null, aiCredits: 1000, staffSeats: 10 },
		features: features(true),
	},
};
