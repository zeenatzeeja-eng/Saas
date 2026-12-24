import { Suspense } from "react";
import { ResetPasswordForm } from "@/features/auth/ResetPasswordForm";

export const metadata = { title: "Reset password", robots: { index: false } };

export default function Page() {
	return (
		<Suspense>
			<ResetPasswordForm />
		</Suspense>
	);
}
