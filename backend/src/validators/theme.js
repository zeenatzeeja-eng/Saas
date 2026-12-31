// Theme presets. The keys must match frontend/src/features/storefront/themes/presets.js,
// which holds the actual colors, fonts and layout for each key.
export const THEME_KEYS = ["blush", "minimal", "luxe", "botanical", "fresh", "lavender", "bold", "festive", "clinical"];
export const DEFAULT_THEME = "blush";
// Pro / Business themes (plan feature "premiumThemes"). Keep in step with "premium: true"
// in frontend/src/features/storefront/themes/presets.js.
export const PREMIUM_THEMES = ["luxe", "botanical", "bold", "festive"];

// Seller's tweaks on top of the theme (saved with the home layout, so they go
// through draft and publish). "theme" means: use the theme's own choice.
export const STYLE_OPTIONS = {
	fonts: ["theme", "elegant", "modern", "classic", "soft", "bold"],
	corners: ["theme", "sharp", "soft", "round"],
	buttons: ["theme", "solid", "outline", "pill"],
	cards: ["theme", "simple", "bordered", "shadow"],
	header: ["theme", "classic", "centered", "minimal"],
};
export const STYLE_DEFAULTS = { primaryColor: null, fonts: "theme", corners: "theme", buttons: "theme", cards: "theme", header: "theme" };

// Body: { key, layout } where layout is "keep" (default) or "starter"
// (put the theme's starting home layout in a draft).
export function validateTheme(body) {
	const key = body?.key;
	if (!THEME_KEYS.includes(key)) {
		return { ok: false, message: "Choose one of the available themes" };
	}
	return { ok: true, data: { key, layout: body.layout === "starter" ? "starter" : "keep" } };
}

// Shape sent to the storefront and the dashboard. Old stores have no theme yet.
// The brand color comes from the style tweaks, else the older theme setting.
export function publicTheme(theme, style) {
	const s = { ...STYLE_DEFAULTS, ...(style ?? {}) };
	return {
		key: THEME_KEYS.includes(theme?.key) ? theme.key : DEFAULT_THEME,
		primaryColor: s.primaryColor ?? theme?.primaryColor ?? null,
		style: { fonts: s.fonts, corners: s.corners, buttons: s.buttons, cards: s.cards, header: s.header },
	};
}
