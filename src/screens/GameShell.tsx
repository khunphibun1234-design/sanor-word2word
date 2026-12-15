import { useState } from 'react';
import type { ScreenId } from '../app/screens';
import { SCREEN_META } from '../app/screens';
import type { Notice } from '../app/store';
import { AccessibilityPanel } from '../components/AccessibilityPanel';
import { Hud } from '../components/Hud';
import { MenuPanel } from '../components/MenuPanel';
import { MissionSheet } from '../components/MissionSheet';
import { StageRail } from '../components/StageRail';
import { Toast } from '../components/Toast';
import { Tutorial } from '../components/Tutorial';
import type { AppState, Settings } from '../data/schemas';
import type { SceneObjectId } from '../game3d/assets/manifest';
import { sceneEvents, type SelectionSource } from '../game3d/interactions/sceneEvents';
import { SceneArea } from '../game3d/SceneArea';
import { STAGE_META, type StageId } from '../learning/cycle/wordLinkLife';
import { useApp } from '../app/store';
import { exploredCount, REQUIRED_CLUES } from '../learning/encounter/encounter';
import { exposedCount } from '../learning/vocabulary/exposure';
import { WORD_IDS, wordForObject } from '../missions/map01-canteen/content';
import { ClueDialog } from './encounter/ClueDialog';
import { NoticeScreen } from './notice/NoticeScreen';
import { RetrievalScreen } from './practice/RetrievalScreen';
import { SentenceBuilder } from './practice/SentenceBuilder';
import * as B from '../learning/build/builder';
import * as M from '../learning/mission/mission';
import { PersonaliseScreen } from './interact/PersonaliseScreen';
import { InteractScreen } from './interact/InteractScreen';
import { PhasePlaceholder } from './PhasePlaceholder';
import { TransferScreen } from './transfer/TransferScreen';
import { SummaryScreen } from './summary/SummaryScreen';
import { SpeakingScreen } from './speaking/SpeakingScreen';
import { ReviewScreen } from './review/ReviewScreen';
import { dueWords } from '../learning/review/scheduler';

interface Props {
  screen: ScreenId;
  data: AppState;
  onSelectStage(s: StageId): void;
  onGo(s: ScreenId): void;
  onSettings(p: Partial<Settings>): void;
  onErase(): void;
  notice: Notice | null;
  onDismissNotice(): void;
}

