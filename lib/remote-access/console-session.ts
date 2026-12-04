import { remotePlanId, type PlanId } from './plans';

export type ConsoleAccount = { email: string; admin: boolean; plan: PlanId };

export async function currentAccount(signal?: AbortSignal): Promise<ConsoleAccount | null> {
  const timeout = AbortSignal.timeout(15000);
  const response = await fetch('/api/remote-access?view=account', {
    cache: 'no-store', signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const view = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(view.error ?? 'Không tải được tài khoản.');
  return view.account ? { email: view.account.email, admin: !!view.account.admin, plan: remotePlanId(view.account.plan) } : null;
}

export async function postConsole(body: object) {
  const response = await fetch('/api/remote-access', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? 'Không kết nối được máy chủ.');
  return result;
}
