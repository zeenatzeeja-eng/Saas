import { redirect } from "next/navigation";

// Categories are managed under Products. Old links keep working.
export default function Page() {
	redirect("/dashboard/products/categories");
}
