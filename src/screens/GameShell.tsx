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
import { PhasePlaceholder } from './PhasePlaceholder';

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
        ) : (
          <PhasePlaceholder meta={SCREEN_META[screen]} onBack={() => onGo('explore')} backLabel="Back to the canteen" dark />
        )}
        <Toast notice={notice} onDismiss={onDismissNotice} />
      </main>
      {isExplore && (
        <MissionSheet objective={stage.objective}>
          <EncounterProgress data={data} onNotice={() => onSelectStage('notice')} />
        </MissionSheet>
      )}
      {isNotice && (
        <MissionSheet objective={STAGE_META.notice.objective}>
          <NoticeProgress data={data} />
        </MissionSheet>
      )}
      <MenuPanel
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onHowToPlay={() => {
          setMenuOpen(false);
          setTutorialOpen(true);
        }}
        onReport={() => {
          setMenuOpen(false);
          onGo('report');
        }}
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
function NoticeProgress({ data }: { data: AppState }) {
  const n = exposedCount(data.vocabulary);
  const done = !!data.cycle.completed.notice;
  return (
    <div className="progress-row" data-testid="notice-progress" data-complete={done}>
      <span className={done ? 'pill pill-done' : 'pill'}>
        {done ? '✓ ' : ''}
        {n} / {WORD_IDS.length} words
      </span>
      <p className="muted small">{done ? 'Notice complete! Retrieve practice arrives in Phase 05.' : 'A card is done after you listen or read the example.'}</p>
    </div>
  );
}

