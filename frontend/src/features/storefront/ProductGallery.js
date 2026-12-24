"use client";

import { useState } from "react";
import { sf } from "./sfClasses";

// Big image plus clickable thumbnails.
export function ProductGallery({ images, name }) {
	const [active, setActive] = useState(0);
	if (images.length === 0) {
		return (
			<div className={`flex aspect-[4/5] items-center justify-center ${sf.frame} ${sf.muted}`}>
				No image
			</div>
		);
	}
	return (
		<div className="space-y-3">
			<div className={`aspect-[4/5] ${sf.frame}`}>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img src={images[active].url} alt={name} className="h-full w-full object-cover" />
			</div>
			{images.length > 1 && (
				<div className="flex gap-3">
					{images.map((img, i) => (
						<button
							key={img.url}
							type="button"
							onClick={() => setActive(i)}
							aria-label={`Show image ${i + 1}`}
							aria-pressed={i === active}
							className={`h-20 w-16 ${sf.frame} ring-offset-2 ring-offset-[var(--sf-bg)] ${
								i === active ? "ring-2 ring-[var(--sf-primary)]" : "opacity-70 hover:opacity-100"
							}`}
						>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img src={img.url} alt="" className="h-full w-full object-cover" />
						</button>
					))}
				</div>
			)}
		</div>
	);
}
