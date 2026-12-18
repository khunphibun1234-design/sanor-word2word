import { BRAND } from '../data/brand';
import { SplashArt, SPLASH_URL } from '../components/Brand';

/**
 * Opening screen: the owner's splash art fills the screen. The art has its own
 * logo and a painted "Tap to Start" pill; a real button sits exactly on that
 * pill (positions are shares of the 1846×852 artwork), so the label can change
 * to "Continue, <name>" and keyboard and screen-reader users get a real control.
 */
export function Splash({ returningName, hasLearner, onStart, onContinue }: { returningName?: string | undefined; hasLearner: boolean; onStart(): void; onContinue(): void }) {
  return (
    <main className="splash-art" id="main" style={{ ['--splash-url' as string]: `url(${SPLASH_URL})` }}>
      <div className="splash-stage">
        <SplashArt />
        <h1 className="sr-only" tabIndex={-1} data-autofocus>
          {BRAND.name}: {BRAND.subtitle}
        </h1>
        <div className="sr-only">
          <p>{BRAND.tagline}</p>
          <p>{BRAND.promiseEn}</p>
          <p lang="th">{BRAND.promiseTh}</p>
        </div>
        {hasLearner ? (
          <button type="button" className="splash-start" onClick={onContinue}>
            <span className="splash-start-label">Continue{returningName ? `, ${returningName}` : ''}</span>
            <span className="splash-start-arrow" aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="splash-start" onClick={onStart}>
            <span className="splash-start-label">Start</span>
            <span className="splash-start-arrow" aria-hidden="true" />
          </button>
        )}
      </div>
    </main>
  );
}
