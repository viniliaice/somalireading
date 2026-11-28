/**
 * #/account — the customer's account page.
 * Shows the signed-in email and the access status of BOTH websites on the
 * shared database (a person who bought one sees the other's state too — that
 * is correct). SomaliReading actions live here; the other site is display-only
 * with a link to where its access is managed.
 */
import { ArrowRight, GraduationCap, Loader2, RefreshCw } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useAccessStatus } from './useAccessStatus';
import { AccessNotice, formatDate } from './AccessNotice';
import { OTHER_SITE_NAME, OTHER_SITE_URL, PLAN_NAMES, SITE_NAME, type AccessRow } from './access';
import './access.css';

function statusLabel(row: AccessRow): string {
  if (row.request_status === 'rejected') return 'rejected';
  if (row.status === 'active' && row.approved !== true) return 'expired';
  return row.status;
}

function StatusChip({ row }: { row: AccessRow }) {
  const s = statusLabel(row);
  const label: Record<string, string> = {
    none: 'Codsiga ma jiro · No request',
    pending: 'Sugitaan · Pending',
    active: 'Furan · Active',
    expired: 'Dhamaaday · Expired',
    suspended: 'La joojiyay · Suspended',
    revoked: 'La noqdiyay · Revoked',
    rejected: 'La diidiyay · Rejected',
  };
  return <span className={`acc-chip acc-chip-${s}`}>{label[s] ?? s}</span>;
}

function SiteCard({ row, mine, children }: { row: AccessRow | null; mine: boolean; children?: React.ReactNode }) {
  return (
    <section className={`acc-site-card ${mine ? 'acc-site-own' : ''}`}>
      <div className="acc-site-head">
        <h2>{row?.site_name || (mine ? SITE_NAME : OTHER_SITE_NAME)}</h2>
        {row && <StatusChip row={row} />}
      </div>
      {children}
    </section>
  );
}

