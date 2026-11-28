/**
 * AccessNotice — what a signed-in customer sees for each access state.
 * The copy is honest by construction: a person grants access in the admin
 * dashboard after verifying a payment; nothing here ever claims that an
 * e-mail or message was sent, and no contact details are invented — getting
 * in touch points at the site's help page.
 */
import { CircleAlert, Clock, MailX, ShieldOff, TimerOff, Undo2 } from 'lucide-react';
import type { AccessRow } from './access';
import { SITE_NAME } from './access';

export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  return value.slice(0, 10);
}

export function AccessNotice({
  row, onRequest, requesting, requestError,
}: {
  row: AccessRow | null;
  onRequest?: () => void;
  requesting?: boolean;
  requestError?: string | null;
}) {
  // The server evaluates expiry on every call; an `active` row that is no
  // longer approved is therefore treated as expired.
  const status = row?.status === 'active' && row?.approved !== true ? 'expired' : row?.status ?? 'none';
  const reason = row?.reason?.trim() ?? '';
  // A person reviews each request: `request_status: 'rejected'` means the
  // request itself was declined (access status may still read `none`/`pending`).
  const rejected = row?.request_status === 'rejected';

  if (status === 'none' && !rejected) {
    return (
      <div className="acc-notice" data-state="none">
        <CircleAlert size={30} />
        <h2>Codsiga gelitaanka weli lama soo gudbin</h2>
        <p>
          Akoonkaaga waa la sameeyay, hase yeeshee {SITE_NAME} weli kuma socon karto.
          Soo gudbi codsi gelitaan — marka lacag-bixinta la hubiyo, qof ayaa ogolaanaya gelitaankaaga.
        </p>
        <p lang="en">Your account exists, but you do not have access to {SITE_NAME} yet. File an access request — a person approves it once the payment has been checked.</p>
        {onRequest && (
          <button className="ph-btn blue" onClick={onRequest} disabled={requesting}>
            {requesting ? 'Sug…' : 'Soo gudbi codsiga · Request access'}
          </button>
        )}
        <RequestError error={requestError} />
      </div>
    );
  }

  if (!rejected && status === 'pending') {
    return (
      <div className="acc-notice" data-state="pending">
        <Clock size={30} />
        <h2>Akoonkaaga waa la sugayaa ogolaansho.</h2>
        <p lang="en">Your account is awaiting approval.</p>
        <p>
          Codsigaaga gelitaanka waa la helay. Ma jiro bixin card ah oo halkan lagu sameeyo —
          lacag-bixinta marka hore waxaa laga hubiayaa, kadibna qof ayaa gacanta ku gelinaya
          gelitaankaaga. Tani waxay marmar qaadi kartaa saacadood.
        </p>
        <p lang="en">
          We have your access request. There is no card payment on this page — the payment is
          checked first, and then a person grants access by hand. This can take a little while.
        </p>
      </div>
    );
  }

  if (status === 'expired') {
    return (
      <div className="acc-notice" data-state="expired">
        <TimerOff size={30} />
        <h2>Gelitaankaaga {SITE_NAME} wuu dhamaayay</h2>
        {row?.expires_at && <p><strong>Dhammaadka kayd qoran: </strong>{formatDate(row.expires_at)}</p>}
        <p>
          Waqti gelitaanka wuu dhammaaday. Si aad u sii wadato, waxaad nala soo xiriiri kartaa
          bogga caawinta si loo cusboonaysiiyo qorshahaaga.
        </p>
        <p lang="en">Your access to {SITE_NAME} has ended. To continue, reach us via the help page so the plan can be renewed.</p>
        <HelpLink />
      </div>
    );
  }

  if (status === 'suspended') {
    return (
      <div className="acc-notice" data-state="suspended">
        <ShieldOff size={30} />
        <h2>Gelitaankaaga waa la joojiyay (suspended)</h2>
        {reason && <p><strong>Sababta la bixiyay: </strong>{reason}</p>}
        <p>
          Maamulaha ayaa joojiyay gelitaanka akoonkan. Si aad u fahanto sababta ama aad u
          codsato dib-u-furin, fadlan la hadal maamulaha bogga caawinta ee hoose.
        </p>
        <p lang="en">An administrator paused this account's access. To understand why or to ask for it to be resumed, please get in touch via the help page.</p>
        <HelpLink />
      </div>
    );
  }

  if (status === 'revoked') {
    return (
      <div className="acc-notice" data-state="revoked">
        <MailX size={30} />
        <h2>Gelitaankaaga waa la cusboonaysiin waayay — waa la noqdiyay (revoked)</h2>
        {reason && <p><strong>Sababta la bixiyay: </strong>{reason}</p>}
        <p>
          Maamulaha ayaa gelitaankaaga ka noqdiyay {SITE_NAME}. Haddii aad mooddo in kani
          qalad tahay, fadlan la hadal maamulaha bogga caawinta.
        </p>
        <p lang="en">An administrator has withdrawn access to {SITE_NAME}. If you believe this is a mistake, please get in touch via the help page.</p>
        <HelpLink />
      </div>
    );
  }

  // rejected — say exactly what happened, and that a new request is allowed.
  return (
    <div className="acc-notice" data-state="rejected">
      <Undo2 size={30} />
      <h2>Codsigaaga gelitaan waa la diidiyay</h2>
      {reason && <p><strong>Faahfaahin: </strong>{reason}</p>}
      <p>
        Qof ayaa codsigaaga akhriyay oo aan ogolaansho bixin. Codsi cusub waa la ogolaan yahay —
        haddii xaaladdaada isbeddel, soo gudbi mar kale.
      </p>
      <p lang="en">A person reviewed the request and did not approve it. Filing a new request is allowed — if your situation changed, please submit one again.</p>
      {onRequest && (
        <button className="ph-btn ghost" onClick={onRequest} disabled={requesting}>
          {requesting ? 'Sug…' : 'Soo gudbi codsi cusub · File a new request'}
        </button>
      )}
      <RequestError error={requestError} />
    </div>
  );
}

function HelpLink() {
  return (
    <a className="ph-link as-btn" href="#/help">Bogga caawinta · Help page</a>
  );
}

function RequestError({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <p className="acc-request-error" role="alert">
      Codsigu ma guulaysan: {error}
      <span lang="en">The request failed: {error}</span>
    </p>
  );
}
