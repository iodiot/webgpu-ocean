import {
  Fn, abs, attribute, cameraPosition, dot, exp, float, length, max, mix, normalize, pow, reflect, saturate,
  smoothstep, varying, vec3,
} from 'three/tsl';
import { DoubleSide, MeshBasicNodeMaterial } from 'three/webgpu';
import { skyColor } from './sky';
import { lighting } from './uniforms';

const DEEP_COLOR = vec3(0.002, 0.016, 0.026);
const SCATTER_COLOR = vec3(0.02, 0.17, 0.14);

// Unlit material with all the shading done by hand; three still does tone mapping and sRGB.
export function createOceanMaterial(gridRadius: number): MeshBasicNodeMaterial {
  const { sunDir, sunColor, overcast, fogDensity, gridOrigin } = lighting;
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.fog = false;

  // The mesh stays at the origin and gets moved under the camera here. Read the raw attribute:
  // positionLocal is replaced by positionNode.
  const baseXZ = attribute<'vec3'>('position', 'vec3').xz.add(gridOrigin);
  const position = vec3(baseXZ.x, 0, baseXZ.y);
  material.positionNode = position;
  const vWorld = varying(position);

  material.colorNode = Fn(() => {
    const n = vec3(0, 1, 0);
    const toEye = cameraPosition.sub(vWorld);
    const dist = length(toEye).toVar();
    const v = toEye.div(dist).toVar();
    const l = sunDir;
    const NdotV = max(dot(n, v), 0.001);
    const NdotL = saturate(dot(n, l));

    // Schlick Fresnel with F0 = 0.02. Rays reflected downwards get flipped back up.
    const fresnel = float(0.02).add(pow(NdotV.oneMinus(), 5).mul(0.98)).toVar();
    const r = reflect(v.negate(), n);
    const reflected = skyColor(normalize(vec3(r.x, abs(r.y), r.z)), false);

    // GGX sun glint
    const roughness = mix(0.07, 0.3, smoothstep(0, 4000, dist));
    const a2 = roughness.mul(roughness);
    const h = normalize(l.add(v));
    const NdotH = saturate(dot(n, h));
    const denom = NdotH.mul(NdotH).mul(a2.sub(1)).add(1);
    const D = a2.div(denom.mul(denom).mul(Math.PI));
    const Fh = float(0.02).add(pow(saturate(dot(h, v)).oneMinus(), 5).mul(0.98));
    const glint = sunColor.mul(D.mul(Fh).mul(NdotL).div(max(NdotV, 0.15).mul(4)))
      .mul(overcast.oneMinus().pow(2)).mul(smoothstep(-0.02, 0.05, l.y));

    const ambient = skyColor(vec3(0, 1, 0), false);
    const sss = pow(NdotV, 2).mul(0.25).add(NdotL.mul(0.08));
    const water = DEEP_COLOR.mul(ambient.mul(2)).add(SCATTER_COLOR.mul(sunColor).mul(sss));

    const color = mix(water, reflected, fresnel).add(glint);

    // Fog goes to 1 before the edge of the mesh, so it fades into the sky dome without a seam.
    const horizDist = length(vWorld.xz.sub(cameraPosition.xz));
    const fogAmount = max(exp(dist.mul(fogDensity).negate()).oneMinus(), smoothstep(gridRadius * 0.5, gridRadius * 0.92, horizDist));
    const fogColor = skyColor(normalize(vec3(v.x.negate(), 0, v.z.negate())), false);
    return mix(color, fogColor, fogAmount);
  })();

  return material;
}
