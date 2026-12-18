import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/app/App';
import { useApp } from '../../src/app/store';
import { ErrorBoundary, AssetFallback } from '../../src/components/ErrorBoundary';
import { StageRail } from '../../src/components/StageRail';
import { initialCycle } from '../../src/learning/cycle/wordLinkLife';
import { createInitialState, STATE_KEY } from '../../src/storage/persist';

function resetStore() {
  useApp.setState({ boot: 'loading', resetReason: null, data: createInitialState(), screen: 'splash', notice: null });
}

/** The app moves focus to each new screen's heading; wait for it like a user would. */
const settled = () => waitFor(() => expect(document.activeElement?.hasAttribute('data-autofocus')).toBe(true));

async function startAsNewLearner() {
  const user = userEvent.setup();
  render(<App />);
  await user.click(await screen.findByRole('button', { name: 'Start' }));
  await settled();
  await user.type(screen.getByLabelText(/Nickname/), 'Ploy');
  await user.click(screen.getByRole('button', { name: 'Create my learner card' }));
  await user.click(await screen.findByRole('button', { name: 'Enter the canteen' }));
  await settled();
  return user;
}

describe('application shell', () => {
  beforeEach(() => resetStore());

  it('HUD shows XP and stars from typed state, not fixed text', () => {
    const { rerender } = render(<StageRail cycle={initialCycle()} rewards={{ xp: 0, stars: 0, badges: [] }} onSelect={() => {}} />);
    expect(screen.getByTestId('xp')).toHaveTextContent('XP 0');
    rerender(<StageRail cycle={initialCycle()} rewards={{ xp: 140, stars: 2, badges: [] }} onSelect={() => {}} />);
    expect(screen.getByTestId('xp')).toHaveTextContent('XP 140');
    expect(screen.getByTestId('stars')).toHaveTextContent('2 of 3 stars');
  });

  it('walks splash → welcome → briefing → canteen and shows locked stages with text, not colour only', async () => {
    await startAsNewLearner();
    const rail = screen.getByRole('navigation', { name: /WORD–LINK–LIFE stages/ });
    const stops = within(rail).getAllByRole('button');
    expect(stops).toHaveLength(7);
    expect(stops[0]).toHaveAccessibleName('Stage 1, Encounter, open now');
    expect(stops[6]).toHaveAccessibleName('Stage 7, Transfer, locked');
    expect(screen.getByTestId('objective')).toHaveTextContent('Explore the canteen and find three clues.');
  });

  it('refuses to open a locked stage and explains why', async () => {
    const user = await startAsNewLearner();
    await user.click(screen.getByRole('button', { name: /Stage 4, Build, locked/ }));
    expect(useApp.getState().screen).toBe('explore');
    expect(screen.getByTestId('toast')).toHaveTextContent('Build is locked');
  });

  it('persists the learner so progress survives a reload', async () => {
    await startAsNewLearner();
    const saved = JSON.parse(localStorage.getItem(STATE_KEY) ?? '{}');
    expect(saved.learner.displayName).toBe('Ploy');
    expect(saved.learner.learnerId).toMatch(/^[0-9a-f-]{36}$/);
    expect(saved.briefingAcknowledged).toBe(true);
  });

  it('renders a nickname containing HTML as plain text', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    await settled();
    await user.type(screen.getByLabelText(/Nickname/), '<img src=x onerror=alert(1)>');
    await user.click(screen.getByRole('button', { name: 'Create my learner card' }));
    act(() => useApp.getState().go('splash'));
    expect(screen.getByRole('button', { name: /Continue, <img src=x/ })).toBeInTheDocument();
    // Only the app's own brand art is an image; nothing was injected from the nickname.
    expect(document.querySelector('img[src="x"], img[onerror]')).toBeNull();
    for (const img of document.querySelectorAll('img')) expect(img.getAttribute('src')).toMatch(/assets\/brand\//);
  });

  it('error boundary shows a fallback instead of a blank screen and can retry', async () => {
    let fail = true;
    function Scene() {
      if (fail) throw new Error('asset failed');
      return <p>scene ok</p>;
    }
    const errorSpy = console.error;
    console.error = () => {};
    const user = userEvent.setup();
    render(
      <ErrorBoundary fallback={(reset) => <AssetFallback what="The canteen scene" onRetry={reset} />}>
        <Scene />
      </ErrorBoundary>,
    );
    console.error = errorSpy;
    expect(screen.getByTestId('asset-fallback')).toHaveTextContent('The canteen scene could not load.');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('scene ok')).toBeInTheDocument();
  });

  it('focuses the new screen heading after navigation (keyboard and screen-reader users)', async () => {
    await startAsNewLearner();
    expect(document.activeElement).toHaveTextContent('School Canteen');
  });

  it('applies accessibility settings to the document root', async () => {
    const user = await startAsNewLearner();
    await user.click(screen.getByRole('button', { name: 'Accessibility settings' }));
    await user.click(screen.getByLabelText('Reduce motion'));
    await user.click(screen.getByRole('switch', { name: 'High contrast' }));
    expect(document.documentElement.dataset.motion).toBe('reduce');
    expect(document.documentElement.dataset.contrast).toBe('high');
  });
});
