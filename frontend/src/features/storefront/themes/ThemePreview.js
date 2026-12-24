import { resolveTheme, themeAttributes, themeStyle } from "./presets";
import { themeFontVariables } from "./fonts";

// Small picture of a storefront drawn with the theme's own colors, fonts,
// header, buttons and product cards.
export function ThemePreview({ theme, storeName = "Your store" }) {
	const t = resolveTheme(theme);
	const nav = ["Shop", "Skincare", "About"];
	const navClass = t.uppercaseNav ? "uppercase tracking-[0.14em] text-[7px]" : "text-[9px]";
	const name = <span className="truncate text-[12px] font-semibold [font-family:var(--sf-font-heading)]">{storeName}</span>;
	const links = (
		<span className={`flex gap-3 ${navClass}`}>
			{nav.map((n) => (
				<span key={n}>{n}</span>
			))}
		</span>
	);
	const icons = (
		<span className="flex gap-1.5">
			{[0, 1, 2].map((i) => (
				<span key={i} className="h-2 w-2 rounded-full border border-current opacity-60" />
			))}
		</span>
	);

	return (
		<div
			style={themeStyle(theme)}
			{...themeAttributes(theme)}
			className={`${themeFontVariables} pointer-events-none select-none overflow-hidden bg-[var(--sf-bg)] text-[var(--sf-text)] [font-family:var(--sf-font-body)]`}
			aria-hidden="true"
		>
			<div className="bg-[var(--sf-accent)] py-1 text-center text-[8px] text-[var(--sf-on-accent)]">Free delivery on orders over Rs 3,000</div>
			{t.header === "centered" ? (
				<div className="relative flex flex-col items-center gap-1.5 border-b border-[var(--sf-border)] px-4 py-2.5">
					<span className="absolute right-3 top-3">{icons}</span>
					{name}
					{links}
				</div>
			) : t.header === "minimal" ? (
				<div className="flex items-center justify-between border-b border-[var(--sf-border)] px-4 py-1.5">
					<span className="flex items-center gap-4">
						{name}
						{links}
					</span>
					{icons}
				</div>
			) : (
				<div className="flex items-center justify-between border-b border-[var(--sf-border)] px-4 py-2.5">
					{name}
					<span className="flex items-center gap-3">
						{links}
						{icons}
					</span>
				</div>
			)}
			<div className="px-4 py-3">
				<div className="flex h-20 flex-col justify-center rounded-[var(--sf-radius)] bg-[var(--sf-surface)] px-4">
					<p className="text-[14px] font-semibold leading-tight [font-family:var(--sf-font-heading)]">Glow every day</p>
					<span className="sf-btn mt-1.5 w-fit rounded-[var(--sf-btn-radius)] bg-[var(--sf-primary)] px-2.5 py-1 text-[8px] font-medium text-[var(--sf-on-primary)]">
						Shop now
					</span>
				</div>
				<div className="mt-3 grid grid-cols-3 gap-2 [&_.sf-card]:p-1!">
					{["Serum", "Toner", "Cream"].map((item, i) => (
						<div key={item} className="sf-card">
							<div className="aspect-[4/5] rounded-[var(--sf-radius)] bg-[var(--sf-surface)]" />
							<p className="mt-1 text-[8px]">{item}</p>
							<p className="text-[8px] font-semibold">Rs {(i + 1) * 1200}</p>
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
