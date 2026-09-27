import { ACESFilmicToneMapping, Mesh, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createPolarGrid } from './render/grid';
import { createOceanMaterial } from './render/oceanMaterial';
import { createSkyDome } from './render/sky';
import { lighting, updateLighting } from './render/uniforms';
import { OceanSim } from './sim/OceanSim';
import { defaultParams, PRESETS, type PresetName } from './sim/params';
import { createGui, type GuiState } from './ui/gui';
import { Stats } from './ui/stats';

const GRID_RADIUS = 9000; // metres
const MIN_EYE_HEIGHT = 2.5;

const $ = (id: string) => document.getElementById(id)!;

function showError(message: string): void {
  $('fallback').style.display = 'flex';
  $('fallback-reason').textContent = message;
  $('stats').style.display = 'none';
  $('hint').style.display = 'none';
  document.querySelector<HTMLElement>('.lil-gui')?.style.setProperty('display', 'none');
}

// three.js quietly falls back to WebGL 2 without WebGPU, but the FFT needs compute shaders,
// so check for an adapter ourselves first.
async function getAdapterName(): Promise<string> {
  if (!navigator.gpu) throw new Error('This browser does not support WebGPU.');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('No GPU adapter found. WebGPU may be disabled or your GPU is blocklisted.');
  const { vendor, architecture, description } = adapter.info;
  return [vendor, architecture || description].filter(Boolean).join(' ') || 'unknown';
}

async function main(): Promise<void> {
  const adapterName = await getAdapterName();

  const renderer = new WebGPURenderer({ antialias: true, powerPreference: 'high-performance' });
  await renderer.init();
  if (!(renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend) {
    throw new Error('three.js could not start its WebGPU backend.');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.onDeviceLost = (info) => showError(`GPU device lost: ${info.message}`);
  document.body.prepend(renderer.domElement);

  const params = defaultParams();
  const state: GuiState = { preset: 'Breeze' };
  const preset = new URLSearchParams(location.search).get('preset');
  if (preset && preset in PRESETS) {
    state.preset = preset as PresetName;
    Object.assign(params, PRESETS[state.preset]);
  }

  const sim = new OceanSim(renderer);
  const apply = (spectrumChanged: boolean) => {
    sim.setParams(params, spectrumChanged);
    updateLighting(params);
    renderer.toneMappingExposure = params.exposure;
  };
  apply(true);

  const scene = new Scene();
  const camera = new PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 30_000);
  camera.position.set(48, 14, 22);
  const { geometry, spacing } = createPolarGrid(GRID_RADIUS);
  const ocean = new Mesh(geometry, createOceanMaterial(sim.displacement, sim.derivatives, spacing, GRID_RADIUS));
  ocean.frustumCulled = false; // the vertex shader moves everything
  scene.add(createSkyDome(20_000), ocean);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 2, 0);
  controls.enableDamping = true;
  controls.minDistance = 6;
  controls.maxDistance = 500;
  controls.maxPolarAngle = Math.PI / 2 - 0.01;

  const stats = new Stats($('stats'), adapterName);
  createGui(params, state, apply);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      params.paused = !params.paused;
      e.preventDefault();
    }
  });
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  let last = performance.now();
  let time = 0;
  renderer.setAnimationLoop((now: number) => {
    const dtMs = now - last;
    last = now;
    // Clamp dt so coming back to a background tab doesn't jump the waves and wipe the foam.
    const dt = params.paused ? 0 : Math.min(dtMs / 1000, 1 / 20) * params.timeScale;
    time += dt;

    controls.update();
    camera.position.y = Math.max(camera.position.y, MIN_EYE_HEIGHT);
    // The grid follows the camera. Snapping to 25 cm stops the vertices from swimming.
    lighting.gridOrigin.value.set(Math.round(camera.position.x * 4) / 4, Math.round(camera.position.z * 4) / 4);

    sim.update(time, dt);
    renderer.render(scene, camera);
    stats.frame(dtMs, renderer.info.render.triangles, state.preset, params.paused);
  });
}

main().catch((err: unknown) => {
  console.error(err);
  showError(err instanceof Error ? err.message : String(err));
});
