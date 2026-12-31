import { FONT_STACKS } from "./fonts";

// Theme presets. Keys must match THEME_KEYS in backend/src/validators/theme.js.
// A theme only changes colors, fonts, corner rounding and header layout:
// every storefront feature works the same under every theme.
export const THEMES = [
	{
		key: "blush",
		name: "Blush",
		description: "Soft pink tones with an elegant serif. Made for skincare brands.",
		colors: {
			background: "#fffafb",
			surface: "#ffffff",
			text: "#2a1720",
			muted: "#7a6670",
			border: "#f1dde5",
			primary: "#c2417a",
			accent: "#fbe4ee",
			onAccent: "#8a2553",
		},
		fonts: { heading: "playfair", body: "inter" },
		radius: "12px",
		buttonRadius: "10px",
		header: "classic",
		uppercaseNav: false,
		cards: "simple",
		buttons: "solid",
	},
	{
		key: "minimal",
		name: "Minimal",
		description: "Black and white, sharp edges, centered logo. Lets products speak.",
		colors: {
			background: "#ffffff",
			surface: "#f6f6f6",
			text: "#111111",
			muted: "#6b6b6b",
			border: "#e8e8e8",
			primary: "#111111",
			accent: "#111111",
			onAccent: "#ffffff",
		},
		accentFollowsPrimary: true,
		fonts: { heading: "inter", body: "inter" },
		radius: "0px",
		buttonRadius: "0px",
		header: "centered",
		uppercaseNav: true,
		cards: "simple",
		buttons: "outline",
	},
	{
		key: "luxe",
		premium: true, // Pro / Business (backend PREMIUM_THEMES)
		name: "Luxe",
		description: "Dark background with gold accents. A premium, high-end feel.",
		colors: {
			background: "#0f0e0d",
			surface: "#1a1817",
			text: "#f5efe6",
			muted: "#a89f92",
			border: "#2c2926",
			primary: "#c8a25a",
			accent: "#c8a25a",
			onAccent: "#14110d",
		},
		accentFollowsPrimary: true,
		fonts: { heading: "cormorant", body: "inter" },
		radius: "0px",
		buttonRadius: "0px",
		header: "centered",
		uppercaseNav: true,
		cards: "simple",
		buttons: "outline",
	},
	{
		key: "botanical",
		premium: true, // Pro / Business (backend PREMIUM_THEMES)
		name: "Botanical",
		description: "Warm cream and sage green. Natural and organic products.",
		colors: {
			background: "#f7f4ec",
			surface: "#fffdf8",
			text: "#24321f",
			muted: "#6b7563",
			border: "#e3ddcd",
			primary: "#4f6f52",
			accent: "#e6ecd9",
			onAccent: "#33492f",
		},
		fonts: { heading: "dmSerif", body: "dmSans" },
		radius: "14px",
		buttonRadius: "10px",
		header: "classic",
		uppercaseNav: false,
		cards: "shadow",
		buttons: "solid",
	},
	{
		key: "fresh",
		name: "Fresh",
		description: "Clean white with teal and rounded buttons. Modern and friendly.",
		colors: {
			background: "#ffffff",
			surface: "#f2fafa",
			text: "#0f2a2e",
			muted: "#557075",
			border: "#d9eeee",
			primary: "#0e8a8a",
			accent: "#0e8a8a",
			onAccent: "#ffffff",
		},
		accentFollowsPrimary: true,
		fonts: { heading: "poppins", body: "poppins" },
		radius: "16px",
		buttonRadius: "999px",
		header: "classic",
		uppercaseNav: false,
		cards: "shadow",
		buttons: "solid",
	},
	{
		key: "lavender",
		name: "Lavender",
		description: "Calm violet with a centered layout. Gentle and dreamy.",
		colors: {
			background: "#fbfaff",
			surface: "#ffffff",
			text: "#231c3b",
			muted: "#6d6789",
			border: "#e7e3f7",
			primary: "#6d4bd8",
			accent: "#efeaff",
			onAccent: "#4b2fb0",
		},
		fonts: { heading: "dmSerif", body: "dmSans" },
		radius: "18px",
		buttonRadius: "12px",
		header: "centered",
		uppercaseNav: false,
		cards: "bordered",
		buttons: "solid",
	},
	{
		key: "bold",
		premium: true, // Pro / Business (backend PREMIUM_THEMES)
		name: "Bold",
		description: "Black, white and a strong red. Big type for makeup and trend brands.",
		colors: {
			background: "#ffffff",
			surface: "#f4f4f5",
			text: "#0a0a0a",
			muted: "#52525b",
			border: "#e4e4e7",
			primary: "#e11d48",
			accent: "#0a0a0a",
			onAccent: "#ffffff",
		},
		fonts: { heading: "poppins", body: "poppins" },
		radius: "8px",
		buttonRadius: "6px",
		header: "classic",
		uppercaseNav: true,
		cards: "simple",
		buttons: "solid",
	},
	{
		key: "festive",
		premium: true, // Pro / Business (backend PREMIUM_THEMES)
		name: "Festive",
		description: "Maroon and gold with a classic serif. Made for Eid and wedding season.",
		colors: {
			background: "#fffaf3",
			surface: "#fff3e3",
			text: "#3b0d14",
			muted: "#7d5a50",
			border: "#efd9bd",
			primary: "#8b1e2d",
			accent: "#c9973a",
			onAccent: "#2a0a0f",
		},
		fonts: { heading: "cormorant", body: "dmSans" },
		radius: "6px",
		buttonRadius: "4px",
		header: "centered",
		uppercaseNav: true,
		cards: "bordered",
		buttons: "solid",
	},
	{
		key: "clinical",
		name: "Clinical",
		description: "Clean white and calm blue with a slim header. Clear and trustworthy for skincare.",
		colors: {
			background: "#ffffff",
			surface: "#f3f7fb",
			text: "#0f1f33",
			muted: "#5b6b7f",
			border: "#e1e8f0",
			primary: "#1f6feb",
			accent: "#e8f1fd",
			onAccent: "#174ea6",
		},
		fonts: { heading: "inter", body: "inter" },
		radius: "10px",
		buttonRadius: "8px",
		header: "minimal",
		uppercaseNav: false,
		cards: "bordered",
		buttons: "solid",
	},
];

