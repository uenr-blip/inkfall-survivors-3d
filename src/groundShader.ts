import * as THREE from 'three';

// Infinite world-space dark carved jade courtyard shader (zero box edges, zero fog washout!)
export function createInkCourtyardMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec2 uCenter;
      varying vec3 vWorld;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 wp = vWorld.xz;

        // Fine natural dark obsidian-jade mineral grain
        float grain = noise(wp * 0.55) * 0.65 + noise(wp * 1.9) * 0.35;
        vec3 base = mix(vec3(0.035, 0.062, 0.095), vec3(0.075, 0.135, 0.175), grain);

        // Large imperial courtyard stone tiles (3.2m grid)
        vec2 tile = fract(wp / 3.2);
        float grout = smoothstep(0.032, 0.0, min(min(tile.x, 1.0 - tile.x), min(tile.y, 1.0 - tile.y)));
        base *= (1.0 - grout * 0.42);

        // Subtle antique gold inlay intersections
        float corner = smoothstep(0.065, 0.0, length(min(tile, 1.0 - tile)));
        base += vec3(0.75, 0.60, 0.28) * corner * 0.22;

        // Repeating carved golden Bagua sanctuary circles every 18m across the infinite courtyard
        vec2 cell = mod(wp + 9.0, 18.0) - 9.0;
        float cr = length(cell);
        float cAng = atan(cell.y, cell.x);
        float ring1 = smoothstep(0.11, 0.02, abs(cr - 3.6));
        float ring2 = smoothstep(0.08, 0.02, abs(cr - 4.4));
        float ticks = smoothstep(0.76, 0.94, sin(cAng * 8.0 + uTime * 0.25)) * smoothstep(0.32, 0.0, abs(cr - 4.0));
        base += vec3(0.88, 0.72, 0.34) * (ring1 * 0.28 + ring2 * 0.16 + ticks * 0.22);

        // Subtle hero aura illumination & atmospheric distance darkening (no milky fog!)
        float distFromHero = length(wp - uCenter);
        float heroGlow = exp(-distFromHero * distFromHero * 0.015) * 0.09;
        base += vec3(0.18, 0.55, 0.72) * heroGlow;

        float farFade = smoothstep(38.0, 10.0, distFromHero);
        base *= (0.38 + 0.62 * farFade);

        gl_FragColor = vec4(base, 1.0);
      }
    `,
  });
}
