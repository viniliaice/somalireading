/**
 * AccessGate — wraps paid content.
 *
 *  - signed out  → a bilingual sign-in / create-account prompt (per the
 *                  owner's decision, paid content requires an approved account)
 *  - signed in, not approved → the honest AccessNotice for the current state
 *  - approved (server row says so) → the content
 *
 * It renders nothing of its own when access is approved; learning code is
 * untouched. This gate is a courtesy, not the security boundary — RLS and the
 * security-definer functions on the shared database enforce the real rules.
 */
import { GraduationCap, Loader2 } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useAccessStatus } from './useAccessStatus';
import { AccessNotice } from './AccessNotice';
import './access.css';

function GateShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="ph-page acc-page">
      <header className="ph-header">
        <a className="ph-brand" href="#/">
          <span className="ph-logo"><GraduationCap size={22} /></span>
          <span>SomaliReading<small>BARO AF-SOOMAALI · AKHRI · HADAL · FAHAM</small></span>
        </a>
      </header>
      <main className="acc-main">{children}</main>
    </div>
  );
}

function SignedOutPrompt() {
  const next = encodeURIComponent(window.location.hash || '#/dugsi');
  return (
    <GateShell>
      <div className="acc-card acc-prompt">
        <span className="acc-prompt-icon">📚</span>
        <h1>Akoon ayaa loo baahan yahay</h1>
        <p lang="en">An approved account is needed for the books, reader and lessons.</p>
        <p>
          Buugaagta, akhriska iyo casharrada waxaa laga heli karaa akoon la ogolaansho yahay.
          Samee akoon cusub ama soo gal — qorshaha aad doorato ayaa ka dib la hubiyaa.
        </p>
        <div className="ph-actions acc-actions">
          <a className="ph-btn blue" href={`#/signup?next=${next}`}>Samee akoon · Create account</a>
          <a className="ph-btn ghost" href={`#/signin?next=${next}`}>Soo gal · Sign in</a>
        </div>
        <a className="acc-back" href="#/">← Bogga hore · Back home</a>
      </div>
    </GateShell>
  );
}

export function AccessGate({ children }: { children: React.ReactNode }) {
  const { mine, approved, phase, error, requesting, refresh, request } = useAccessStatus();
  const { user } = useAuth();

  if (phase === 'loading') {
    return (
      <GateShell>
        <div className="acc-card acc-loading" role="status">
          <Loader2 size={26} className="acc-spin" />
          <p>Gelitaankaaga la hubinayo…</p>
          <p lang="en">Checking your access…</p>
        </div>
      </GateShell>
    );
  }

  if (phase === 'unconfigured') {
    return (
      <GateShell>
        <div className="acc-card">
          <div className="acc-config-error" role="alert">
            <h1>Adeegga akoonka weli lama shubin</h1>
            <p lang="en">
              Supabase environment variables are missing on this deployment
              (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY), so access cannot be checked.
            </p>
            <a className="ph-btn ghost" href="#/">← Bogga hore · Back home</a>
          </div>
        </div>
      </GateShell>
    );
  }

  if (phase === 'signed-out') return <SignedOutPrompt />;

  if (phase === 'error') {
    return (
      <GateShell>
        <div className="acc-card">
          <div className="acc-notice" data-state="error">
            <h2>Xiriirka server-ka wuu fashilmay</h2>
            <p lang="en">We could not check your access. Try again.</p>
            {error && <p className="acc-request-error">{error}</p>}
            <button className="ph-btn blue" onClick={() => { void refresh(); }}>Mar kale isku day · Retry</button>
          </div>
        </div>
      </GateShell>
    );
  }

  if (!approved) {
    return (
      <GateShell>
        <div className="acc-card">
          <p className="acc-identity">
            <strong>{user?.email}</strong>
            <a href="#/account">Akoonkayga · My account</a>
          </p>
          <AccessNotice
            row={mine}
            requesting={requesting}
            onRequest={() => { void request(); }}
          />
        </div>
      </GateShell>
    );
  }

  return <>{children}</>;
}
