import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export function ComingSoonSection({ title }) {
	return (
		<div>
			<PageHeader title={title} actions={<Badge tone="brand">Coming soon</Badge>} />
			<Card>
				<EmptyState
					icon={<span className="text-lg">✦</span>}
					title={`${title} is on the way`}
					description="We are building this part of your dashboard. Everything else keeps working as usual."
				/>
			</Card>
		</div>
	);
}
