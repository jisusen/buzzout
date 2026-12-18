import * as T from 'three';

// Official locked DragonStone Explore Belgian Ligne Claire presets (Yves Chaland / Herge).
// Reference bible: docs/studio/LIGNE-CLAIRE-STYLE-RESEARCH.id.md
export const LIGNE_PRESETS = Object.freeze({
  // Master production preset for 540x960 vertical Shorts video (use with ssaa: 2.0)
  chaland540: Object.freeze({
    linePx: 1.35,
    shadowStep: 0.28,
    shadowColor: '#5E7B8C',
    heroShadowColor: '#5E7B8C',
    inkColor: '#1C1C20',
    farInkColor: '#70899B',
    wireInkColor: '#262A32',
    grain: 0.013,
    paperWarmth: 0.06,
    paperTint: '#FAF4E6',
  }),

  // Master production preset for 1080x1920 HD stills & masters (use with ssaa: 1.5 or 2.0)
  chaland1080: Object.freeze({
    linePx: 2.05,
    shadowStep: 0.28,
    shadowColor: '#5E7B8C',
    heroShadowColor: '#5E7B8C',
    inkColor: '#1C1C20',
    farInkColor: '#70899B',
    wireInkColor: '#262A32',
    grain: 0.012,
    paperWarmth: 0.06,
    paperTint: '#FAF4E6',
  }),

  // Lighter Herge Tintin variant (540x960)
  ultraFine540: Object.freeze({
    linePx: 1.15,
    shadowStep: 0.20,
    shadowColor: '#6D8898',
    heroShadowColor: '#6D8898',
    inkColor: '#1C1C20',
    farInkColor: '#7B95A6',
    wireInkColor: '#262A32',
    grain: 0.011,
    paperWarmth: 0.04,
    paperTint: '#FAF4E6',
  }),

  // Slightly bolder mobile-feed variant (540x960)
  crispModern540: Object.freeze({
    linePx: 1.70,
    shadowStep: 0.34,
    shadowColor: '#587484',
    heroShadowColor: '#587484',
    inkColor: '#1C1C20',
    farInkColor: '#688193',
    wireInkColor: '#262A32',
    grain: 0.014,
    paperWarmth: 0.06,
    paperTint: '#FAF4E6',
  }),
});

// Configure Three.js WebGLRenderer and optional DirectionalLight sun for crisp flat Ligne Claire output.
export function configureRenderer(gl, sunLight = null, opts = {}) {
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFShadowMap;
  gl.outputColorSpace = T.SRGBColorSpace;
  gl.toneMapping = T.NoToneMapping;

  if (sunLight && sunLight.isDirectionalLight) {
    const mapSize = opts.shadowMapSize ?? 2048;
    const extent = opts.shadowExtent ?? 16;
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(mapSize, mapSize);
    sunLight.shadow.camera.near = opts.shadowNear ?? 2;
    sunLight.shadow.camera.far = opts.shadowFar ?? 65;
    sunLight.shadow.camera.left = -extent;
    sunLight.shadow.camera.right = extent;
    sunLight.shadow.camera.top = extent + 2;
    sunLight.shadow.camera.bottom = -(extent - 4);
    sunLight.shadow.bias = opts.shadowBias ?? -0.0004;
    sunLight.shadow.normalBias = opts.shadowNormalBias ?? 0.03;
  }
}