export function AccountPage() {
  const { user } = useAuth();
  const { rows, mine, phase, error, requesting, refresh, request } = useAccessStatus();

  if (phase === 'signed-out') {
    return (
      <div className="ph-page acc-page">
        <header className="ph-header">
          <a className="ph-brand" href="#/">
            <span className="ph-logo"><GraduationCap size={22} /></span>
            <span>SomaliReading<small>BARO AF-SOOMAALI · AKHRI · HADAL · FAHAM</small></span>
          </a>
        </header>
        <main className="acc-main">
          <div className="acc-card acc-prompt">
            <h1>Soo gal si aad akoonkaaga u aragto</h1>
            <p lang="en">Sign in to see your account and access status.</p>
            <div className="ph-actions acc-actions">
              <a className="ph-btn blue" href="#/signin?next=%23%2Faccount">Soo gal · Sign in</a>
              <a className="ph-btn ghost" href="#/signup">Samee akoon · Create account</a>
            </div>
            <a className="acc-back" href="#/">← Bogga hore · Back home</a>
          </div>
        </main>
      </div>
    );
  }

  const other = rows?.find(r => r.site !== mine?.site) ?? null;

  return (
    <div className="ph-page acc-page">
      <header className="ph-header">
        <a className="ph-brand" href="#/">
          <span className="ph-logo"><GraduationCap size={22} /></span>
          <span>SomaliReading<small>BARO AF-SOOMAALI · AKHRI · HADAL · FAHAM</small></span>
        </a>
      </header>
      <main className="acc-main acc-account">
        <h1>Akoonkayga</h1>
        <p className="acc-sub" lang="en">My account — access status for both websites on the shared database.</p>

        <div className="acc-identity acc-identity-page">
          <strong>{user?.email}</strong>
          <button className="acc-refresh" onClick={() => { void refresh(); }} disabled={requesting}>
            <RefreshCw size={14} /> Cusboonaysii · Refresh
          </button>
        </div>

        {phase === 'loading' && <div className="acc-card acc-loading" role="status"><Loader2 size={24} className="acc-spin" /><p>Soo raraya xogta akoonka…</p></div>}

        {phase === 'unconfigured' && (
          <div className="acc-card">
            <div className="acc-config-error" role="alert">
              <h2>Adeegga akoonka weli lama shubin</h2>
              <p lang="en">Supabase environment variables are missing on this deployment, so access status cannot be shown.</p>
            </div>
          </div>
        )}

        {phase === 'error' && (
          <div className="acc-card">
            <div className="acc-notice" data-state="error">
              <h2>Xiriirka server-ka wuu fashilmay</h2>
              <p lang="en">We could not load your access rows. Try again.</p>
              {error && <p className="acc-request-error">{error}</p>}
              <button className="ph-btn blue" onClick={() => { void refresh(); }}>Mar kale isku day · Retry</button>
            </div>
          </div>
        )}

        {phase === 'ready' && (
          <>
            <SiteCard row={mine} mine>
              <p className="acc-site-note">
                Madashan (website) iyo JollyPhonetic waxay wadaagaan kaydinka akoonnada —
                xaalad labadaba halkan ayaa lagu arkaa.
                <span lang="en">Both websites share one database; their statuses are shown here.</span>
              </p>
              <AccessNotice
                row={mine}
                requesting={requesting}
                onRequest={() => { void request(); }}
              />
              {mine?.approved === true && (
                <div className="acc-approved">
                  <h3>Waxaad haysataa</h3>
                  <p className="acc-plan-name">{mine.plan_id ? (PLAN_NAMES[mine.plan_id] ?? mine.plan_id) : 'Gelitaan la ansixiyay'}</p>
                  <ul className="acc-when">
                    {mine.granted_at && <li><strong>Gelitaan laga bilaabay: </strong>{formatDate(mine.granted_at)}</li>}
                    {mine.expires_at && <li><strong>Wuu dhamaayaa: </strong>{formatDate(mine.expires_at)}</li>}
                    {!mine.expires_at && <li lang="en">No end date is recorded for this plan yet.</li>}
                  </ul>
                  <a className="ph-btn blue" href="#/dugsi">Gal madasha · Enter the site <ArrowRight size={16} /></a>
                </div>
              )}
            </SiteCard>

            <SiteCard row={other} mine={false}>
              {other ? (
                <>
                  <p className="acc-site-note">
                    {OTHER_SITE_NAME} waa bogga walaalka oo wadaaga kaydinka akoonnada.
                    Gelitaankiisa waa lagu maareeyaa halkaas.
                    <span lang="en">{OTHER_SITE_NAME} shares this database; its access is managed on its own site.</span>
                  </p>
                  <p className="acc-jp-status">
                    Xaaladda jadwalka kore ayaa lagu muujiyay
                    {other.approved === true && other.plan_id && (
                      <> · {PLAN_NAMES[other.plan_id] ?? other.plan_id}{other.expires_at ? ` (dhammaadka ${formatDate(other.expires_at)})` : ''}</>
                    )}
                  </p>

                  <a className="ph-btn ghost" href={OTHER_SITE_URL} target="_blank" rel="noreferrer">
                    Fur {OTHER_SITE_NAME} <ArrowRight size={15} />
                  </a>
                </>
              ) : (
                <p className="acc-site-note" lang="en">No row was returned for {OTHER_SITE_NAME} yet.</p>
              )}
            </SiteCard>

            {mine && (mine.status === 'none') && (
              <p className="acc-plan-hint">
                Codsi qorshaysan (tusaale: Website Access ama Website Access + Lessons) waa lagu soo
                gudbin karaa bogga qiimaha — dooro qorsha, markaas codsiga ayaa si toos ah u xigaya qorshahaas.
                <span lang="en">To file a request tied to a plan, pick a plan in the pricing section — the request then carries that plan id.</span>
                <a href="#/#qiimaha">Qiimaha · Pricing</a>
              </p>
            )}
          </>
        )}

        <a className="acc-back" href="#/">← Bogga hore · Back home</a>
      </main>
    </div>
  );
}
