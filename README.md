# WebGPU Ocean

An ocean simulated on the GPU with Three.js and WebGPU. Waves from 250 m swells down to ripples a few centimetres long, foam where crests break, sun glints and a sky that matches the water. Three sea states to pick from: Calm, Breeze and Storm.

**[Live demo](https://iodiot.github.io/webgpu-ocean/)** (try [`?preset=Storm`](https://iodiot.github.io/webgpu-ocean/?preset=Storm); needs WebGPU: Chrome/Edge 113+, Safari 26+, Firefox 141+ on Windows)

![WebGPU Ocean](docs/screenshot.jpg)

## How it works

It's the classic Tessendorf approach: describe the sea as a spectrum of waves, move every wave forward in time in frequency space, then inverse FFT to get heights.

- **Spectrum.** JONSWAP (or Phillips) with deep-water dispersion ω = √(gk) and a cos² spread around the wind direction. Amplitudes are in metres, so the wind speed gives believable wave heights, around 2 m for Breeze. The initial spectrum is only rebuilt when you change the wind or the spectrum settings.
- **Three cascades** of 256x256, covering 250 m, 37 m and 7.3 m patches. Each one owns its own range of wavelengths, and the sizes aren't multiples of each other, so the tiling doesn't show.
- **FFT in TSL.** A radix-2 Stockham FFT in workgroup shared memory, one workgroup per row or column. Two real fields are packed into one complex one, so the 8 fields per cascade take 4 transforms.
- **Choppy waves and foam.** Horizontal displacement sharpens the crests. Where the Jacobian of that displacement drops, the surface is about to fold over, so foam gets added there and fades out over time.

Each frame is one compute pass with 12 dispatches: for every cascade, evolve the spectrum, FFT the rows, FFT the columns, then write displacement, slopes and foam into two `rgba16float` textures. Three.js builds their mipmaps, so the shaders get trilinear and anisotropic filtering for free.

Rendering:

- The mesh is a polar grid centred under the camera. Ring radii grow exponentially, so about 230k vertices cover 9 km and the triangles stay roughly the same size on screen. Each vertex picks a texture mip that matches its spacing.
- Normals come per pixel from the slope textures. Shading is Schlick Fresnel against the sky, GGX for the sun glint, a cheap subsurface term on backlit crests, foam and fog.
- The sky dome, reflections and fog all use one sky function, so the edge of the mesh disappears into the horizon.

Three.js would quietly fall back to WebGL 2 without WebGPU, but the FFT needs compute shaders, so the demo checks for WebGPU itself and shows a message if it's missing.

## Controls

- Drag to orbit, right-drag to pan, scroll to zoom
- `Space` pauses
- The panel on the right has the sea state presets plus wind, waves, foam, lighting and time settings
- `?preset=Calm`, `?preset=Breeze` or `?preset=Storm` in the URL picks the starting sea

## Code

```
src/
  main.ts               setup and frame loop
  sim/params.ts         settings, cascades, presets
  sim/noise.ts          seeded Gaussian noise
  sim/OceanSim.ts       compute passes: spectrum, evolve, assemble + foam
  sim/fft.ts            Stockham FFT
  render/grid.ts        polar LOD grid
  render/oceanMaterial.ts  displacement and water shading
  render/sky.ts         sky colour and dome
  render/uniforms.ts    sun, fog and grid uniforms
  ui/gui.ts             lil-gui panel
  ui/stats.ts           FPS overlay
```

## Running it

```bash
npm install
npm run dev
```

`npm run build` type-checks and builds to `dist/`, `npm run lint` runs ESLint. The `gh-pages` branch holds the built site.

## References

- J. Tessendorf, *Simulating Ocean Water* (2001)
- K. Hasselmann et al., *Measurements of wind-wave growth and swell decay during the Joint North Sea Wave Project (JONSWAP)* (1973)
- C. Horvath, *Empirical Directional Wave Spectra for Computer Graphics* (2015)

## License

MIT
