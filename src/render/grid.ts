import { BufferAttribute, BufferGeometry } from 'three/webgpu';

// Polar grid around the viewer. Ring radii grow exponentially, so vertex spacing grows with
// distance and stays about the same size on screen. About 230k vertices cover 9 km this way.
export function createPolarGrid(radius: number, segments = 384, innerRadius = 0.5): { geometry: BufferGeometry; spacing: number } {
  const ratio = (2 * Math.PI) / segments; // same step along and across the rings, so cells are square-ish
  const rings = Math.ceil(Math.log(radius / innerRadius) / ratio) + 1;
  const positions = new Float32Array((1 + rings * segments) * 3);
  // vertex 0 is the centre, ring r segment s is 1 + r * segments + s
  for (let r = 0; r < rings; r++) {
    const rad = Math.min(radius, innerRadius * Math.exp(ratio * r));
    for (let s = 0; s < segments; s++) {
      const a = s * ratio;
      const o = (1 + r * segments + s) * 3;
      positions[o] = rad * Math.cos(a);
      positions[o + 2] = rad * Math.sin(a);
    }
  }
  const indices = new Uint32Array((segments + (rings - 1) * segments * 2) * 3);
  let n = 0;
  for (let s = 0; s < segments; s++) {
    const s1 = (s + 1) % segments;
    indices.set([0, 1 + s1, 1 + s], n);
    n += 3;
  }
  for (let r = 0; r < rings - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const s1 = (s + 1) % segments;
      const a = 1 + r * segments + s, b = 1 + r * segments + s1;
      const c = 1 + (r + 1) * segments + s, d = 1 + (r + 1) * segments + s1;
      indices.set([a, b, c, b, d, c], n);
      n += 6;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  return { geometry, spacing: ratio };
}
