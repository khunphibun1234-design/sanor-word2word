import { Suspense, useState, type ReactNode } from 'react';
import type { ScreenId } from '../app/screens';
import { SCREEN_META } from '../app/screens';
import { AccessibilityPanel } from '../components/AccessibilityPanel';
import { AssetFallback, ErrorBoundary, Loading } from '../components/ErrorBoundary';
import { Hud } from '../components/Hud';
import { MenuPanel } from '../components/MenuPanel';
import { MissionSheet } from '../components/MissionSheet';
import { StageRail } from '../components/StageRail';
import { Toast } from '../components/Toast';
import type { Notice } from '../app/store';
import type { AppState, Settings } from '../data/schemas';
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
  /** Slot for the 3D scene (Phase 03). */
  scene?: ReactNode;
}

/** In-game layout: HUD, stage rail, stage area, mission panel. */
export function GameShell({ screen, data, onSelectStage, onGo, onSettings, onErase, notice, onDismissNotice, scene }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const stage = STAGE_META[data.cycle.current];
  const isExplore = screen === 'explore';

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
          <ErrorBoundary fallback={(reset) => <AssetFallback what="The canteen scene" onRetry={reset} />}>
            <Suspense fallback={<Loading label="Loading the canteen…" />}>
              {scene ?? (
                <div className="scene-placeholder" data-testid="scene-placeholder">
                  <div style={{ display: 'grid', gap: 'var(--s2)', justifyItems: 'center' }}>
                    <h1 className="sr-only" tabIndex={-1} data-autofocus>
                      School Canteen
                    </h1>
                    <p>
                      <strong>3D School Canteen</strong>
                    </p>
                    <p>The 3D scene is built in Phase 03. This area is reserved for it.</p>
                  </div>
                </div>
              )}
            </Suspense>
          </ErrorBoundary>
        ) : (
          <PhasePlaceholder meta={SCREEN_META[screen]} onBack={() => onGo('explore')} backLabel="Back to the canteen" dark />
        )}
        <Toast notice={notice} onDismiss={onDismissNotice} />
      </main>
      {isExplore && (
        <MissionSheet objective={stage.objective}>
          <p className="muted">
            Stage {stage.number}: {stage.label}. Clues in the canteen arrive in Phase 03.
          </p>
        </MissionSheet>
      )}
      <MenuPanel
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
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
    </div>
  );
}
