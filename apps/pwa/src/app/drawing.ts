/** Whether this browser can draw the 3D scene, and what the page shows if not. Small, because every visitor loads it. */

/** The context the scene is drawn with, or null without a graphics card. */
export function drawing(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  // Chrome gives a context even if the processor has to draw everything. Only the name tells.
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  if (!/swiftshader|llvmpipe|softpipe|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) return gl;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return null;
}

/** Leaves the 3D layout for still pictures and plain sections. */
export function showStills(reason: unknown) {
  console.info('Mimic Manager: showing still pictures instead of the 3D scene.', reason);
  const { dataset } = document.documentElement;
  delete dataset.ready;
  // Browsers count the sections below as jumping although nobody sees them, unless they are hidden meanwhile.
  dataset.switching = '';
  const later = (run: () => void) => requestAnimationFrame(() => requestAnimationFrame(run));
  later(() => {
    delete dataset.stage;
    later(() => delete dataset.switching);
  });
}
