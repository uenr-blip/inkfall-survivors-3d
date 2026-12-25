import * as THREE from 'three';

/**
 * Bright, crisp Brawl-Stars / Pop-Mart Toy Plaza infinite world-space ground shader.
 * Warm sunlit cream-ivory & pastel-mint rounded tiles, cheerful golden arena rings,
 * zero milky fog, zero box edges — every 3D toy hero & slime POPS with high contrast!
 */
export function createToyPlazaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uCenter;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;

        // 2.6m rounded toy-plaza flagstones with subtle alternating checkerboard warmth
        vec2 cellId = floor(p / 2.6);
        vec2 cellUv = fract(p / 2.6) - 0.5;
        float checker = mod(cellId.x + cellId.y, 2.0);

        // Rounded square SDF for crisp tactile plastic/stone tile bevels
        vec2 q = abs(cellUv) - vec2(0.455);
        float tileSdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.025;
        float grout = smoothstep(-0.012, 0.015, tileSdf);

        // Bright sunlit warm sand-cream & soft mint-slate palette (super clean contrast!)
        vec3 tileA = vec3(0.86, 0.89, 0.84); // sunlit soft sage-cream
        vec3 tileB = vec3(0.81, 0.85, 0.81); // slightly deeper mint-stone
        vec3 groutCol = vec3(0.68, 0.74, 0.72);
        vec3 col = mix(tileA, tileB, checker);

        // Subtle soft bevel highlight on top-left of each tile
        float bevel = smoothstep(0.42, 0.36, abs(cellUv.x)) * smoothstep(0.42, 0.36, abs(cellUv.y));
        col += vec3(0.025, 0.028, 0.02) * bevel;
        col = mix(col, groutCol, grout * 0.65);

        // Cheerful repeating Toy Arena Pads every 18m
        vec2 padP = mod(p + 9.0, 18.0) - 9.0;
        float r = length(padP);
        float padDisk = 1.0 - smoothstep(4.2, 4.35, r);
        float ringOuter = smoothstep(0.14, 0.02, abs(r - 4.35));
        float ringInner = smoothstep(0.10, 0.02, abs(r - 3.35));
        float ang = atan(padP.y, padP.x);
        float ticks = smoothstep(0.09, 0.02, abs(r - 3.85)) * step(0.45, cos(ang * 8.0));

        vec3 padTint = vec3(0.94, 0.91, 0.81); // warm cream-gold center court
        vec3 goldLine = vec3(0.95, 0.72, 0.28);
        vec3 skyAccent = vec3(0.32, 0.76, 0.94);

        col = mix(col, padTint, padDisk * 0.55);
        col = mix(col, goldLine, clamp(ringOuter * 0.82 + ticks * 0.65, 0.0, 1.0));
        col = mix(col, skyAccent, ringInner * 0.55);

        // Soft warm daylight spotlight around hero + gentle edge framing (never dark/muddy)
        float dHero = length(p - uCenter);
        float spotlight = exp(-dHero * dHero * 0.0045) * 0.08;
        col += vec3(1.0, 0.98, 0.92) * spotlight;

        float edgeShade = smoothstep(18.0, 42.0, dHero);
        col = mix(col, vec3(0.58, 0.67, 0.72), edgeShade * 0.55);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
