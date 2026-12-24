"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCustomer } from "./CustomerProvider";
import { myOrders } from "./accountApi";
import { formatPrice } from "../format";
import { SHOPPER_STATUS, shortDate } from "../orderLabels";
import { sf } from "../sfClasses";

// "My account": greeting, order history, log out.
export function AccountHome({ slug }) {
	const router = useRouter();
	const { customer, loading, logout } = useCustomer();
	const [orders, setOrders] = useState(null);
	const [error, setError] = useState("");

	useEffect(() => {
		if (loading) return;
		if (!customer) {
			router.replace(`/${slug}/account/login`);
			return;
		}
		let cancelled = false;
		myOrders(slug)
			.then((d) => !cancelled && setOrders(d.orders))
			.catch((err) => !cancelled && setError(err.message));
		return () => {
			cancelled = true;
		};
	}, [customer, loading, slug, router]);

	if (loading || !customer) return <div className={`h-64 animate-pulse rounded-[var(--sf-radius)] ${sf.surface}`} />;

	return (
		<div className="space-y-8">
			<div className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<h1 className={`${sf.heading} text-3xl font-semibold sm:text-4xl`}>My account</h1>
					<p className={`mt-1 ${sf.muted}`}>
						{customer.name} · {customer.email}
					</p>
				</div>
				<button
					type="button"
					onClick={async () => {
						await logout();
						router.replace(`/${slug}`);
					}}
					className={`text-sm underline underline-offset-4 ${sf.muted}`}
				>
					Log out
				</button>
			</div>

			<section>
				<h2 className={`${sf.heading} mb-4 text-xl font-semibold`}>Order history</h2>
				{error && <p role="alert" className="text-sm text-red-600">{error}</p>}
				{!orders && !error && <div className={`h-40 animate-pulse rounded-[var(--sf-radius)] ${sf.surface}`} />}
				{orders?.length === 0 && (
					<div className={`rounded-[var(--sf-radius)] border p-10 text-center ${sf.border}`}>
						<p className={sf.muted}>You have not placed any orders yet.</p>
						<Link href={`/${slug}`} className={`${sf.button} mt-6`}>
							Start shopping
						</Link>
					</div>
				)}
				{orders?.length > 0 && (
					<ul className={`divide-y rounded-[var(--sf-radius)] border ${sf.border} [&>li]:border-[var(--sf-border)]`}>
						{orders.map((o) => (
							<li key={o.id}>
								<Link href={`/${slug}/account/orders/${o.id}`} className="flex flex-wrap items-center gap-4 p-5 hover:bg-[var(--sf-surface)]">
									<div className="flex -space-x-3">
										{o.items.slice(0, 3).map((i) => (
											<div key={`${i.productId}:${i.variantId ?? ""}`} className={`h-12 w-12 overflow-hidden rounded-full border-2 border-[var(--sf-bg)] ${sf.surface}`}>
												{i.image && (
													// eslint-disable-next-line @next/next/no-img-element
													<img src={i.image} alt="" className="h-full w-full object-cover" />
												)}
											</div>
										))}
									</div>
									<div className="min-w-0 flex-1">
										<p className="font-medium">Order #{o.orderNumber}</p>
										<p className={`text-sm ${sf.muted}`}>
											{shortDate(o.createdAt)} · {o.itemsCount} item{o.itemsCount === 1 ? "" : "s"}
										</p>
									</div>
									<span className="rounded-full bg-[var(--sf-surface)] px-3 py-1 text-xs font-medium">
										{o.return ? "Return " + o.return.status : SHOPPER_STATUS[o.status]}
									</span>
									<span className="font-semibold">{formatPrice(o.total)}</span>
								</Link>
							</li>
						))}
					</ul>
				)}
			</section>
		</div>
	);
}
