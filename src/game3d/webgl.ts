/** WebGL capability check. Without WebGL the learner gets the accessible list view, never a blank screen. */
export function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return false;
    // Release the probe context immediately.
    (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Test hook: `?assetFail=<objectId>` makes that object's asset throw so the
 * fallback-geometry path can be exercised in E2E tests. It only affects how
 * one object is drawn; it cannot change learning state.
 */
export function forcedAssetFailure(): string | null {
  try {
    return new URLSearchParams(window.location.search).get('assetFail');
  } catch {
    return null;
  }
}
