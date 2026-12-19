import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/store';
import { useAudio } from '../../audio/useAudio';
import { Dialog } from '../../components/Dialog';
import * as M from '../../learning/mission/mission';
import { customerPayload, vendorPayload } from '../../learning/mission/payloads';
import { menuItem } from '../../learning/mission/transaction';
import { turn as turnDef, type Role } from '../../missions/map01-canteen/interaction';
import { CODE_LENGTH, type JoinError } from '../../pair/pairRoom';
import { ChoiceGroup } from '../practice/ChoiceGroup';
import { CustomerCardView, VendorCardView } from './RoleCards';
import { RemoteInteract, TwoPhoneChoice } from './RemoteInteract';

const ROLE_LABEL: Record<Role, string> = { customer: 'Customer', vendor: 'Vendor' };
const ROLE_TH: Record<Role, string> = { customer: 'ลูกค้า', vendor: 'คนขาย' };
const PLAYER_LABEL: Record<M.Player, string> = { p1: 'Player 1 (you)', p2: 'Player 2 (partner)' };
/** On two phones each device is one player: "You" and "Your partner". */
export const playerLabel = (p: M.Player, me?: M.Player) => (me ? (p === me ? 'You' : 'Your partner') : PLAYER_LABEL[p]);
const JOIN_ERROR: Record<JoinError, string> = {
  CODE_MISMATCH: 'That code is not right. Ask Player 1 to say it again.',
  LOCKED: 'Too many wrong codes. Wait 30 seconds, then try again.',
  EXPIRED: 'This code has expired. Make a new pair room.',
  CLOSED: 'This pair room is closed.',
  ALREADY_PAIRED: 'You are already paired.',
  NOT_CONFIGURED: 'Two-phone pairing is not available.',
};

/** Hide a revealed private card when the app goes to the background (app switchers take screenshots). */
export function useHideOnBackground(hide: () => void) {
  const cb = useRef(hide);
  cb.current = hide;
  useEffect(() => {
    const onVis = () => document.visibilityState === 'hidden' && cb.current();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
}

export function RoleCard({ role, round }: { role: Role; round: M.RoundState }) {
  return role === 'customer' ? <CustomerCardView p={customerPayload(round.card)} /> : <VendorCardView p={vendorPayload()} />;
}

/** Stage 6 Interact: local pass-and-play (spec §8.2) with the "speak, then the listener confirms" protocol (D3). */
export function InteractScreen({ onDone }: { onDone(): void }) {
  const data = useApp((s) => s.data);
  const { room, mission, link } = data.pair;
  let body;
  if (link) body = <RemoteInteract onDone={onDone} />;
  else if (!room) body = <PairIntro />;
  else if (!mission) body = <JoinStep code={room.visibleCode} />;
  else {
    const r = M.currentRound(mission);
    if (mission.completedAt) body = <MissionComplete mission={mission} onDone={onDone} />;
    else if (r.briefing !== 'done') body = <Briefing key={`${r.round}-${r.briefing}`} round={r} />;
    else if (r.result) body = <RoundDone round={r} mission={mission} />;
    else body = <Board mission={mission} round={r} muted={data.settings.audioMuted} />;
  }
  return (
    <div className="practice" data-testid="interact-screen">
      {body}
    </div>
  );
}

function PairIntro() {
  const a = useApp.getState();
  const [busy, setBusy] = useState(false);
  return (
    <section className="practice-card" data-testid="pair-intro">
      <header className="practice-head">
        <span className="eyebrow">Stage 6 · Interact</span>
        <h1 tabIndex={-1} data-autofocus>
          Lunch Mission with a partner
        </h1>
        <p className="muted small" lang="th">
          ทำภารกิจซื้ออาหารกลางวันกับเพื่อน บนโทรศัพท์เครื่องเดียว
        </p>
      </header>
      <ul className="summary-list small">
        <li>Play with a Trusted Friend/Partner sitting next to you: a classmate, your teacher or someone at home.</li>
        <li>One of you is the Customer, one is the Vendor. Each has a private card. Do not look at your partner’s card.</li>
        <li>Speak in English. The listener taps what they heard.</li>
        <li>Then swap roles. You both need to play both roles.</li>
      </ul>
      <p className="muted small">One phone: no names are needed and nothing is sent anywhere. Everything stays on this phone.</p>
      <button
        type="button"
        className="btn btn-primary btn-block"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void a.createPairRoom().finally(() => setBusy(false));
        }}
        data-testid="create-room"
      >
        Make a private pair code
      </button>
      <TwoPhoneChoice />
    </section>
  );
}

