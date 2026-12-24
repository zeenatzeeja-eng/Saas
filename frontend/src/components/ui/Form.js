import { cx } from "./cx";

const CONTROL =
	"w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 shadow-sm " +
	"placeholder:text-zinc-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 " +
	"disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-500";

export function Input({ className, ...props }) {
	return <input className={cx(CONTROL, "h-9", className)} {...props} />;
}

export function Textarea({ className, ...props }) {
	return <textarea className={cx(CONTROL, "py-2", className)} {...props} />;
}

export function Select({ className, children, ...props }) {
	return (
		<select className={cx(CONTROL, "h-9 pr-8", className)} {...props}>
			{children}
		</select>
	);
}

// Label + control + hint/error, with the label wired to the control's id.
export function Field({ label, htmlFor, hint, error, optional, className, children }) {
	return (
		<div className={cx("space-y-1.5", className)}>
			{label && (
				<label htmlFor={htmlFor} className="block text-sm font-medium text-zinc-800">
					{label}
					{optional && <span className="ml-1 font-normal text-zinc-400">(optional)</span>}
				</label>
			)}
			{children}
			{error ? (
				<p className="text-xs text-red-600">{error}</p>
			) : (
				hint && <p className="text-xs text-zinc-500">{hint}</p>
			)}
		</div>
	);
}

export function Checkbox({ label, description, className, ...props }) {
	return (
		<label className={cx("flex cursor-pointer items-start gap-3", className)}>
			<input
				type="checkbox"
				className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-brand-600"
				{...props}
			/>
			<span>
				<span className="block text-sm font-medium text-zinc-800">{label}</span>
				{description && <span className="block text-xs text-zinc-500">{description}</span>}
			</span>
		</label>
	);
}

// Accessible on/off switch.
export function Switch({ checked, onChange, label, description, disabled }) {
	return (
		<div className="flex items-start justify-between gap-4">
			<div>
				<p className="text-sm font-medium text-zinc-800">{label}</p>
				{description && <p className="text-xs text-zinc-500">{description}</p>}
			</div>
			<button
				type="button"
				role="switch"
				aria-checked={checked}
				aria-label={label}
				disabled={disabled}
				onClick={() => onChange(!checked)}
				className={cx(
					"relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50",
					checked ? "bg-brand-600" : "bg-zinc-300",
				)}
			>
				<span
					className={cx(
						"absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all",
						checked ? "left-[18px]" : "left-0.5",
					)}
				/>
			</button>
		</div>
	);
}

// Row of options where exactly one is chosen (e.g. link type).
export function SegmentedControl({ options, value, onChange, label }) {
	return (
		<div role="radiogroup" aria-label={label} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
			{options.map((o) => {
				const active = o.value === value;
				return (
					<button
						key={o.value}
						type="button"
						role="radio"
						aria-checked={active}
						onClick={() => onChange(o.value)}
						className={cx(
							"flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-medium transition-colors",
							active
								? "border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500"
								: "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50",
						)}
					>
						{o.icon}
						{o.label}
					</button>
				);
			})}
		</div>
	);
}
