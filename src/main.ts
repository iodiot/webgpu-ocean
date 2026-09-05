import { Color, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu';

const $ = (id: string) => document.getElementById(id)!;

function showError(message: string): void {
  $('fallback').style.display = 'flex';
  $('fallback-reason').textContent = message;
  $('stats').style.display = 'none';
  $('hint').style.display = 'none';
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
  console.log('adapter:', adapterName);

  const renderer = new WebGPURenderer({ antialias: true, powerPreference: 'high-performance' });
  await renderer.init();
  if (!(renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend) {
    throw new Error('three.js could not start its WebGPU backend.');
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.onDeviceLost = (info) => showError(`GPU device lost: ${info.message}`);
  document.body.prepend(renderer.domElement);

  const scene = new Scene();
  scene.background = new Color(0x0b1520);
  const camera = new PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 30_000);
  camera.position.set(48, 14, 22);
  camera.lookAt(0, 2, 0);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  renderer.setAnimationLoop(() => renderer.render(scene, camera));
}

main().catch((err: unknown) => {
  console.error(err);
  showError(err instanceof Error ? err.message : String(err));
});
