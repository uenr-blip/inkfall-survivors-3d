import * as THREE from 'three';

/**
 * Sunlit Cixian Ancient City Courtyard & Imperial Avenue ground shader.
 * Warm bluestone flagstones, vermilion-gold imperial avenue leading to Cixian Drum Tower,
 * lush jade-green park lawns on the outer districts, and soft golden-hour sunlight.
 */
export function createCixianCityGround(): THREE.ShaderMaterial {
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

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 p = vWorldPos.xz;

        // 2.2m carved ancient sandstone & bluestone flagstones with natural per-tile tint
        vec2 cellId = floor(p / 2.2);
        vec2 cellUv = fract(p / 2.2) - 0.5;
        float rnd = hash21(cellId);

        vec2 q = abs(cellUv) - vec2(0.455);
        float tileSdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.02;
        float grout = smoothstep(-0.015, 0.018, tileSdf);

        // Warm sunlit sandstone-ivory & bluestone courtyard base
        vec3 stoneA = vec3(0.84, 0.79, 0.71);
        vec3 stoneB = vec3(0.77, 0.73, 0.66);
        vec3 groutCol = vec3(0.55, 0.50, 0.44);
        vec3 col = mix(stoneA, stoneB, rnd * 0.85);

        // Cross-shaped Imperial Avenue (御道) centered at X=0 and Z=0 leading to Drum Tower
        float onAveX = 1.0 - smoothstep(4.6, 5.1, abs(p.x));
        float onAveZ = 1.0 - smoothstep(4.6, 5.1, abs(p.y));
        float onAve = max(onAveX, onAveZ);
        float aveBorderX = smoothstep(0.28, 0.05, abs(abs(p.x) - 4.75));
        float aveBorderZ = smoothstep(0.28, 0.05, abs(abs(p.y) - 4.75));
        float aveBorder = max(aveBorderX * (1.0 - onAveZ), aveBorderZ * (1.0 - onAveX));

        // Central Imperial Crimson-Gold Carpet Pattern on Avenue
        vec3 aveStone = vec3(0.89, 0.84, 0.74);
        vec3 crimsonTrim = vec3(0.72, 0.23, 0.19);
        vec3 goldTrim = vec3(0.88, 0.68, 0.28);
        col = mix(col, aveStone, onAve * 0.75);
        col = mix(col, crimsonTrim, aveBorder * 0.72);

        // Lush jade-green ancient garden quadrants outside the central plaza
        float distOrigin = length(p);
        float inGarden = smoothstep(14.5, 16.5, max(abs(p.x), abs(p.y))) * (1.0 - onAve);
        vec3 grassA = vec3(0.52, 0.68, 0.47);
        vec3 grassB = vec3(0.46, 0.62, 0.42);
        vec3 grassCol = mix(grassA, grassB, rnd);
        col = mix(col, grassCol, inGarden * 0.82);

        // Apply crisp stone grout lines on stone areas only
        col = mix(col, groutCol, grout * 0.55 * (1.0 - inGarden * 0.75));

        // Grand Drum Tower Plaza Sacred Circle around (0, 0)
        float r0 = length(p);
        float outerRing = smoothstep(0.22, 0.04, abs(r0 - 9.2));
        float innerRing = smoothstep(0.16, 0.04, abs(r0 - 6.8));
        float ang = atan(p.y, p.x);
        float cloudTicks = smoothstep(0.14, 0.03, abs(r0 - 8.0)) * step(0.4, cos(ang * 12.0));
        col = mix(col, goldTrim, clamp(outerRing * 0.85 + cloudTicks * 0.7, 0.0, 1.0));
        col = mix(col, crimsonTrim, innerRing * 0.65);

        // Outer City Moat Water Ring at radius 44m..52m
        float moat = smoothstep(42.5, 44.0, distOrigin) * (1.0 - smoothstep(51.0, 52.5, distOrigin));
        float ripple = sin(distOrigin * 2.5 - uTime * 2.8) * 0.04;
        vec3 waterCol = vec3(0.24, 0.58, 0.68) + vec3(ripple);
        col = mix(col, waterCol, moat * 0.9);

        // Soft warm golden-hour sunlight around player
        float dHero = length(p - uCenter);
        col += vec3(0.08, 0.06, 0.02) * exp(-dHero * dHero * 0.004);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
