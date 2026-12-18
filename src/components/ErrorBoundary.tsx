import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Shield } from './Brand';

interface Props {
  /** Rendered instead of children after an error. */
  fallback: (reset: () => void) => ReactNode;
  children: ReactNode;
  onError?: (error: Error, info: ErrorInfo) => void;
}

/**
 * Catches render errors so a failure (for example a 3D asset that will not
 * load) never leaves a blank screen. Saved progress is untouched because
 * persistence happens in the store, not in components.
 */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  reset = () => this.setState({ failed: false });

  override render() {
    return this.state.failed ? this.props.fallback(this.reset) : this.props.children;
  }
}

export function AppCrash({ onReload }: { onReload(): void }) {
  return (
    <div className="page">
      <div className="page-inner">
        <section className="ticket card status-panel" role="alert">
          <span className="tag warn">Something went wrong</span>
          <h1>Sorry, the game stopped.</h1>
          <p>Your saved progress is safe on this device. Reload to continue.</p>
          <p lang="th">ความคืบหน้าของคุณยังอยู่ในเครื่อง กดโหลดใหม่เพื่อเล่นต่อ</p>
          <button type="button" className="btn btn-primary" onClick={onReload}>
            Reload the game
          </button>
        </section>
      </div>
    </div>
  );
}

/** Scoped fallback for a part of the screen, e.g. the 3D scene slot. */
export function AssetFallback({ what, onRetry }: { what: string; onRetry(): void }) {
  return (
    <div className="center-fill" role="alert" data-testid="asset-fallback">
      <p>
        <strong>{what} could not load.</strong>
      </p>
      <p>You can keep learning. Try again, or use the list view.</p>
      <button type="button" className="btn btn-on-dark" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="center-fill" role="status" aria-live="polite" data-testid="loading">
      <Shield className="loading-shield" height={72} />
      <div className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}
