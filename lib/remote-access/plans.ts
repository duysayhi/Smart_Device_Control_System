export const planIds = ['free', 'pro', 'team'] as const;
export type PlanId = (typeof planIds)[number];

export const remotePlans = {
  free: { name: 'Free', price: 0, dailyAgentRequests: 10, audience: 'Trải nghiệm và hỗ trợ cá nhân' },
  pro: { name: 'Pro', price: 149_000, dailyAgentRequests: 100, audience: 'Kỹ thuật viên hỗ trợ thường xuyên' },
  team: { name: 'Team', price: 499_000, dailyAgentRequests: 500, audience: 'Tài khoản trực hỗ trợ có lưu lượng cao' },
} satisfies Record<PlanId, { name: string; price: number; dailyAgentRequests: number; audience: string }>;

export function remotePlanId(value: unknown): PlanId {
  return planIds.find(id => id === value) ?? 'free';
}
