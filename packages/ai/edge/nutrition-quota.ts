/** Reserve USDA searches in their own server-only hourly quota bucket. */
export function createNutritionQuota(url: string, serviceKey: string, hourlyCap: number, fetcher: typeof fetch = fetch) {
  if (!Number.isInteger(hourlyCap) || hourlyCap < 1) throw new Error('Verified nutrition hourly cap required');
  return async (owner: string): Promise<boolean> => {
    const response = await fetcher(`${url}/rest/v1/rpc/lean_reserve_ai_budget`, {
      method: 'POST', redirect: 'error',
      headers: { apikey: serviceKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_user: owner, p_identity: 'nutrition_usda', p_daily_cap: 1000000, p_tokens: 0, p_limits: [{key:'nutrition_usda',requestsPerHour:hourlyCap}] }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Nutrition quota unavailable');
    return await response.json() === true;
  };
}
