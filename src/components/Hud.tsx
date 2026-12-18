import { BRAND, MAP01 } from '../data/brand';
import { AccessIcon, MenuIcon, SoundOffIcon, SoundOnIcon } from './icons';
import { LogoDesktop, Shield } from './Brand';

interface HudProps {
  audioMuted: boolean;
  onToggleAudio(): void;
  onOpenAccessibility(): void;
  onOpenMenu(): void;
}

/** Main HUD (spec §6.2): brand, map title and the three always-available controls. XP and stars sit in the StageRail row. */
export function Hud({ audioMuted, onToggleAudio, onOpenAccessibility, onOpenMenu }: HudProps) {
  return (
    <header className="hud">
      <div className="hud-brand">
        <Shield className="mark" height={38} />
        <LogoDesktop className="hud-logo" decorative />
        <div className="hud-titles">
          <span className="brand">{BRAND.name}</span>
          <span className="map">
            <span className="map-label">{MAP01.label} · </span>
            {MAP01.title}
          </span>
        </div>
      </div>
      <div className="hud-actions">
        <button
          type="button"
          className="icon-btn"
          aria-pressed={audioMuted}
          aria-label={audioMuted ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off'}
          onClick={onToggleAudio}
        >
          {audioMuted ? <SoundOffIcon /> : <SoundOnIcon />}
        </button>
        <button type="button" className="icon-btn" aria-label="Accessibility settings" aria-haspopup="dialog" onClick={onOpenAccessibility}>
          <AccessIcon />
        </button>
        <button type="button" className="icon-btn" aria-label="Pause and menu" aria-haspopup="dialog" onClick={onOpenMenu}>
          <MenuIcon />
        </button>
      </div>
    </header>
  );
}
