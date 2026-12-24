"use client";

import { Field, Input, Switch } from "@/components/ui";
import { RichTextEditor } from "@/features/products/RichTextEditor";
import { toSlug } from "../appearanceUtils";

// Title, URL, content and visibility of one page.
// value: { title, slug, content, published, slugEdited }
// For a new page the URL follows the title until the seller edits it by hand.
export function PageFields({ value, onChange, storeSlug, disabled, idPrefix = "page" }) {
	function setTitle(title) {
		onChange(value.slugEdited ? { title } : { title, slug: toSlug(title) });
	}

	return (
		<div className="space-y-5">
			<Field label="Page title" htmlFor={`${idPrefix}-title`}>
				<Input
					id={`${idPrefix}-title`}
					value={value.title}
					maxLength={80}
					onChange={(e) => setTitle(e.target.value)}
					disabled={disabled}
					placeholder="e.g. Return policy, FAQs, About us"
				/>
			</Field>

			<Field
				label="Page URL"
				htmlFor={`${idPrefix}-slug`}
				hint="Changing the URL updates your menu links automatically. Old shared links will stop working."
			>
				<div className="flex items-center overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-sm focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
					<span className="shrink-0 border-r border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500">
						/{storeSlug ?? "store"}/pages/
					</span>
					<input
						id={`${idPrefix}-slug`}
						value={value.slug}
						maxLength={80}
						disabled={disabled}
						onChange={(e) => onChange({ slug: toSlug(e.target.value), slugEdited: true })}
						className="h-9 min-w-0 flex-1 px-3 text-sm outline-none"
					/>
				</div>
			</Field>

			<Field label="Content">
				<RichTextEditor
					value={value.content}
					onChange={(content) => onChange({ content })}
					disabled={disabled}
					minHeight={220}
				/>
			</Field>

			<Switch
				label="Published"
				description="Draft pages are hidden from customers, even if a menu links to them."
				checked={value.published}
				onChange={(published) => onChange({ published })}
				disabled={disabled}
			/>
		</div>
	);
}

// Checks a page form before saving. Returns an error message or "".
export function pageError(value, pages, originalSlug = null) {
	if (value.title.trim().length < 2) return "Page title must be at least 2 characters";
	if (!value.slug) return "Page URL can only use letters, numbers and dashes";
	if (pages.some((p) => p.slug === value.slug && p.slug !== originalSlug)) {
		return "Another page already uses this URL";
	}
	return "";
}

// Form value -> what the API stores.
export function toPage(value, original) {
	return {
		title: value.title.trim(),
		slug: value.slug,
		content: value.content,
		published: value.published,
		showInHeader: original?.showInHeader ?? false,
		showInFooter: original?.showInFooter ?? false,
	};
}

export function pageFormValue(page) {
	return {
		title: page?.title ?? "",
		slug: page?.slug ?? "",
		content: page?.content ?? "",
		published: page?.published ?? true,
		slugEdited: Boolean(page),
	};
}