function JoinStep({ code }: { code: string }) {
  const a = useApp.getState();
  const [shown, setShown] = useState(true);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  if (shown)
    return (
      <section className="practice-card" data-testid="pair-code">
        <header className="practice-head">
          <span className="eyebrow">Pair room · Player 1</span>
          <h1 tabIndex={-1} data-autofocus>
            Your private pair code
          </h1>
        </header>
        <p className="pair-code" aria-label={`Code: ${code.split('').join(' ')}`} data-testid="code-value">
          {code}
        </p>
        <p className="small">Say the code to your partner in English, one letter or number at a time. Then hide it and give them the phone.</p>
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={() => {
            setShown(false);
            requestAnimationFrame(() => headRef.current?.focus());
          }}
          data-testid="hide-code"
        >
          Hide the code and hand over
        </button>
      </section>
    );
  return (
    <section className="practice-card" data-testid="join-step">
      <header className="practice-head">
        <span className="eyebrow">Pair room · Player 2</span>
        <h1 tabIndex={-1} ref={headRef} data-autofocus>
          Type the code you heard
        </h1>
      </header>
      <form
        className="answer"
        onSubmit={(e) => {
          e.preventDefault();
          const err = a.joinPairRoom(typed);
          setError(err ? JOIN_ERROR[err] : null);
        }}
      >
        <label className="typed">
          <span className="small">Pair code ({CODE_LENGTH} letters and numbers)</span>
          <input type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={12} value={typed} onChange={(e) => setTyped(e.target.value)} data-testid="code-input" aria-invalid={error ? true : undefined} />
        </label>
        {error && (
          <p className="field-error" role="alert" data-testid="join-error">
            {error}
          </p>
        )}
        <div className="answer-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setShown(true)}>
            Show the code again
          </button>
          <button type="submit" className="btn btn-primary" disabled={!typed.trim()} data-testid="join">
            Join
          </button>
        </div>
      </form>
    </section>
  );
}

/** Private card reveal and hide-and-hand-over (spec §8.2). The card exists in the page only while revealed. */
function Briefing({ round }: { round: M.RoundState }) {
  const a = useApp.getState();
  const role: Role = round.briefing === 'customer' ? 'customer' : 'vendor';
  const player = M.playerFor(round, role);
  const [revealed, setRevealed] = useState(false);
  const headRef = useRef<HTMLHeadingElement>(null);
  useHideOnBackground(() => setRevealed(false));
  const hide = () => {
    setRevealed(false);
    a.briefingNext();
  };
  return (
    <section className="practice-card" data-testid="briefing" data-role={role} data-revealed={revealed}>
      <header className="practice-head">
        <span className="eyebrow">
          Round {round.round} · private card {role === 'customer' ? '1' : '2'} of 2
        </span>
        <h1 tabIndex={-1} ref={headRef} data-autofocus>
          {revealed ? `Your ${ROLE_LABEL[role]} card` : `${PLAYER_LABEL[player]}: you are the ${ROLE_LABEL[role]}`}
        </h1>
        <p className="muted small" lang="th">
          {revealed ? 'อ่านการ์ดของคุณ อย่าให้เพื่อนเห็น' : `คุณคือ${ROLE_TH[role]} หยิบโทรศัพท์ แล้วเปิดการ์ดของคุณ`}
        </p>
      </header>
      {revealed ? (
        <>
          <RoleCard role={role} round={round} />
          <p className="small">Remember your card. You can peek again later, privately.</p>
          <button type="button" className="btn btn-primary btn-block" onClick={hide} data-testid="hide-card">
            {role === 'customer' ? 'Hide my card and hand to the Vendor' : 'Hide my card and start'}
          </button>
        </>
      ) : (
        <>
          <p className="handoff" data-testid="handoff">
            <span aria-hidden="true">🤝 </span>Give the phone to <strong>{PLAYER_LABEL[player]}</strong>. Only the {ROLE_LABEL[role]} looks at the next screen.
          </p>
          <button type="button" className="btn btn-primary btn-block" onClick={() => setRevealed(true)} data-testid="reveal-card">
            I am the {ROLE_LABEL[role]}: show my card
          </button>
        </>
      )}
    </section>
  );
}

/** Re-open your own card during the mission, after confirming only you are looking. */
export function PeekButton({ role, round }: { role: Role; round: M.RoundState }) {
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  useHideOnBackground(() => setRevealed(false));
  const close = () => {
    setOpen(false);
    setRevealed(false);
  };
  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(true)} data-testid={`peek-${role}`}>
        🔒 {ROLE_LABEL[role]} card
      </button>
      <Dialog open={open} title={`${ROLE_LABEL[role]} card`} onClose={close} testId="peek-dialog">
        {revealed ? (
          <>
            <RoleCard role={role} round={round} />
            <button type="button" className="btn btn-primary btn-block" onClick={close}>
              Hide my card
            </button>
          </>
        ) : (
          <>
            <p>Only the {ROLE_LABEL[role]} should look. Partner, please look away.</p>
            <button type="button" className="btn btn-primary btn-block" onClick={() => setRevealed(true)} data-testid="peek-reveal">
              I am the {ROLE_LABEL[role]}: show my card
            </button>
          </>
        )}
      </Dialog>
    </>
  );
}

