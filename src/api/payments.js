import { request } from "./client";

export async function getRevenueSummary(range = "week") {
  const params = new URLSearchParams({ range: String(range) });
  const data = await request(`/api/payments/summary?${params.toString()}`);
  return data.revenue || { total: 0, paidCount: 0 };
}

export async function createPayment(payload) {
  const data = await request("/api/payments", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return data.id;
}
