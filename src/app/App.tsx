import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import { AppCrash, ErrorBoundary, Loading } from '../components/ErrorBoundary';
import { RotateNotice } from '../components/RotateNotice';
import { Toast } from '../components/Toast';
import { BRAND } from '../data/brand';
import type { Settings } from '../data/schemas';
import { Briefing } from '../screens/Briefing';
import { GameShell } from '../screens/GameShell';
import { ReportScreen } from '../screens/report/ReportScreen';
import { ResetOffered } from '../screens/ResetOffered';
import { Splash } from '../screens/Splash';
import { Welcome } from '../screens/Welcome';
import { useAllowPortrait, usePortraitTouch } from './orientation';
import { SCREEN_META } from './screens';
import { useApp } from './store';

/** Teachers only: loaded on demand so learners never download it. */
const TeacherDashboard = lazy(() => import('../screens/teacher/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard })));

/** Reflect accessibility settings on <html> so CSS tokens can react. */
function useRootSettings(s: Settings) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (s.reducedMotion === 'on') root.dataset.motion = 'reduce';
    else if (s.reducedMotion === 'off') root.dataset.motion = 'full';
    else delete root.dataset.motion;
    if (s.highContrast) root.dataset.contrast = 'high';
    else delete root.dataset.contrast;
    if (s.textSize === 'large') root.dataset.text = 'large';
    else delete root.dataset.text;
  }, [s.reducedMotion, s.highContrast, s.textSize]);
}

export function App() {
  const app = useApp();
  const { boot, screen, data } = app;

  useEffect(() => {
    // A hash must never stay in the address bar as if it were a route.
    const clearHash = () => {
      if (window.location.hash) history.replaceState(null, '', window.location.pathname + window.location.search);
    };
    useApp.getState().start(window.location.hash);
    clearHash();
    const onHash = () => {
      useApp.getState().handleHash(window.location.hash);
      clearHash();
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useRootSettings(data.settings);

  // Landscape-only play for learners (owner decision); the Teacher Dashboard works either way.
  const portraitTouch = usePortraitTouch();
  const allowPortrait = useAllowPortrait();
  const askToRotate = portraitTouch && !allowPortrait && screen !== 'teacher';

  // Title + move focus to the new screen's heading so keyboard and screen-reader users land in the right place.
  useEffect(() => {
    document.title = `${SCREEN_META[screen].title} · ${BRAND.name}`;
    const t = window.requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>('[data-autofocus]');
      target?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(t);
  }, [screen, boot]);

  let body;
  let inGame = false;
  if (boot === 'loading') body = <Loading label="Loading SANOR WORD2WORLD…" />;
  else if (boot === 'resetOffered') body = <ResetOffered reason={app.resetReason ?? 'invalid'} onAccept={app.acceptReset} />;
  else {
    const toGame = () => app.go(data.learner ? (data.briefingAcknowledged ? 'explore' : 'briefing') : 'splash');
    switch (screen) {
      case 'splash':
        body = (
          <Splash
            hasLearner={data.learner !== null}
            returningName={data.learner?.displayName}
            onStart={() => app.go('welcome')}
            onContinue={toGame}
          />
        );
        break;
      case 'welcome':
        body = <Welcome onCreate={app.createLearner} onBack={() => app.go('splash')} />;
        break;
      case 'briefing':
        body = <Briefing onEnter={app.acknowledgeBriefing} />;
        break;
      case 'teacher':
        body = (
          <Suspense fallback={<Loading label="Loading the Teacher Dashboard…" />}>
            <TeacherDashboard onBack={toGame} backLabel={data.learner ? 'Back to the game' : 'Back to start'} />
          </Suspense>
        );
        break;
      case 'report':
        body = <ReportScreen onBack={toGame} onSpeaking={data.cycle.completed.interact ? () => app.go('speaking') : null} />;
        break;
      default:
        inGame = true;
        body = (
          <GameShell
            screen={screen}
            data={data}
            onSelectStage={app.openStage}
            onGo={app.go}
            onSettings={app.updateSettings}
            onErase={app.eraseAllData}
            notice={app.notice}
            onDismissNotice={app.dismissNotice}
          />
        );
    }
  }

  return (
    <ErrorBoundary fallback={() => <AppCrash onReload={() => window.location.reload()} />}>
      {askToRotate && <RotateNotice />}
      <a
        hidden={askToRotate}
        className="skip-link"
        href="#main"
        onClick={(e) => {
          // Move focus without writing a hash into the address bar.
          e.preventDefault();
          const main = document.getElementById('main');
          if (main) {
            if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
            main.focus();
          }
        }}
      >
        Skip to main content
      </a>
      <div className="frame" data-screen={screen} data-boot={boot} inert={askToRotate} aria-hidden={askToRotate || undefined}>
        {body}
        {!inGame && <Toast notice={app.notice} onDismiss={app.dismissNotice} />}
      </div>
    </ErrorBoundary>
  );
}