export const DEFAULT_THEME_KEY = "blush";

export function getPreset(key) {
	return THEMES.find((t) => t.key === key) ?? THEMES.find((t) => t.key === DEFAULT_THEME_KEY);
}

// Black or white text, whichever reads better on the given hex color.
export function readableTextOn(hex) {
	const n = parseInt(hex.slice(1), 16);
	const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
		const v = c / 255;
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	return luminance > 0.4 ? "#111111" : "#ffffff";
}

// Font pairs the seller can pick instead of the theme's own.
export const FONT_PAIRS = {
	elegant: { label: "Elegant", heading: "playfair", body: "inter" },
	modern: { label: "Modern", heading: "inter", body: "inter" },
	classic: { label: "Classic", heading: "cormorant", body: "dmSans" },
	soft: { label: "Soft", heading: "dmSerif", body: "dmSans" },
	bold: { label: "Bold", heading: "poppins", body: "poppins" },
};

const CORNERS = {
	sharp: { radius: "0px", buttonRadius: "0px" },
	soft: { radius: "12px", buttonRadius: "10px" },
	round: { radius: "20px", buttonRadius: "999px" },
};

// Full theme for one store: preset, then the seller's tweaks (theme.style),
// then the brand color. A tweak set to "theme" keeps the preset's choice.
export function resolveTheme(theme) {
	const preset = getPreset(theme?.key);
	const style = theme?.style ?? {};
	const pick = (name) => (style[name] && style[name] !== "theme" ? style[name] : null);

	const primary = theme?.primaryColor || preset.colors.primary;
	const colors = { ...preset.colors, primary, onPrimary: readableTextOn(primary) };
	if (preset.accentFollowsPrimary) {
		colors.accent = primary;
		colors.onAccent = colors.onPrimary;
	}
	const fonts = pick("fonts") ? { heading: FONT_PAIRS[pick("fonts")].heading, body: FONT_PAIRS[pick("fonts")].body } : preset.fonts;
	const corners = pick("corners") ? CORNERS[pick("corners")] : { radius: preset.radius, buttonRadius: preset.buttonRadius };
	const buttons = pick("buttons") ?? preset.buttons;
	return {
		...preset,
		colors,
		fonts,
		radius: corners.radius,
		// Pill buttons are fully round whatever the corners.
		buttonRadius: buttons === "pill" ? "999px" : corners.buttonRadius,
		buttons,
		cards: pick("cards") ?? preset.cards,
		header: pick("header") ?? preset.header,
	};
}

// Data attributes that switch button and card styles (see globals.css).
export function themeAttributes(theme) {
	const t = resolveTheme(theme);
	return { "data-sf-buttons": t.buttons, "data-sf-cards": t.cards };
}

// CSS variables the storefront components read (see StoreShell and StorePage).
export function themeStyle(theme) {
	const t = resolveTheme(theme);
	return {
		"--sf-bg": t.colors.background,
		"--sf-surface": t.colors.surface,
		"--sf-text": t.colors.text,
		"--sf-muted": t.colors.muted,
		"--sf-border": t.colors.border,
		"--sf-primary": t.colors.primary,
		"--sf-on-primary": t.colors.onPrimary,
		"--sf-accent": t.colors.accent,
		"--sf-on-accent": t.colors.onAccent,
		"--sf-radius": t.radius,
		"--sf-btn-radius": t.buttonRadius,
		"--sf-font-heading": FONT_STACKS[t.fonts.heading],
		"--sf-font-body": FONT_STACKS[t.fonts.body],
	};
}
