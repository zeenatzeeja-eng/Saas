"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/useAuth";
import { AdminShell } from "@/features/admin/AdminShell";

// Only the super admin may enter; everyone else is sent to their own place.
export default function AdminLayout({ children }) {
	const router = useRouter();
	const { user, loading } = useAuth();
	const redirectTo = loading ? null : !user ? "/login" : user.role !== "super_admin" ? "/dashboard" : null;

	useEffect(() => {
		if (redirectTo) router.replace(redirectTo);
	}, [redirectTo, router]);

	if (loading || redirectTo) {
		return (
			<main className="flex min-h-screen items-center justify-center bg-zinc-50" aria-busy="true">
				<span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-brand-600" />
			</main>
		);
	}
	return <AdminShell>{children}</AdminShell>;
}
