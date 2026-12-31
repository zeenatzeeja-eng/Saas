import Link from "next/link";
import { resolveTheme, themeAttributes, themeStyle } from "./themes/presets";
import { themeFontVariables } from "./themes/fonts";
import { sf } from "./sfClasses";
import { CartButton } from "./cart/CartButton";
import { AccountButton } from "./account/AccountButton";
import { AnnouncementBar } from "./AnnouncementBar";
import { StoreTracking } from "./StoreTracking";
import { PLATFORM_NAME } from "@/lib/brand";

function whatsappHref(number, storeName) {
	let digits = number.replace(/\D/g, "");
	if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
	return `https://wa.me/${digits}?text=${encodeURIComponent(`Hi ${storeName}, I have a question`)}`;
}

// Renders a menu list. Items without an href show as plain text.
function MenuLinks({ items, uppercase, className = "" }) {
	return (
		<nav
			className={`flex gap-x-7 gap-y-2 ${uppercase ? "text-xs uppercase tracking-[0.16em]" : "text-sm"} ${className}`}
		>
			{items.map((m, i) =>
				m.href ? (
					<Link key={`${m.label}-${i}`} href={m.href} className={`shrink-0 ${sf.link}`}>
						{m.label}
					</Link>
				) : (
					<span key={`${m.label}-${i}`} className={`shrink-0 ${sf.muted}`}>
						{m.label}
					</span>
				),
			)}
		</nav>
	);
}

// Header, footer, menus, colors and fonts shared by every storefront page.
// themeKey can override the saved theme (used for "Preview" from the dashboard).
// preview / previewKey: the seller's own previews, which never send tracking events.
export function StoreShell({ data, children, previewKey, preview = false }) {
	const slug = data.store.slug;
	const theme = previewKey ? { key: previewKey, primaryColor: null, style: {} } : data.theme;
	const t = resolveTheme(theme);
	const headerItems = data.menus?.header ?? [];
	const footerItems = data.menus?.footer ?? [];
	const centered = t.header === "centered";
	const minimal = t.header === "minimal";

	const contact = data.store.contact ?? {};
	const logo = (
		<Link
			href={`/${slug}`}
			className={`${sf.heading} flex items-center gap-3 text-2xl font-semibold ${t.uppercaseNav ? "uppercase tracking-[0.2em] text-xl" : ""}`}
		>
			{data.store.logo && (
				// eslint-disable-next-line @next/next/no-img-element
				<img src={data.store.logo} alt="" className="h-10 w-auto max-w-[120px] object-contain" />
			)}
			{data.store.name}
		</Link>
	);
	const icons = (
		<div className="flex items-center">
			<Link
				href={`/${slug}/products`}
				aria-label="Search products"
				className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--sf-surface)]"
			>
				<svg viewBox="0 0 24 24" className="h-[21px] w-[21px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
					<circle cx="11" cy="11" r="7" />
					<path d="m20 20-3.5-3.5" />
				</svg>
			</Link>
			<AccountButton slug={slug} />
			<CartButton slug={slug} />
		</div>
	);

	return (
		<div
			style={themeStyle(theme)}
			{...themeAttributes(theme)}
			className={`${themeFontVariables} flex min-h-screen flex-col bg-[var(--sf-bg)] text-[var(--sf-text)] [font-family:var(--sf-font-body)]`}
		>
			<AnnouncementBar announcement={data.announcement} />
			<header className={`border-b ${sf.border}`}>
				{minimal ? (
					// Slim one-line bar: logo and menu on the left, icons on the right.
					<div className={`${sf.container} py-2.5`}>
						<div className="flex items-center justify-between gap-6">
							<div className="flex min-w-0 items-center gap-8 [&>a:first-child]:text-xl">
								{logo}
								{headerItems.length > 0 && <MenuLinks items={headerItems} uppercase={t.uppercaseNav} className="hidden md:flex" />}
							</div>
							{icons}
						</div>
						{headerItems.length > 0 && <MenuLinks items={headerItems} uppercase={t.uppercaseNav} className="overflow-x-auto pb-1 pt-2 md:hidden" />}
					</div>
				) : centered ? (
					<div className={`${sf.container} relative flex flex-col items-center gap-4 py-6`}>
						<div className="absolute right-4 top-5 sm:right-6">{icons}</div>
						{logo}
						{headerItems.length > 0 && (
							<MenuLinks
								items={headerItems}
								uppercase={t.uppercaseNav}
								className="max-w-full justify-start overflow-x-auto sm:flex-wrap sm:justify-center"
							/>
						)}
					</div>
				) : (
					<div className={`${sf.container} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-5`}>
						{logo}
						<div className="flex max-w-full items-center gap-6">
							{headerItems.length > 0 && (
								<MenuLinks
									items={headerItems}
									uppercase={t.uppercaseNav}
									className="order-2 w-full overflow-x-auto sm:order-none sm:w-auto sm:flex-wrap"
								/>
							)}
							{icons}
						</div>
					</div>
				)}
			</header>

			<div className="flex-1">{children}</div>

			<footer className={`mt-20 border-t ${sf.border} ${sf.surface}`}>
				<div className={`${sf.container} grid gap-8 py-12 md:grid-cols-[1fr_2fr]`}>
					<div className="space-y-2">
						<p className={`${sf.heading} text-xl font-semibold`}>{data.store.name}</p>
						<p className={`text-sm ${sf.muted}`}>Thank you for shopping with us.</p>
						<ul className={`space-y-1 text-sm ${sf.muted}`}>
							{contact.phone && (
								<li>
									<a href={`tel:${contact.phone}`} className={sf.link}>{contact.phone}</a>
								</li>
							)}
							{contact.email && (
								<li>
									<a href={`mailto:${contact.email}`} className={sf.link}>{contact.email}</a>
								</li>
							)}
							{(contact.address || contact.city) && (
								<li>{[contact.address, contact.city].filter(Boolean).join(", ")}</li>
							)}
						</ul>
					</div>
					{footerItems.length > 0 && (
						<MenuLinks items={footerItems} className="flex-wrap md:justify-end" />
					)}
				</div>
				<div className={`border-t ${sf.border}`}>
					<div className={`${sf.container} flex flex-wrap items-center justify-between gap-2 py-5 text-xs ${sf.muted}`}>
						<p>
							© {new Date().getFullYear()} {data.store.name}
						</p>
						{/* Free plans show the platform badge; Pro and Business can turn it off. */}
						{data.store.showPoweredBy !== false && (
							<Link href="/" className="hover:underline">
								Powered by {PLATFORM_NAME}
							</Link>
						)}
					</div>
				</div>
			</footer>
			{!previewKey && !preview && <StoreTracking tracking={data.store.tracking} />}

			{contact.whatsapp && (
				<a
					href={whatsappHref(contact.whatsapp, data.store.name)}
					target="_blank"
					rel="noreferrer"
					aria-label="Chat on WhatsApp"
					className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-transform hover:scale-105"
				>
					<svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden="true">
						<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.1-4.7-4-4.9-4.2-.1-.2-1.2-1.6-1.2-3s.7-2.2 1-2.5c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z" />
					</svg>
				</a>
			)}
		</div>
	);
}
