/**
 * useAccessStatus — one probe for the whole app.
 *
 * Phases:
 *   loading       auth or `my_access()` still in flight
 *   signed-out    no Supabase session
 *   unconfigured  Supabase env vars missing on this deployment
 *   ready         rows are in (approved = server said approved)
 *   error         the probe failed (retry available)
 *
 * It also files a remembered registration the moment a session exists, so an
 * account created during an email-confirmation window never ends up invisible
 * to the business.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import {
  clearPendingRegistration, fetchMyAccess, isAccessPlanId, mySiteRow,
  peekPendingRegistration, requestSiteAccess, type AccessRow,
} from './access';

export type AccessPhase = 'loading' | 'signed-out' | 'unconfigured' | 'ready' | 'error';

export type AccessStatus = {
  phase: AccessPhase;
  /** All rows from `my_access()` — both websites — once ready. */
  rows: AccessRow[] | null;
  /** This site's row (null when signed out or not yet loaded). */
  mine: AccessRow | null;
  /** True only when the server row says approved (active and not expired). */
  approved: boolean;
  error: string | null;
  requesting: boolean;
  refresh: () => Promise<void>;
  request: (opts?: { planId?: string | null; fullName?: string | null; phone?: string | null }) => Promise<{ ok: boolean; message?: string }>;
};

export function useAccessStatus(): AccessStatus {
  const { session, user, configured, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<AccessRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const filingRef = useRef(false);

  const load = useCallback(async () => {
    if (!configured) return;
    if (!session) { setRows(null); setError(null); return; }
    try {
      const data = await fetchMyAccess();
      setRows(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [configured, session]);

  useEffect(() => {
    if (configured && session) void load();
  }, [configured, session, load]);

  // A remembered registration + an existing session → file the request now.
  useEffect(() => {
    if (filingRef.current || !session || !user) return;
    const pending = peekPendingRegistration();
    if (!pending || pending.email !== user.email) return;
    filingRef.current = true;
    requestSiteAccess({
      planId: isAccessPlanId(pending.planId) ? pending.planId : null,
      fullName: pending.fullName ?? null,
      phone: pending.phone ?? null,
    })
      .then(() => { clearPendingRegistration(); return load(); })
      .catch(() => { /* keep the pending entry; retried on the next load */ })
      .finally(() => { filingRef.current = false; });
  }, [session, user, load]);

  const request = useCallback(async (opts?: { planId?: string | null; fullName?: string | null; phone?: string | null }) => {
    setRequesting(true);
    try {
      await requestSiteAccess(opts ?? {});
      await load();
      return { ok: true };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : String(e) };
    } finally {
      setRequesting(false);
    }
  }, [load]);

  const mine = rows ? mySiteRow(rows) : null;
  const phase: AccessPhase =
    !configured ? 'unconfigured'
      : authLoading ? 'loading'
        : !session ? 'signed-out'
          : error ? 'error'
            : rows ? 'ready'
              : 'loading';

  return {
    phase,
    rows,
    mine,
    approved: mine?.approved === true,
    error,
    requesting,
    refresh: load,
    request,
  };
}
