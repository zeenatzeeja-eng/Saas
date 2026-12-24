"use client";

import Link from "next/link";
import { useId } from "react";
import { Button, Field, Input, SegmentedControl } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { FONT_PAIRS, getPreset } from "../themes/presets";
import { FONT_STACKS, themeFontVariables } from "../themes/fonts";

export const DEFAULT_STYLE = { primaryColor: null, fonts: "theme", corners: "theme", buttons: "theme", cards: "theme", header: "theme" };

const HEX = /^#[0-9a-f]{6}$/i;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// The first option is always "the theme's own choice", named so the seller
// knows what that is.
function Choice({ label, value, onChange, options, themeValue }) {
	return (
		<Field label={label}>
			<SegmentedControl
				label={label}
				value={value}
				onChange={onChange}
				options={[{ value: "theme", label: `Theme (${cap(themeValue)})` }, ...options.map((o) => ({ value: o, label: cap(o) }))]}
			/>
		</Field>
	);
}

// Brand color, fonts, corners, buttons, cards and header on top of the theme.
// Saved in the home draft, so it shows in the preview before publishing.
export function StyleSettings({ value, onChange, themeKey }) {
	const id = useId();
	const preset = getPreset(themeKey);
	const style = { ...DEFAULT_STYLE, ...value };
	const set = (patch) => onChange({ ...style, ...patch });
	const color = style.primaryColor ?? preset.colors.primary;
	const presetCorners = preset.radius === "0px" ? "sharp" : parseInt(preset.radius, 10) >= 16 ? "round" : "soft";

	return (
		<>
			<p className="rounded-lg bg-zinc-50 p-3 text-xs text-zinc-600">
				Your theme is <b>{preset.name}</b>. These settings fine-tune it.{" "}
				<Link href="/dashboard/storefront/themes" className="font-medium text-brand-700 underline">
					Change theme
				</Link>
			</p>

			<Field label="Brand color" htmlFor={id} hint="Used for buttons, links and highlights. Text color adjusts automatically.">
				<div className="flex items-center gap-2">
					<input
						type="color"
						aria-label="Pick brand color"
						value={color}
						onChange={(e) => set({ primaryColor: e.target.value })}
						className="h-10 w-12 cursor-pointer rounded-md border border-zinc-200 bg-white p-1"
					/>
					<Input
						id={id}
						value={style.primaryColor ?? ""}
						placeholder={preset.colors.primary}
						maxLength={7}
						onChange={(e) => {
							const v = e.target.value.trim();
							if (v === "" ) set({ primaryColor: null });
							else if (HEX.test(v)) set({ primaryColor: v.toLowerCase() });
						}}
						className="font-mono"
					/>
					{style.primaryColor && (
						<Button size="sm" variant="ghost" onClick={() => set({ primaryColor: null })}>
							Reset
						</Button>
					)}
				</div>
			</Field>

			<Field label="Font style">
				<div className={cx(themeFontVariables, "grid grid-cols-3 gap-2")}>
					{[["theme", { label: `Theme`, ...preset.fonts }], ...Object.entries(FONT_PAIRS)].map(([key, f]) => {
						const active = style.fonts === key;
						return (
							<button
								key={key}
								type="button"
								onClick={() => set({ fonts: key })}
								aria-pressed={active}
								className={cx(
									"rounded-lg border px-2 py-2.5 text-center transition-colors",
									active ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-zinc-200 bg-white hover:bg-zinc-50",
								)}
							>
								<span className="block text-xl leading-none text-zinc-900" style={{ fontFamily: FONT_STACKS[f.heading] }}>
									Aa
								</span>
								<span className="mt-1 block text-[11px] text-zinc-600" style={{ fontFamily: FONT_STACKS[f.body] }}>
									{f.label}
								</span>
							</button>
						);
					})}
				</div>
			</Field>

			<Choice label="Corners" value={style.corners} onChange={(v) => set({ corners: v })} options={["sharp", "soft", "round"]} themeValue={presetCorners} />
			<Choice label="Buttons" value={style.buttons} onChange={(v) => set({ buttons: v })} options={["solid", "outline", "pill"]} themeValue={preset.buttons} />
			<Choice label="Product cards" value={style.cards} onChange={(v) => set({ cards: v })} options={["simple", "bordered", "shadow"]} themeValue={preset.cards} />
			<Choice label="Header" value={style.header} onChange={(v) => set({ header: v })} options={["classic", "centered", "minimal"]} themeValue={preset.header} />

			<Button variant="secondary" onClick={() => onChange({ ...DEFAULT_STYLE })} disabled={Object.entries(DEFAULT_STYLE).every(([k, v]) => style[k] === v)}>
				Reset all to theme defaults
			</Button>
		</>
	);
}