/** In-game layout: HUD, stage rail, stage area, mission panel. */
export function GameShell({ screen, data, onSelectStage, onGo, onSettings, onErase, notice, onDismissNotice }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(!data.settings.tutorialSeen);
  const [selected, setSelected] = useState<SceneObjectId | null>(null);
  const [clueOpen, setClueOpen] = useState(false);
  const viewClue = useApp((s) => s.viewClue);
  const predictClue = useApp((s) => s.predictClue);
  const stage = STAGE_META[data.cycle.current];
  const isExplore = screen === 'explore';
  const isNotice = screen === 'wordCard';
  const isRetrieve = screen === 'retrieval';
  const isBuild = screen === 'sentenceBuilder';
  const isPersonalise = screen === 'missionCard';
  const isInteract = screen === 'pairRoom' || screen === 'roleCard' || screen === 'interaction' || screen === 'roleSwap';
  const isTransfer = screen === 'transferChallenge';
  const isSummary = screen === 'summary';
  const isReview = screen === 'review';
  const isSpeaking = screen === 'speaking';
  const due = dueWords(data.review.words, new Date()).length;
  // The queue comes first (what is due, and when); an unfinished session resumes there.
  const openReview = () => onGo('review');

  const select = (id: SceneObjectId, via: SelectionSource) => {
    setSelected(id);
    sceneEvents.emit({ type: 'scene_object_selected', objectId: id, via, at: new Date().toISOString() });
    // Every object opens its clue card; word objects become Encounter clues (evidence: scene_clue_viewed).
    const w = wordForObject(id);
    if (w) viewClue(w.id);
    setClueOpen(true);
  };
  const selectedWord = selected ? wordForObject(selected) : null;

  const closeTutorial = () => {
    setTutorialOpen(false);
    if (!data.settings.tutorialSeen) onSettings({ tutorialSeen: true });
  };


  return (
    <div className="game">
      <Hud
        audioMuted={data.settings.audioMuted}
        onToggleAudio={() => onSettings({ audioMuted: !data.settings.audioMuted })}
        onOpenAccessibility={() => setA11yOpen(true)}
        onOpenMenu={() => setMenuOpen(true)}
      />
      <StageRail cycle={data.cycle} rewards={data.rewards} onSelect={onSelectStage} />
      <main className="stage" id="main" data-testid="stage-area">
        {isExplore ? (
          <SceneArea selectedId={selected} onSelect={select} />
        ) : isNotice ? (
          <NoticeScreen />
        ) : isRetrieve ? (
          <RetrievalScreen onBuild={() => onSelectStage('build')} />
        ) : isBuild ? (
          <SentenceBuilder onNext={() => onSelectStage('personalise')} />
        ) : isPersonalise ? (
          <PersonaliseScreen onInteract={() => onSelectStage('interact')} />
        ) : isInteract ? (
          <InteractScreen onDone={() => onSelectStage('transfer')} />
        ) : isTransfer ? (
          <TransferScreen onSummary={() => onGo('summary')} onReview={openReview} onLater={() => onGo('explore')} />
        ) : isSummary ? (
          <SummaryScreen onReview={openReview} onBack={() => onGo('explore')} onSpeaking={() => onGo('speaking')} onReport={() => onGo('report')} />
        ) : isReview ? (
          <ReviewScreen onBack={() => onGo('explore')} />
        ) : isSpeaking ? (
          <SpeakingScreen onReport={() => onGo('report')} onBack={() => onGo(data.cycle.mapCompleted ? 'summary' : 'explore')} />
        ) : (
          <PhasePlaceholder meta={SCREEN_META[screen]} onBack={() => onGo('explore')} backLabel="Back to the canteen" dark />
        )}
        <Toast notice={notice} onDismiss={onDismissNotice} />
      </main>
      {isExplore && (
        <MissionSheet objective={stage.objective}>
          {due > 0 ? (
            <div className="progress-row" data-testid="review-banner" data-due={due}>
              <span className="pill">📅 {due} to review</span>
              <button type="button" className="btn btn-primary" onClick={() => onGo('review')} data-testid="open-review">
                Review today <span aria-hidden="true">→</span>
              </button>
            </div>
          ) : data.cycle.mapCompleted ? (
            <div className="progress-row" data-testid="map-done-row">
              <span className="pill pill-done">✓ Map 01 complete</span>
              <button type="button" className="btn btn-primary" onClick={() => onGo('summary')} data-testid="open-summary">
                My summary
              </button>
            </div>
          ) : (
            <EncounterProgress data={data} onNotice={() => onSelectStage('notice')} />
          )}
        </MissionSheet>
      )}
      {isNotice && (
        <MissionSheet objective={STAGE_META.notice.objective}>
          <NoticeProgress data={data} onRetrieve={() => onSelectStage('retrieve')} />
        </MissionSheet>
      )}
      {isRetrieve && (
        <MissionSheet objective={STAGE_META.retrieve.objective} compact>
          <RetrieveProgress data={data} />
        </MissionSheet>
      )}
      {isBuild && (
        <MissionSheet objective={STAGE_META.build.objective} compact>
          <BuildProgress data={data} />
        </MissionSheet>
      )}
      {isPersonalise && (
        <MissionSheet objective={STAGE_META.personalise.objective} compact>
          <div className="progress-row" data-testid="personalise-progress" data-complete={!!data.cycle.completed.personalise}>
            <span className={data.cycle.completed.personalise ? 'pill pill-done' : 'pill'}>{data.cycle.completed.personalise ? '✓ Card ready' : data.personalise.cardGeneratedAt ? 'Card made' : 'No card yet'}</span>
          </div>
        </MissionSheet>
      )}
      {isInteract && (
        <MissionSheet objective={STAGE_META.interact.objective} compact>
          <InteractProgress data={data} />
        </MissionSheet>
      )}
      {isTransfer && (
        <MissionSheet objective={STAGE_META.transfer.objective} compact>
          <div className="progress-row" data-testid="transfer-progress" data-complete={!!data.cycle.completed.transfer}>
            <span className={data.cycle.completed.transfer ? 'pill pill-done' : 'pill'}>
              {data.cycle.completed.transfer ? '✓ Map complete' : data.transfer.evidence ? 'Talk saved · reflect' : data.transfer.plannedAt ? 'Plan saved' : 'Planning'}
            </span>
          </div>
        </MissionSheet>
      )}
      <MenuPanel
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onHowToPlay={() => {
          setMenuOpen(false);
          setTutorialOpen(true);
        }}
        onReview={() => {
          setMenuOpen(false);
          onGo('review');
        }}
        onReport={() => {
          setMenuOpen(false);
          onGo('report');
        }}
        onSpeaking={
          data.cycle.completed.interact
            ? () => {
                setMenuOpen(false);
                onGo('speaking');
              }
            : null
        }
        onTeacher={() => {
          setMenuOpen(false);
          onGo('teacher');
        }}
        onErase={() => {
          setMenuOpen(false);
          onErase();
        }}
      />
      <AccessibilityPanel open={a11yOpen} settings={data.settings} onChange={onSettings} onClose={() => setA11yOpen(false)} />
      {isExplore && <Tutorial open={tutorialOpen} onClose={closeTutorial} />}
      {isExplore && (
        <ClueDialog
          objectId={clueOpen ? selected : null}
          clue={selectedWord ? data.encounter.clues[selectedWord.id] : undefined}
          onPredict={(p) => selectedWord && predictClue(selectedWord.id, p)}
          onClose={() => setClueOpen(false)}
        />
      )}
    </div>
  );
}

