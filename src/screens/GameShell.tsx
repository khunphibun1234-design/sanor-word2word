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
import { sceneObject, type SceneObjectId } from '../game3d/assets/manifest';
import { sceneEvents, type SelectionSource } from '../game3d/interactions/sceneEvents';
import { SceneArea } from '../game3d/SceneArea';
import { STAGE_META, type StageId } from '../learning/cycle/wordLinkLife';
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
  const stage = STAGE_META[data.cycle.current];
  const isExplore = screen === 'explore';

  const select = (id: SceneObjectId, via: SelectionSource) => {
    setSelected(id);
    // Typed placeholder event; Phase 04 turns selections into Encounter clue evidence.
    sceneEvents.emit({ type: 'scene_object_selected', objectId: id, via, at: new Date().toISOString() });
  };

  const closeTutorial = () => {
    setTutorialOpen(false);
    if (!data.settings.tutorialSeen) onSettings({ tutorialSeen: true });
  };

  const obj = selected ? sceneObject(selected) : null;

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
        ) : (
          <PhasePlaceholder meta={SCREEN_META[screen]} onBack={() => onGo('explore')} backLabel="Back to the canteen" dark />
        )}
        <Toast notice={notice} onDismiss={onDismissNotice} />
      </main>
      {isExplore && (
        <MissionSheet objective={stage.objective}>
          {obj ? (
            <div className="found" data-testid="selected-object" aria-live="polite">
              <span className="found-icon" aria-hidden="true">
                {obj.icon}
              </span>
              <div>
                <p className="found-title">
                  <span className="sr-only">Selected: </span>
                  {obj.label}
                </p>
                <p className="muted">{obj.description}</p>
                <p className="phase-note">Clue activities for this object are added in Phase 04.</p>
              </div>
            </div>
          ) : (
            <p className="muted" data-testid="scene-hint">
              Tap a round marker in the canteen, or open the <strong>Object list</strong>.
            </p>
          )}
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
    </div>
  );
}
