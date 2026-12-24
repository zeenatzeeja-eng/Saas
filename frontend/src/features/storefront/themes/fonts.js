import {
	Cormorant_Garamond,
	DM_Sans,
	DM_Serif_Display,
	Inter,
	Playfair_Display,
	Poppins,
} from "next/font/google";

// Fonts the storefront themes can use. preload: false, so a store only
// downloads the fonts its theme actually uses.
const playfair = Playfair_Display({
	subsets: ["latin"],
	variable: "--font-playfair",
	display: "swap",
	preload: false,
});
const cormorant = Cormorant_Garamond({
	subsets: ["latin"],
	weight: ["500", "600", "700"],
	variable: "--font-cormorant",
	display: "swap",
	preload: false,
});
const dmSerif = DM_Serif_Display({
	subsets: ["latin"],
	weight: "400",
	variable: "--font-dm-serif",
	display: "swap",
	preload: false,
});
const dmSans = DM_Sans({
	subsets: ["latin"],
	variable: "--font-dm-sans",
	display: "swap",
	preload: false,
});
const poppins = Poppins({
	subsets: ["latin"],
	weight: ["400", "500", "600", "700"],
	variable: "--font-poppins",
	display: "swap",
	preload: false,
});
const inter = Inter({
	subsets: ["latin"],
	variable: "--font-theme-inter",
	display: "swap",
	preload: false,
});

// Put this class on a wrapper so its children can use the font variables.
export const themeFontVariables = [
	playfair.variable,
	cormorant.variable,
	dmSerif.variable,
	dmSans.variable,
	poppins.variable,
	inter.variable,
].join(" ");

export const FONT_STACKS = {
	playfair: "var(--font-playfair), Georgia, serif",
	cormorant: "var(--font-cormorant), Georgia, serif",
	dmSerif: "var(--font-dm-serif), Georgia, serif",
	dmSans: "var(--font-dm-sans), system-ui, sans-serif",
	poppins: "var(--font-poppins), system-ui, sans-serif",
	inter: "var(--font-theme-inter), system-ui, sans-serif",
};
