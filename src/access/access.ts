/**
 * Access module — SomaliReading's half of the shared accounts + manual-approval
 * system (Supabase project shared with JollyPhonetic).
 *
 * Everything here talks to two server-side, security-definer RPCs only:
 *   - `my_access()`      → per-site access rows for the signed-in customer
 *   - `request_access`   → creates/refreshes a PENDING request for THIS site
 * Access is granted only by a person in the admin dashboard after a payment
 * has been verified. Nothing in this module can grant, fake or pass an access
 * status — `approved` is whatever the server row says when it is read.
 */
import { supabase } from '../lib/supabase';

/** The `public.websites` row this site files requests for. */
export const SITE_ID = 'somali-reading';
export const SITE_NAME = 'SomaliReading';

/** The other site on the same shared database (display-only from here). */
export const OTHER_SITE_ID = 'jolly-phonetic';
export const OTHER_SITE_NAME = 'JollyPhonetic';
export const OTHER_SITE_URL = 'https://jollyphonetic.vercel.app/';

/** Active plan ids for this site in `public.subscription_plans`. */
export const ACCESS_PLANS = ['sr-website-access', 'sr-website-lessons'] as const;
export type AccessPlanId = (typeof ACCESS_PLANS)[number];

export function isAccessPlanId(value: string | null | undefined): value is AccessPlanId {
  return !!value && (ACCESS_PLANS as readonly string[]).includes(value);
}

/** Human names for plan ids a customer may see on their access row. */
export const PLAN_NAMES: Record<string, string> = {
  'sr-website-access': 'Website Access',
  'sr-website-lessons': 'Website Access + Lessons',
  'sr-standard': 'Standard access',
};

export type AccessStatus = 'none' | 'pending' | 'active' | 'suspended' | 'revoked' | 'expired';

/** One entry of the jsonb array returned by `my_access()`. */
export type AccessRow = {
  site: string;
  site_name?: string | null;
  status: AccessStatus;
  request_status?: string | null;
  plan_id?: string | null;
  approved?: boolean | null;
  granted_at?: string | null;
  expires_at?: string | null;
  reason?: string | null;
};

/** Reads the caller's per-site access rows from the server. */
export async function fetchMyAccess(): Promise<AccessRow[]> {
  const { data, error } = await supabase.rpc('my_access');
  if (error) throw error;
  return Array.isArray(data) ? (data as AccessRow[]) : [];
}

/**
 * Files (or refreshes) the pending access request for THIS site.
 * The server ignores a plan that does not belong to this site, never grants
 * access, and keeps exactly one request per customer per site.
 */
export async function requestSiteAccess(
  opts: { planId?: string | null; fullName?: string | null; phone?: string | null } = {},
): Promise<void> {
  const { error } = await supabase.rpc('request_access', {
    p_site: SITE_ID,
    p_plan: opts.planId ?? null,
    p_full_name: opts.fullName ?? null,
    p_phone: opts.phone ?? null,
  });
  if (error) throw error;
}

/** This site's own row out of the `my_access()` array. */
export function mySiteRow(rows: AccessRow[]): AccessRow | null {
  return rows.find(r => r.site === SITE_ID) ?? null;
}

/** The row for the other website on the shared database, if any. */
export function otherSiteRow(rows: AccessRow[]): AccessRow | null {
  return rows.find(r => r.site === OTHER_SITE_ID) ?? null;
}

/* ── remember what was typed before an email-confirmation gap ────────────
 * Email confirmation is currently auto-approved (no confirmation e-mails),
 * but if it is ever switched back on, a fresh account has a session-less
 * window. The typed name/phone/plan is kept here so the request is filed as
 * soon as the session appears — a registration that never files a request is
 * the bug this module exists to fix. Keyed to the account's own email, never
 * used as an identity: only the Supabase session is.
 */
const PENDING_KEY = 'sr-pending-registration';

export type PendingRegistration = {
  email: string;
  fullName?: string;
  phone?: string;
  planId?: string | null;
  at: string;
};

export function rememberRegistration(p: Omit<PendingRegistration, 'at'>): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ ...p, at: new Date().toISOString() }));
  } catch { /* storage may be unavailable */ }
}

export function peekPendingRegistration(): PendingRegistration | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingRegistration;
    return parsed && typeof parsed.email === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPendingRegistration(): void {
  try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
}
