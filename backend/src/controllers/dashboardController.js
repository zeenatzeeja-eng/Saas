import { getDashboardSummary } from "../services/dashboardService.js";

export async function summary(req, res) {
	const data = await getDashboardSummary({ storeId: req.user.storeId });
	res.json({ summary: data });
}
