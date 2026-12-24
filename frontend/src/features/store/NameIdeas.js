"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Field, Textarea, cx } from "@/components/ui";
import { getNameIdeasStatus, suggestStoreNames } from "./storeApi";

// "Need name ideas?" helper on the onboarding screen. The seller describes what they
// will sell; AI suggests 3 names; "Use this name" fills the store name box.
export function NameIdeas({ onPick, chosen }) {
	const [enabled, setEnabled] = useState(false);
	const [open, setOpen] = useState(false);
	const [idea, setIdea] = useState("");
	const [names, setNames] = useState([]);
	const [seen, setSeen] = useState([]);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	// Only show the helper when AI is set up on the server.
	useEffect(() => {
		getNameIdeasStatus()
			.then((d) => setEnabled(d.enabled))
			.catch(() => setEnabled(false));
	}, []);

	async function ask(more) {
		setBusy(true);
		setError("");
		try {
			const d = await suggestStoreNames({ idea: idea.trim(), avoid: more ? seen : [] });
			setNames(d.names);
			setSeen((prev) => [...(more ? prev : []), ...d.names.map((n) => n.name)].slice(-12));
		} catch (err) {
			setError(err.status ? err.message : "Could not reach the server. Please try again.");
		} finally {
			setBusy(false);
		}
	}

	if (!enabled) return null;

	if (!open) {
		return (
			<button
				type="button"
				onClick={() => setOpen(true)}
				className="flex w-full items-center gap-3 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 px-4 py-3 text-left transition-colors hover:bg-brand-50"
			>
				<span className="text-xl" aria-hidden="true">✨</span>
				<span>
					<span className="block text-sm font-semibold text-brand-800">Need name ideas?</span>
					<span className="block text-xs text-brand-700/80">Tell AI what you sell and get 3 suggestions.</span>
				</span>
			</button>
		);
	}

	return (
		<div className="space-y-4 rounded-xl border border-brand-200 bg-brand-50/40 p-4">
			<div className="flex items-center justify-between">
				<p className="flex items-center gap-2 text-sm font-semibold text-brand-800">
					<span aria-hidden="true">✨</span> AI name ideas
				</p>
				<button type="button" onClick={() => setOpen(false)} className="text-xs text-zinc-500 hover:text-zinc-800">
					Hide
				</button>
			</div>

			<Field
				label="What will you sell, and to whom?"
				htmlFor="name-idea"
				hint="For example: handmade organic soaps and face oils for women in Lahore."
			>
				<Textarea
					id="name-idea"
					rows={3}
					maxLength={500}
					value={idea}
					onChange={(e) => setIdea(e.target.value)}
					placeholder="Describe your products, style and customers..."
				/>
			</Field>

			<Button type="button" onClick={() => ask(false)} loading={busy && names.length === 0} disabled={busy || idea.trim().length < 10} className="w-full">
				{busy && names.length === 0 ? "Thinking of names..." : "Suggest 3 names"}
			</Button>

			<Alert tone="error">{error}</Alert>

			{names.length > 0 && (
				<div className="space-y-2" aria-live="polite">
					{names.map((n) => {
						const picked = chosen.trim().toLowerCase() === n.name.toLowerCase();
						return (
							<div
								key={n.name}
								className={cx(
									"rounded-lg border bg-white p-3 transition-colors",
									picked ? "border-brand-500 ring-1 ring-brand-500" : "border-zinc-200",
								)}
							>
								<div className="flex items-start justify-between gap-3">
									<div className="min-w-0">
										<p className="font-semibold text-zinc-900">{n.name}</p>
										<p className="text-xs italic text-zinc-500">“{n.tagline}”</p>
									</div>
									<Button type="button" size="sm" variant={picked ? "primary" : "secondary"} onClick={() => onPick(n.name)}>
										{picked ? "✓ Chosen" : "Use this name"}
									</Button>
								</div>
								<p className="mt-2 text-xs text-zinc-600">{n.reason}</p>
							</div>
						);
					})}
					<Button type="button" variant="ghost" size="sm" onClick={() => ask(true)} loading={busy} className="w-full">
						{busy ? "Thinking..." : "↻ Show me 3 different names"}
					</Button>
					<p className="text-center text-[11px] text-zinc-400">
						AI suggestions can be imperfect. Check a name isn&apos;t already a well-known brand before you use it.
					</p>
				</div>
			)}
		</div>
	);
}
