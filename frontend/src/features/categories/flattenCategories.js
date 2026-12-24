// Category tree -> flat list for dropdowns: "Parent" then "Parent / Child".
export function flattenCategories(tree) {
	return tree.flatMap((parent) => [
		{ id: parent.id, slug: parent.slug, name: parent.name },
		...parent.children.map((child) => ({
			id: child.id,
			slug: child.slug,
			name: `${parent.name} / ${child.name}`,
		})),
	]);
}
