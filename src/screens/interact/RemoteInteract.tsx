import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/store';
import * as M from '../../learning/mission/mission';
import type { PersonalChoices } from '../../learning/personalise/personalise';
import type { Role } from '../../missions/map01-canteen/interaction';
import { CODE_LENGTH } from '../../pair/pairRoom';
import type { ClosedReason, PairError } from '../../pair/realtime/protocol';
import { Board, MissionComplete, RoleCard, RoundDone, useHideOnBackground } from './InteractScreen';
import { QrCode } from './QrCode';

/** Plain-English reasons, for a child (spec §8.4: invalid joins get a clear message, never a stack trace). */
export const PAIR_ERROR: Record<PairError, string> = {
  BAD_REQUEST: 'Something went wrong. Please try again.',
  UNAUTHORISED: 'This phone could not connect. Check the internet and try again.',
  RATE_LIMITED: 'Too many rooms were made on this phone. Wait a while, or play on one phone.',
  CODE_MISMATCH: 'That code is not right. Ask your partner to say it again.',
  LOCKED: 'Too many wrong codes. Wait 30 seconds, then try again.',
  EXPIRED: 'This code has expired. Ask your partner to make a new one.',
  CLOSED: 'This pair room is closed.',
  ALREADY_PAIRED: 'This room already has two players.',
  OWN_ROOM: 'This is your own code. Your partner types it on their phone.',
  NOT_MEMBER: 'This phone is not in that room.',
  NOT_YOUR_TURN: 'Wait for your partner: it is their turn.',
  NOT_NOW: 'Not yet. Wait for your partner.',
  STALE: 'Your partner was faster. The screen is up to date now.',
  BAD_VALUE: 'That choice is not on the list.',
  SERVER: 'The pairing service had a problem. Try again, or play on one phone.',
  OFFLINE: 'No connection right now. Your progress is safe on this phone.',
};

const CLOSED: Record<ClosedReason, string> = {
  expired: 'This pair room has expired (rooms last 2 hours).',
  'join-timeout': 'Nobody joined within 10 minutes, so the code stopped working.',
  idle: 'The room closed after 15 minutes without any activity.',
  left: 'The room was closed on one of the phones.',
  completed: 'The mission is complete.',
};

const ROLE_LABEL: Record<Role, string> = { customer: 'Customer', vendor: 'Vendor' };

