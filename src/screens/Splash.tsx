import { BRAND } from '../data/brand';
import { BrandMark } from '../components/icons';

export function Splash({ returningName, hasLearner, onStart, onContinue }: { returningName?: string | undefined; hasLearner: boolean; onStart(): void; onContinue(): void }) {
  return (
    <main className="page" id="main">
      <div className="page-inner splash">
        <div className="logo">
          <BrandMark size={72} />
          <h1 className="logo-word" tabIndex={-1} data-autofocus>
            <span className="sanor">SANOR</span>
            WORD<span className="two">2</span>WORLD
            <span className="sr-only">: {BRAND.subtitle}</span>
          </h1>
          <p className="logo-sub" aria-hidden="true">
            {BRAND.subtitle}
          </p>
          <p className="tagline">{BRAND.tagline}</p>
        </div>
        <div className="promise">
          <p>{BRAND.promiseEn}</p>
          <p lang="th">{BRAND.promiseTh}</p>
        </div>
        <div className="splash-actions">
          {hasLearner ? (
            <>
              <button type="button" className="btn btn-primary" onClick={onContinue}>
                Continue{returningName ? `, ${returningName}` : ''}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={onStart}>
              Start
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
