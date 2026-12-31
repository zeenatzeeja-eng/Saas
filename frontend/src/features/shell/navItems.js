// Sidebar menu in one place: add new items here. Groups render with a heading.
export const NAV_GROUPS = [
	{
		items: [
			{ label: "Home", href: "/dashboard", icon: "dashboard" },
			{
				label: "Orders",
				href: "/dashboard/orders",
				icon: "orders",
				children: [
					{ label: "All orders", href: "/dashboard/orders" },
					{ label: "Create order", href: "/dashboard/orders/new" },
					{ label: "Abandoned carts", href: "/dashboard/orders/abandoned" },
					{ label: "Returns", href: "/dashboard/orders/returns" },
					{ label: "Invoices", href: "/dashboard/orders/invoices" },
				],
			},
			{
				label: "Products",
				href: "/dashboard/products",
				icon: "products",
				children: [
					{ label: "All products", href: "/dashboard/products" },
					{ label: "Categories", href: "/dashboard/products/categories" },
					{ label: "Inventory", href: "/dashboard/products/inventory" },
					{ label: "Attributes", href: "/dashboard/products/attributes" },
					{ label: "Bulk upload", href: "/dashboard/products/bulk-upload" },
				],
			},
			{ label: "Customers", href: "/dashboard/customers", icon: "customers" },
			{ label: "Coupons", href: "/dashboard/coupons", icon: "coupons" },
		],
	},
	{
		heading: "Online store",
		items: [
			{
				label: "Appearance",
				href: "/dashboard/storefront",
				icon: "palette",
				children: [
					{ label: "Themes", href: "/dashboard/storefront/themes" },
					{ label: "Customize home", href: "/dashboard/storefront" },
					{ label: "Banners", href: "/dashboard/storefront/banners" },
					{ label: "Navigation menu", href: "/dashboard/storefront/menus" },
					{ label: "Pages", href: "/dashboard/storefront/pages" },
					{ label: "Blog", href: "/dashboard/storefront/blog" },
					{ label: "Media", href: "/dashboard/storefront/media" },
				],
			},
		],
	},
	{
		items: [
			{ label: "Billing", href: "/dashboard/billing", icon: "card" },
			{ label: "Settings", href: "/dashboard/settings", icon: "settings" },
		],
	},
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

// Most specific label for the current path, for the top bar title.
export function titleForPath(pathname) {
	let best = { label: "Dashboard", length: 0 };
	for (const item of NAV_ITEMS) {
		for (const link of [item, ...(item.children ?? [])]) {
			const matches =
				pathname === link.href ||
				(link.href !== "/dashboard" && pathname.startsWith(`${link.href}/`));
			if (matches && link.href.length > best.length) {
				best = { label: link.label, length: link.href.length };
			}
		}
	}
	return best.label;
}