/** Encounter progress in the mission panel: clue dots, then the way to Notice. Fits one row on small phones. */
function EncounterProgress({ data, onNotice }: { data: AppState; onNotice(): void }) {
  const n = exploredCount(data.encounter);
  if (data.cycle.completed.encounter) {
    return (
      <div className="progress-row" data-testid="encounter-progress" data-complete="true">
        <span className="pill pill-done">✓ {Math.min(n, 99)} clues</span>
        <button type="button" className="btn btn-primary" onClick={onNotice} data-testid="go-notice">
          Word cards <span aria-hidden="true">→</span>
        </button>
      </div>
    );
  }
  return (
    <div className="progress-row" data-testid="encounter-progress" data-complete="false">
      <span className="clue-dots" role="img" aria-label={`${n} of ${REQUIRED_CLUES} clues found`} data-testid="clue-count" data-count={n}>
        {Array.from({ length: REQUIRED_CLUES }, (_, i) => (
          <span key={i} className="clue-dot" data-on={i < n} aria-hidden="true">
            {i < n ? '✓' : i + 1}
          </span>
        ))}
        <span className="clue-dots-label" aria-hidden="true">
          clues
        </span>
      </span>
      <p className="muted small">
        Tap a marker, then guess the meaning.
      </p>
    </div>
  );
}

/** Notice progress: words done out of ten; after all ten, what comes next (honestly labelled). */
function NoticeProgress({ data, onRetrieve }: { data: AppState; onRetrieve(): void }) {
  const n = exposedCount(data.vocabulary);
  const done = !!data.cycle.completed.notice;
  return (
    <div className="progress-row" data-testid="notice-progress" data-complete={done}>
      <span className={done ? 'pill pill-done' : 'pill'}>
        {done ? '✓ ' : ''}
        {n} / {WORD_IDS.length} words
      </span>
      {done ? (
        <button type="button" className="btn btn-primary" onClick={onRetrieve} data-testid="go-retrieve">
          Remember them <span aria-hidden="true">→</span>
        </button>
      ) : (
        <p className="muted small">A card is done after you listen or read the example.</p>
      )}
    </div>
  );
}

/** Retrieve progress: items closed out of the set. */
function RetrieveProgress({ data }: { data: AppState }) {
  const st = data.retrieve;
  const done = !!data.cycle.completed.retrieve;
  const closed = st ? Object.values(st.records).filter((r) => r.closed).length : 0;
  return (
    <div className="progress-row" data-testid="retrieve-progress" data-complete={done}>
      <span className={done ? 'pill pill-done' : 'pill'}>
        {done ? '✓ ' : ''}
        {Math.min(closed, st?.items.length ?? 15)} / {st?.items.length ?? 15} items
      </span>
      <p className="muted small">{done ? 'Retrieve complete. Build sentences next.' : 'Answer first. Feedback comes after you check.'}</p>
    </div>
  );
}

/** Build progress: sentences built before seeing the model, out of the three needed. */
function BuildProgress({ data }: { data: AppState }) {
  const done = !!data.cycle.completed.build;
  const n = data.build ? B.correctlyBuiltCount(data.build) : 0;
  return (
    <div className="progress-row" data-testid="build-progress" data-complete={done}>
      <span className={done ? 'pill pill-done' : 'pill'}>
        {done ? '✓ ' : ''}
        {n} built · {B.MIN_BUILT} needed
      </span>
      <p className="muted small">{done ? 'Build complete. Make your mission card next.' : 'Use the 6 patterns. Hints are there if you need them.'}</p>
    </div>
  );
}


/** Interact progress: roles completed by each player (both are needed). */
function InteractProgress({ data }: { data: AppState }) {
  const m = data.pair.mission;
  const done = !!data.cycle.completed.interact;
  const roles = m ? (['p1', 'p2'] as const).reduce((n, p) => n + Number(m.rolesDone[p].customer) + Number(m.rolesDone[p].vendor), 0) : 0;
  return (
    <div className="progress-row" data-testid="interact-progress" data-complete={done}>
      <span className={done ? 'pill pill-done' : 'pill'}>
        {done ? '✓ ' : ''}
        {m ? `Round ${M.currentRound(m).round} · ${roles}/4 roles` : 'Not paired yet'}
      </span>
    </div>
  );
}
