/**
 * The owner's brand artwork (design/brand/, resized by `npm run icons`).
 * Each logo carries the game's name as its alt text unless it sits next to
 * the same name in text, where it is decorative.
 */
import { BRAND } from '../data/brand';
import shieldUrl from '../assets/brand/shield.webp';
import logoMainUrl from '../assets/brand/logo-main.webp';
import logoVerticalUrl from '../assets/brand/logo-vertical.webp';
import logoDesktopUrl from '../assets/brand/logo-desktop.webp';
import splash960 from '../assets/brand/splash-960.webp';
import splash1600 from '../assets/brand/splash-1600.webp';

type Props = { className?: string; decorative?: boolean };
const alt = (decorative?: boolean) => (decorative ? '' : BRAND.name);

/** App-icon shield (320×384). */
export const Shield = ({ className = 'brand-shield', decorative = true, height = 36 }: Props & { height?: number }) => (
  <img className={className} src={shieldUrl} width={Math.round((height * 320) / 384)} height={height} alt={alt(decorative)} decoding="async" draggable={false} />
);

/** Main logo: shield beside a stacked name (1200×419). */
export const LogoMain = ({ className = 'brand-logo-main', decorative }: Props) => (
  <img className={className} src={logoMainUrl} width={1200} height={419} alt={alt(decorative)} decoding="async" draggable={false} />
);

/** Vertical logo: shield above the name (588×720). */
export const LogoVertical = ({ className = 'brand-logo-vertical', decorative }: Props) => (
  <img className={className} src={logoVerticalUrl} width={588} height={720} alt={alt(decorative)} decoding="async" draggable={false} />
);

/** Desktop logo: one horizontal line (1000×217). */
export const LogoDesktop = ({ className = 'brand-logo-desktop', decorative }: Props) => (
  <img className={className} src={logoDesktopUrl} width={1000} height={217} alt={alt(decorative)} decoding="async" draggable={false} />
);

/** Splash art (1846×852 master). Decorative: the splash heading names the game. */
export const SplashArt = ({ className = 'splash-img' }: { className?: string }) => (
  <img className={className} src={splash1600} srcSet={`${splash960} 960w, ${splash1600} 1600w`} sizes="100vw" width={1600} height={738} alt="" draggable={false} fetchPriority="high" />
);

export const SPLASH_URL = splash960;
