import GUI from 'lil-gui';
import { PRESETS, SPECTRUM_KEYS, type OceanParams, type PresetName } from '../sim/params';

export interface GuiState { preset: PresetName | 'Custom' }

type NumberKey = { [K in keyof OceanParams]: OceanParams[K] extends number ? K : never }[keyof OceanParams];

// onChange gets true when the initial spectrum has to be rebuilt.
export function createGui(params: OceanParams, state: GuiState, onChange: (spectrumChanged: boolean) => void): GUI {
  const gui = new GUI({ title: 'Ocean' });
  const refresh = () => gui.controllersRecursive().forEach((c) => c.updateDisplay());

  gui.add(state, 'preset', ['Calm', 'Breeze', 'Storm', 'Custom']).name('sea state').onChange((name: string) => {
    if (name === 'Custom') return;
    Object.assign(params, PRESETS[name as PresetName]);
    refresh();
    onChange(true);
  });

  // touching any of the sea or light settings switches the preset to Custom
  const slider = (folder: GUI, key: NumberKey, label: string, min: number, max: number, step: number) =>
    folder.add(params, key, min, max, step).name(label).onChange(() => {
      if (state.preset !== 'Custom' && key !== 'timeScale') {
        state.preset = 'Custom';
        refresh();
      }
      onChange((SPECTRUM_KEYS as readonly string[]).includes(key));
    });

  const waves = gui.addFolder('Waves');
  waves.add(params, 'spectrum', ['JONSWAP', 'Phillips']).onChange(() => onChange(true));
  slider(waves, 'windSpeed', 'wind speed (m/s)', 1, 30, 0.1);
  slider(waves, 'windDirection', 'wind direction (°)', 0, 360, 1);
  slider(waves, 'fetch', 'fetch (km)', 5, 1000, 1);
  slider(waves, 'waveScale', 'wave scale', 0, 2, 0.01);
  slider(waves, 'choppiness', 'choppiness', 0, 2, 0.01);
  slider(waves, 'spread', 'directional spread', 0, 1, 0.01);

  const foam = gui.addFolder('Foam');
  slider(foam, 'foamAmount', 'amount', 0, 1, 0.01);
  slider(foam, 'foamDecay', 'decay (1/s)', 0.1, 4, 0.05);

  const light = gui.addFolder('Lighting');
  slider(light, 'sunElevation', 'sun elevation (°)', -2, 85, 0.5);
  slider(light, 'sunAzimuth', 'sun azimuth (°)', 0, 360, 1);
  slider(light, 'overcast', 'overcast', 0, 1, 0.01);
  slider(light, 'exposure', 'exposure', 0.2, 2.5, 0.01);
  slider(light, 'fogDensity', 'fog (per km)', 0, 2, 0.01);

  const time = gui.addFolder('Time');
  slider(time, 'timeScale', 'time scale', 0, 3, 0.05);
  time.add(params, 'paused').name('pause (space)').listen();
  return gui;
}
