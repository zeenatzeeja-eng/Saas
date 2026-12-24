"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/useAuth";

// Seller ke har screen ke upar lagta hai: pehle dekhta hai ke andar aane do ya nahi.
export default function SellerLayout({ children }) {
	const router = useRouter();
	const pathname = usePathname();
	const { user, needsOnboarding, loading } = useAuth();
	const onOnboardingPage = pathname === "/onboarding";

	// Kahan bhejna hai? null ka matlab "yahin theek ho".
	let redirectTo = null;
	if (!loading) {
		if (!user) redirectTo = "/login";
		else if (user.role === "super_admin") redirectTo = "/admin";
		else if (needsOnboarding && !onOnboardingPage) redirectTo = "/onboarding";
		else if (!needsOnboarding && onOnboardingPage) redirectTo = "/dashboard";
	}

	// Redirect render ke dauran nahi, useEffect mein hota hai.
	useEffect(() => {
		if (redirectTo) router.replace(redirectTo);
	}, [redirectTo, router]);

	// Jab tak pata chal raha ho ya redirect ho raha ho, screen ki jhalak mat dikhao.
	if (loading || redirectTo) {
		return (
			<main className="flex min-h-screen items-center justify-center bg-zinc-50" aria-busy="true">
				<div className="flex items-center gap-3 text-sm text-zinc-500">
					<span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-brand-600" />
					Loading your dashboard...
				</div>
			</main>
		);
	}

	return children;
}