function HintPanel({ level, turnId, muted }: { level: number; turnId: string; muted: boolean }) {
  const t = turnDef(turnId);
  const { play, caption } = useAudio(muted);
  if (level === 0) return null;
  return (
    <div className="hint-box small" data-testid="mission-hint" data-level={level}>
      <p>
        💡 Key words: <strong lang="en-GB">{t.keywords.join(' • ')}</strong>
      </p>
      {level >= 2 && (
        <p>
          Sentence frame: <strong lang="en-GB">{t.frame}</strong>
        </p>
      )}
      {level >= 3 && (
        <>
          <p>
            <button type="button" className="btn btn-emerald" onClick={() => void play({ key: `mission-${turnId.toLowerCase()}`, text: t.example, rate: 'normal' })} data-testid="hint-audio">
              🔊 Listen to an example
            </button>
          </p>
          <p className="muted"><strong>Example only:</strong> it uses other food and numbers. Use the facts on your own card. Listen, then say it from memory.</p>
          {caption && (caption.state === 'muted' || caption.state === 'unavailable') && <p>Transcript: “{caption.text}”</p>}
        </>
      )}
    </div>
  );
}

export function Board({ mission, round, muted, me }: { mission: M.MissionState; round: M.RoundState; muted: boolean; me?: M.Player }) {
  const a = useApp.getState();
  const rec = M.openTurn(mission)!;
  const t = turnDef(rec.turnId);
  const speaker = t.speaker;
  const listener: Role = speaker === 'customer' ? 'vendor' : 'customer';
  const [choice, setChoice] = useState<string | null>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const wrong = M.wrongCount(rec);
  const listening = rec.spokenAt !== null;
  const doneFns = new Set(round.turns.filter((x) => x.closed).map((x) => turnDef(x.turnId).fn));
  // Two phones: each device does only its own part; the other part shows a waiting panel.
  const mySpeak = !me || M.playerFor(round, speaker) === me;
  const myListen = !me || M.playerFor(round, listener) === me;

  useEffect(() => {
    setChoice(null);
    headRef.current?.focus();
  }, [rec.seq, listening]);

  return (
    <section className="practice-card" data-testid="board" data-turn={rec.turnId} data-step={listening ? 'listen' : 'speak'}>
      <header className="practice-head">
        <span className="eyebrow" data-testid="board-progress">
          Round {round.round} · {doneFns.size} of 10 steps done
        </span>
        <p className="roles-line small">
          Customer: {playerLabel(round.customer, me)} · Vendor: {playerLabel(M.other(round.customer), me)}
        </p>
      </header>
      <ol className="fn-dots" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <li key={i} data-on={doneFns.has(i + 1)} />
        ))}
      </ol>

      {me && ((!listening && !mySpeak) || (listening && !myListen)) ? (
        <>
          <h1 tabIndex={-1} ref={headRef} data-autofocus>
            <span aria-hidden="true">{listening ? '⏳ ' : '👂 '}</span>
            {listening ? 'Your partner is choosing what they heard' : `Listen: your partner is the ${ROLE_LABEL[speaker]}`}
          </h1>
          <p className="waiting-partner" data-testid="partner-turn" role="status">
            {listening ? 'Wait a moment. Your screen changes when they answer.' : `Their goal: ${t.goal} When they tap “I said it”, you choose what you heard.`}
          </p>
          <div className="peek-row">
            <PeekButton role={listening ? speaker : listener} round={round} />
          </div>
        </>
      ) : !listening ? (
        <>
          <h1 tabIndex={-1} ref={headRef} data-autofocus>
            <span aria-hidden="true">🗣️ </span>
            {ROLE_LABEL[speaker]}, your turn
          </h1>
          <p className="goal" data-testid="goal">
            {t.goal} <span className="muted small" lang="th">{t.goalTh}</span>
          </p>
          {wrong > 0 && (
            <p className="feedback feedback-clue small" role="status" data-testid="turn-feedback" data-wrong={wrong}>
              {wrong === 1 && (
                <>
                  <strong>Not quite.</strong> Good try. {ROLE_LABEL[listener]} did not get it yet. {ROLE_LABEL[speaker]}, please say it again.
                </>
              )}
              {wrong === 2 && (
                <>
                  <strong>Still not clear.</strong> {ROLE_LABEL[speaker]}: check your card, try a hint, then say it again slowly.
                </>
              )}
              {wrong >= 3 && (
                <>
                  <strong>Let’s look at it together.</strong> You can show the answer, then say it again together.
                </>
              )}
            </p>
          )}
          <HintPanel level={rec.hintLevel} turnId={rec.turnId} muted={muted} />
          <div className="answer-actions">
            {rec.hintLevel < M.MAX_HINT ? (
              <button type="button" className="btn btn-ghost" onClick={() => a.missionHint()} data-testid="mission-hint-btn">
                💡 Hint<span className="hint-count"> {rec.hintLevel + 1}/3</span>
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="btn btn-primary" onClick={() => a.missionSpoken()} data-testid="said-it">
              I said it
            </button>
          </div>
          {M.canReveal(rec) && (
            <button type="button" className="btn btn-ghost btn-block" onClick={() => a.missionReveal()} data-testid="reveal-answer">
              Show the answer and continue
            </button>
          )}
          <div className="peek-row">
            <PeekButton role={speaker} round={round} />
          </div>
        </>
      ) : (
        <form
          className="answer"
          onSubmit={(e) => {
            e.preventDefault();
            if (choice) a.missionConfirm(choice);
          }}
        >
          <h1 tabIndex={-1} ref={headRef} data-autofocus>
            <span aria-hidden="true">👂 </span>
            {t.listenerPrompt}
          </h1>
          <ChoiceGroup name={`listen-${round.round}-${rec.seq}`} legend={t.listenerPrompt} columns={1} choices={M.listenOptions(round, t, rec.seq).map((o) => ({ value: o.value, content: <span className="choice-word">{o.label}</span> }))} value={choice} onChange={setChoice} disabled={false} />
          <div className="answer-actions">
            <PeekButton role={listener} round={round} />
            <button type="submit" className="btn btn-primary" disabled={!choice} data-testid="confirm-heard">
              That’s what I heard
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function RoundSummary({ round }: { round: M.RoundState }) {
  const s = round.selection;
  return (
    <p data-testid="round-summary">
      {menuItem(s.mealId ?? '')?.name} + {menuItem(s.drinkId ?? '')?.name} = <strong>{round.result?.total} baht</strong>. Paid {s.payment} baht, change <strong>{round.result?.change} baht</strong>.
    </p>
  );
}

export function RoundDone({ round, mission, me }: { round: M.RoundState; mission: M.MissionState; me?: M.Player }) {
  const a = useApp.getState();
  return (
    <section className="practice-card" data-testid="round-done" data-round={round.round}>
      <header className="practice-head">
        <span className="eyebrow">Round {round.round} finished</span>
        <h1 tabIndex={-1} data-autofocus>
          {round.result?.ok ? '✓ A good lunch order!' : 'The order is not right yet'}
        </h1>
      </header>
      <RoundSummary round={round} />
      <ul className="summary-list small" data-testid="roles-done">
        {(['p1', 'p2'] as const).map((p) => (
          <li key={p}>
            {playerLabel(p, me)}: Customer {mission.rolesDone[p].customer ? '✓' : '—'} · Vendor {mission.rolesDone[p].vendor ? '✓' : '—'}
          </li>
        ))}
      </ul>
      <p className="small">Both of you need to play both roles to finish the mission.</p>
      <button type="button" className="btn btn-primary btn-block" onClick={() => a.swapRoles()} data-testid="swap-roles">
        Swap roles and play again
      </button>
    </section>
  );
}

export function MissionComplete({ mission, onDone, me }: { mission: M.MissionState; onDone(): void; me?: M.Player }) {
  return (
    <section className="practice-card" data-testid="mission-complete">
      <header className="practice-head">
        <span className="eyebrow">Lunch Mission</span>
        <h1 tabIndex={-1} data-autofocus>
          Mission complete! ⭐
        </h1>
      </header>
      <p>Both of you played the Customer and the Vendor.</p>
      {mission.rounds.map((r) => (
        <div key={r.round} className="small">
          <strong>Round {r.round}</strong> (Customer: {playerLabel(r.customer, me)}): <RoundSummary round={r} />
        </div>
      ))}
      <p className="muted small">This shows you completed the conversation together. It is not a speaking score.</p>
      <button type="button" className="btn btn-primary btn-block" onClick={onDone} data-testid="interact-done">
        Next: Transfer challenge <span aria-hidden="true">→</span>
      </button>
      {/* A deliberate replay starts a NEW mission attempt; this one is kept in the history. */}
      <button type="button" className="btn btn-ghost btn-block" onClick={() => useApp.getState().replayMission()} data-testid="mission-replay">
        Play the Lunch Mission again
      </button>
    </section>
  );
}
