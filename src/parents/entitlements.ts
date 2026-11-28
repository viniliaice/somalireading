import type { PlanId } from './pricing';

/**
 * Plan entitlement layer — the integration point for paid access.
 *
 * STATUS: the account system is now live (src/access/ + Supabase), but there
 * is still NO payment gateway: access is granted manually in the admin
 * dashboard after a payment has been verified, and the gate in src/main.tsx
 * consults the server row via `my_access()` — never a button click.
 *
 * This module keeps its device-local helpers. `PAYMENTS_ENABLED` stays false:
 * it must only flip once server-verified purchases (rather than manual admin
 * approval of a recorded payment) drive `planFor`.
 */
export const PAYMENTS_ENABLED = false;

export type Entitlement = 'website' | 'lessons';

const PLAN_ENTITLEMENTS: Record<PlanId, Entitlement[]> = {
  website: ['website'],
  full: ['website', 'lessons'],
};

export function entitlementsFor(plan: PlanId): Entitlement[] {
  return PLAN_ENTITLEMENTS[plan] ?? [];
}

/**
 * @param plan the SERVER-VERIFIED plan of the signed-in user.
 *   Never pass a value derived from a button click or URL parameter.
 */
export function isUnlocked(plan: PlanId, entitlement: Entitlement): boolean {
  if (!PAYMENTS_ENABLED) return true; // open access while payments are unimplemented
  return entitlementsFor(plan).includes(entitlement);
}
