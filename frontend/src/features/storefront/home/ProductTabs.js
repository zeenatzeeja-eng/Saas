"use client";

import Link from "next/link";
import { useState } from "react";
import { ProductGrid } from "../productCards";
import { sf } from "../sfClasses";

// "New arrivals | Best sellers | On sale" with one product grid at a time.
export function ProductTabs({ title, tabs, slug, columns }) {
	const [active, setActive] = useState(0);
	const tab = tabs[Math.min(active, tabs.length - 1)];
	return (
		<section className={sf.container}>
			{title && <h2 className={`${sf.heading} mb-4 text-center text-2xl font-semibold sm:text-3xl`}>{title}</h2>}
			<div role="tablist" aria-label={title || "Products"} className="mb-8 flex justify-center gap-2 overflow-x-auto pb-1">
				{tabs.map((t, i) => (
					<button
						key={i}
						type="button"
						role="tab"
						aria-selected={i === active}
						onClick={() => setActive(i)}
						className={`shrink-0 rounded-full border px-5 py-2 text-sm font-medium transition ${
							i === active
								? "border-[var(--sf-primary)] bg-[var(--sf-primary)] text-[var(--sf-on-primary)]"
								: "border-[var(--sf-border)] hover:border-[var(--sf-text)]"
						}`}
					>
						{t.label}
					</button>
				))}
			</div>
			<div role="tabpanel">
				<ProductGrid items={tab.products} slug={slug} columns={columns} />
				<div className="mt-8 text-center">
					<Link href={tab.viewAllHref} className="text-sm font-medium underline underline-offset-4">
						View all
					</Link>
				</div>
			</div>
		</section>
	);
}