/** Two-phone options on the Interact intro: make a code, or join a partner's code or QR link. */
export function TwoPhoneChoice() {
  const a = useApp.getState();
  const pendingJoin = useApp((s) => s.pendingJoin);
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (!a.remoteAvailable()) {
    return pendingJoin ? (
      <p className="field-error small" role="alert" data-testid="remote-unavailable">
        This phone cannot use two-phone play right now (no internet, or not set up). Play on one phone instead.
      </p>
    ) : null;
  }
  const run = (p: Promise<PairError | null>) => {
    setBusy(true);
    setError(null);
    void p.then((err) => {
      setBusy(false);
      if (err) setError(PAIR_ERROR[err]);
    });
  };
  return (
    <div className="mode-choice" data-testid="two-phones">
      <h2>Or play on two phones</h2>
      <p className="muted small">
        Each of you uses your own phone. Only a private code joins you: there is no list of rooms, no chat and no names. Only the game steps are sent, and the room is deleted within a day.
      </p>
      {pendingJoin && (
        <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={() => run(a.joinRemoteByLink())} data-testid="join-from-link">
          Join your partner’s room (from the QR code)
        </button>
      )}
      <button type="button" className="btn btn-emerald btn-block" disabled={busy} onClick={() => run(a.createRemoteRoom())} data-testid="create-remote">
        Two phones: make a code for my partner
      </button>
      {!joining ? (
        <button type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={() => setJoining(true)} data-testid="open-join-remote">
          Two phones: type my partner’s code
        </button>
      ) : (
        <form
          className="answer"
          onSubmit={(e) => {
            e.preventDefault();
            run(a.joinRemoteByCode(typed));
          }}
        >
          <label className="typed">
            <span className="small">Partner’s code ({CODE_LENGTH} letters and numbers)</span>
            <input type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={12} value={typed} onChange={(e) => setTyped(e.target.value)} data-testid="remote-code-input" aria-invalid={error ? true : undefined} />
          </label>
          <div className="answer-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setJoining(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || !typed.trim()} data-testid="join-remote">
              Join
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="field-error" role="alert" data-testid="remote-error">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The card name and food note never leave this phone. On the host's own
 * Customer card they are added back here, for display on this phone only.
 */
function withOwnText(m: M.MissionState | null, me: M.Player, c: PersonalChoices | null): M.MissionState | null {
  if (!m || !c) return m;
  return { ...m, rounds: m.rounds.map((r) => (r.customer === me && r.card.source === 'personal' ? { ...r, card: { ...r.card, cardName: c.cardName, foodNote: c.foodNote } } : r)) };
}

/** Stage 6 Interact on two phones: this device shows only its own role (spec §8.1, §8.4). */
export function RemoteInteract({ onDone }: { onDone(): void }) {
  const data = useApp((s) => s.data);
  const status = useApp((s) => s.pairLinkStatus);
  const error = useApp((s) => s.pairError);
  const link = data.pair.link!;
  const mission = withOwnText(data.pair.mission, link.me, data.personalise.choices);
  const a = useApp.getState();

  // After a reload, pick the room up again.
  useEffect(() => {
    void useApp.getState().resumeRemote();
  }, [link.roomId]);

  let body;
  if (mission?.completedAt) body = <MissionComplete mission={mission} onDone={onDone} me={link.me} />;
  else if (link.status === 'closed' || !mission) body = <RoomClosed reason={link.closedReason} />;
  else if (link.status === 'open') body = <HostWaiting />;
  else {
    const r = M.currentRound(mission);
    if (r.briefing !== 'done') body = <RemoteBriefing key={r.round} round={r} me={link.me} ready={link.ready[link.me]} />;
    else if (r.result) body = <RoundDone round={r} mission={mission} me={link.me} />;
    else body = <Board mission={mission} round={r} muted={data.settings.audioMuted} me={link.me} />;
  }
  return (
    <div data-testid="remote-interact" data-me={link.me} data-link={status ?? 'none'}>
      {status === 'lost' && link.status !== 'closed' && (
        <div className="link-banner small" role="status" data-testid="link-lost">
          <span>
            <strong>Connection lost.</strong> Your progress is safe. Trying again…
          </span>
          <button type="button" className="btn btn-ghost" onClick={() => void a.resumeRemote()} data-testid="link-retry">
            Try again
          </button>
        </div>
      )}
      {error && error !== 'STALE' && error !== 'OFFLINE' && link.status !== 'closed' && (
        <p className="field-error small" role="alert" data-testid="remote-error">
          {PAIR_ERROR[error]}
        </p>
      )}
      {body}
    </div>
  );
}

function HostWaiting() {
  const a = useApp.getState();
  const secret = useApp((s) => s.pairSecret);
  return (
    <section className="practice-card" data-testid="remote-waiting">
      <header className="practice-head">
        <span className="eyebrow">Two phones · your private code</span>
        <h1 tabIndex={-1} data-autofocus>
          Waiting for your partner
        </h1>
      </header>
      {secret ? (
        <>
          <p className="pair-code" aria-label={`Code: ${secret.code.split('').join(' ')}`} data-testid="remote-code-value">
            {secret.code}
          </p>
          <p className="small">Say the code to your partner in English, one letter or number at a time, or let them scan the QR code with their phone camera. Show it only to your partner.</p>
          <QrCode text={secret.link} label="QR code to join this pair room" />
          <p className="muted small">The code and the QR code work for 10 minutes, for one partner only.</p>
        </>
      ) : (
        <p className="small" data-testid="code-hidden">
          The code is hidden after the app was reopened. If your partner has not joined yet, make a new code.
        </p>
      )}
      <button
        type="button"
        className="btn btn-ghost btn-block"
        onClick={() => {
          void a.leaveRemote().then(() => a.playOnOneDevice());
        }}
        data-testid="cancel-remote"
      >
        Cancel and go back
      </button>
    </section>
  );
}

/** Each phone sees only its own card for this round, then taps Ready. */
function RemoteBriefing({ round, me, ready }: { round: M.RoundState; me: M.Player; ready: boolean }) {
  const a = useApp.getState();
  const role: Role = round.customer === me ? 'customer' : 'vendor';
  const [revealed, setRevealed] = useState(false);
  const headRef = useRef<HTMLHeadingElement>(null);
  useHideOnBackground(() => setRevealed(false));
  return (
    <section className="practice-card" data-testid="remote-briefing" data-role={role} data-ready={ready}>
      <header className="practice-head">
        <span className="eyebrow">Round {round.round} · your private card</span>
        <h1 tabIndex={-1} ref={headRef} data-autofocus>
          {ready ? 'Waiting for your partner…' : `You are the ${ROLE_LABEL[role]}`}
        </h1>
        <p className="muted small" lang="th">
          {role === 'customer' ? 'คุณคือลูกค้า' : 'คุณคือคนขาย'} อ่านการ์ดของคุณ อย่าให้เพื่อนเห็น
        </p>
      </header>
      {revealed ? <RoleCard role={role} round={round} /> : <p className="handoff">Your card is private. Open it when only you can see your screen.</p>}
      <div className="answer-actions">
        <button type="button" className="btn btn-ghost" onClick={() => setRevealed(!revealed)} data-testid="remote-toggle-card">
          {revealed ? 'Hide my card' : `Show my ${ROLE_LABEL[role]} card`}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={ready}
          onClick={() => {
            setRevealed(false);
            a.briefingNext();
          }}
          data-testid="remote-ready"
        >
          {ready ? 'Ready ✓' : 'I’m ready'}
        </button>
      </div>
      {ready && (
        <p className="waiting-partner small" role="status" data-testid="waiting-ready">
          The mission starts when your partner is ready too. You can still check your card.
        </p>
      )}
    </section>
  );
}

function RoomClosed({ reason }: { reason: ClosedReason | null }) {
  const a = useApp.getState();
  return (
    <section className="practice-card" data-testid="remote-closed" data-reason={reason ?? 'unknown'}>
      <header className="practice-head">
        <span className="eyebrow">Two phones</span>
        <h1 tabIndex={-1} data-autofocus>
          This pair room is closed
        </h1>
      </header>
      <p>{reason ? CLOSED[reason] : 'The room is no longer available.'}</p>
      <p className="small">You can make a new room, or play together on one phone.</p>
      <button type="button" className="btn btn-primary btn-block" onClick={() => a.playOnOneDevice()} data-testid="play-one-device">
        Start again (one phone or a new code)
      </button>
    </section>
  );
}
