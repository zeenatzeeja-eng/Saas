"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { optimizeImage } from "../productCards";
import { sf } from "../sfClasses";

const HEIGHTS = {
	desktop: { small: "aspect-[4/1]", medium: "aspect-[3/1]", large: "aspect-[21/9]" },
	phone: { small: "aspect-[16/9]", medium: "aspect-[4/5]", large: "aspect-[3/4]" },
};

function Slide({ banner, index, ratio, rounded }) {
	const hasText = banner.title || banner.text || (banner.link && banner.buttonLabel);
	const frame = (
		<div className={`relative w-full overflow-hidden bg-[var(--sf-surface)] ${ratio} ${rounded ? "rounded-[var(--sf-radius)]" : ""}`}>
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<img
				src={optimizeImage(banner.image, 1920)}
				alt={banner.title || `Banner ${index + 1}`}
				loading={index === 0 ? "eager" : "lazy"}
				className="h-full w-full object-cover"
			/>
			{hasText && (
				<div className="absolute inset-0 flex flex-col justify-center bg-gradient-to-r from-black/55 via-black/25 to-transparent px-6 text-white sm:px-12 md:px-16">
					{banner.title && (
						<h2 className={`${sf.heading} max-w-lg text-2xl font-semibold sm:text-4xl md:text-5xl`}>{banner.title}</h2>
					)}
					{banner.text && <p className="mt-3 max-w-md text-sm opacity-90 sm:text-base">{banner.text}</p>}
					{banner.link && banner.buttonLabel && <span className={`${sf.button} mt-6 w-fit`}>{banner.buttonLabel}</span>}
				</div>
			)}
		</div>
	);
	return banner.link ? (
		<Link href={banner.link} className="block">
			{frame}
		</Link>
	) : (
		frame
	);
}

// One set of banners (desktop or phone): a slideshow or a stack.
function Slides({ banners, ratio, layout, autoplay, rounded }) {
	const track = useRef(null);
	const [index, setIndex] = useState(0);
	const count = banners.length;
	const slideshow = layout === "slideshow" && count > 1;

	const goTo = (i) => {
		const el = track.current;
		if (!el) return;
		const next = (i + count) % count;
		el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
	};

	// Keep the dots in step when the shopper swipes.
	useEffect(() => {
		const el = track.current;
		if (!el || !slideshow) return;
		const onScroll = () => setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
		el.addEventListener("scroll", onScroll, { passive: true });
		return () => el.removeEventListener("scroll", onScroll);
	}, [slideshow]);

	// Auto-advance every 5 seconds, paused while the pointer is over it.
	const [paused, setPaused] = useState(false);
	useEffect(() => {
		if (!slideshow || !autoplay || paused) return;
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const t = setInterval(() => {
			const el = track.current;
			if (!el) return;
			const next = (Math.round(el.scrollLeft / Math.max(1, el.clientWidth)) + 1) % count;
			el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
		}, 5000);
		return () => clearInterval(t);
	}, [slideshow, autoplay, paused, count]);

	if (!slideshow) {
		return (
			<div className="space-y-4">
				{banners.map((b, i) => (
					<Slide key={i} banner={b} index={i} ratio={ratio} rounded={rounded} />
				))}
			</div>
		);
	}

	const arrow =
		"absolute top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-zinc-900 shadow transition hover:bg-white md:flex";
	return (
		<div className="relative" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
			<div
				ref={track}
				className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
				aria-roledescription="carousel"
			>
				{banners.map((b, i) => (
					<div key={i} className="w-full shrink-0 snap-start" aria-roledescription="slide" aria-label={`${i + 1} of ${count}`}>
						<Slide banner={b} index={i} ratio={ratio} rounded={rounded} />
					</div>
				))}
			</div>
			<button type="button" onClick={() => goTo(index - 1)} className={`${arrow} left-4`} aria-label="Previous banner">
				‹
			</button>
			<button type="button" onClick={() => goTo(index + 1)} className={`${arrow} right-4`} aria-label="Next banner">
				›
			</button>
			<div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
				{banners.map((_, i) => (
					<button
						key={i}
						type="button"
						onClick={() => goTo(i)}
						aria-label={`Show banner ${i + 1}`}
						aria-current={i === index}
						className={`h-2 rounded-full bg-white shadow transition-all ${i === index ? "w-6" : "w-2 opacity-60"}`}
					/>
				))}
			</div>
		</div>
	);
}

// Desktop banners show on large screens, mobile banners on phones.
// A store with only desktop banners shows them everywhere.
export function HeroSlider({ banners, settings }) {
	const desktop = banners.filter((b) => b.device !== "Mobile");
	const mobile = banners.filter((b) => b.device === "Mobile");
	const phoneSet = mobile.length > 0 ? mobile : desktop;
	const full = settings.width === "full";
	const props = { layout: settings.layout, autoplay: settings.autoplay, rounded: !full };
	const phoneRatio = mobile.length > 0 ? HEIGHTS.phone[settings.height] : "aspect-[16/9]";

	return (
		<section className={full ? "" : `${sf.container} pt-6`}>
			{desktop.length > 0 && (
				<div className="hidden md:block">
					<Slides banners={desktop} ratio={HEIGHTS.desktop[settings.height]} {...props} />
				</div>
			)}
			<div className="md:hidden">
				<Slides banners={phoneSet} ratio={phoneRatio} {...props} />
			</div>
		</section>
	);
}
