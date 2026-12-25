import * as THREE from 'three';

/**
 * Procedural Pop-Mart / Brawl-Stars vinyl toy enemies & weapon visuals.
 * Glossy clearcoat vinyl materials + expressive cute-angry eyes + zero dark mud!
 */

const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x161a24 });
const blushMat = new THREE.MeshBasicMaterial({ color: 0xff7fa8, transparent: true, opacity: 0.72 });
const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xffcb38, roughness: 0.25, metalness: 0.55, clearcoat: 0.8 });

const eyeGeo = new THREE.SphereGeometry(0.15, 12, 12);
const pupilGeo = new THREE.SphereGeometry(0.085, 10, 10);
const blushGeo = new THREE.SphereGeometry(0.09, 8, 8);

function attachCuteFace(parent: THREE.Group, y: number, z: number, spacing = 0.23, scale = 1.0) {
  [-1, 1].forEach((side) => {
    const ew = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    ew.scale.setScalar(scale);
    ew.position.set(side * spacing, y, z);
    const ep = new THREE.Mesh(pupilGeo, eyePupilMat);
    ep.scale.setScalar(scale);
    ep.position.set(side * spacing, y, z + 0.09 * scale);
    const bl = new THREE.Mesh(blushGeo, blushMat);
    bl.scale.set(1.2 * scale, 0.55 * scale, 0.4 * scale);
    bl.position.set(side * (spacing + 0.14 * scale), y - 0.12 * scale, z + 0.04 * scale);
    parent.add(ew, ep, bl);
  });
}

export function createToySlime(tintHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: tintHex,
    roughness: 0.18,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 16), bodyMat);
  body.scale.set(1.08, 0.88, 1.05);
  body.position.y = 0.52;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Cute glossy droplet sprout on top
  const drop = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 12), bodyMat);
  drop.position.y = 1.12;
  g.add(drop);

  attachCuteFace(g, 0.62, 0.54, 0.22, 1.0);
  return g;
}

export function createToyBot(): THREE.Group {
  const g = new THREE.Group();
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xff5a6e,
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 0.9,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x162238,
    roughness: 0.1,
    clearcoat: 1.0,
  });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x4df4ff });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.92, 0.88), shellMat);
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);

  // Rounded helmet top
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), shellMat);
  dome.scale.set(1.0, 0.55, 0.92);
  dome.position.y = 1.08;
  g.add(dome);

  // Visor + glowing pixel eyes
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 0.14), visorMat);
  visor.position.set(0, 0.72, 0.41);
  g.add(visor);
  [-0.18, 0.18].forEach((x) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.06), glowCyan);
    e.position.set(x, 0.72, 0.48);
    g.add(e);
  });

  // Antenna + gold ball
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 8), goldMat);
  ant.position.y = 1.42;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), goldMat);
  ball.position.y = 1.62;
  g.add(ant, ball);
  return g;
}

export function createToyGolem(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x8652ff,
    roughness: 0.26,
    metalness: 0.15,
    clearcoat: 0.85,
  });
  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), mat);
  body.position.y = 0.78;
  body.castShadow = true;
  g.add(body);

  // Cute gold horns
  [-0.36, 0.36].forEach((x) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.44, 10), goldMat);
    horn.position.set(x, 1.42, 0.08);
    horn.rotation.z = x < 0 ? 0.32 : -0.32;
    g.add(horn);
  });

  attachCuteFace(g, 0.86, 0.62, 0.26, 1.15);
  return g;
}

export function createToyBoss(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xff3d6e,
    roughness: 0.2,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.45, 24, 20), bodyMat);
  body.scale.set(1.12, 0.94, 1.06);
  body.position.y = 1.32;
  body.castShadow = true;
  g.add(body);

  // Royal Golden Crown!
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.62, 0.44, 10), goldMat);
  crownBase.position.y = 2.68;
  g.add(crownBase);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.46, 8), goldMat);
    spike.position.set(Math.cos(a) * 0.56, 3.04, Math.sin(a) * 0.56);
    g.add(spike);
  }

  // Angry cute brows + big eyes
  attachCuteFace(g, 1.48, 1.35, 0.5, 2.0);
  const browMat = new THREE.MeshBasicMaterial({ color: 0x1a1024 });
  [-1, 1].forEach((side) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.12), browMat);
    brow.position.set(side * 0.5, 1.88, 1.44);
    brow.rotation.z = side * 0.28;
    g.add(brow);
  });

  return g;
}

export function createBoomerangMesh(evo: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: evo ? 0xffd233 : 0xff7838,
    emissive: evo ? 0xff9900 : 0xff4c18,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    clearcoat: 1.0,
  });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(evo ? 1.55 : 1.15, 0.12, 0.28), mat);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, evo ? 1.55 : 1.15), mat);
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  g.add(b1, b2, core);
  return g;
}

export function createDroneMesh(evo: boolean): THREE.Group {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(evo ? 0.42 : 0.32, 14, 14),
    new THREE.MeshPhysicalMaterial({ color: evo ? 0xffd233 : 0xffffff, roughness: 0.2, clearcoat: 1.0 })
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(evo ? 0.58 : 0.45, 0.06, 8, 24),
    new THREE.MeshBasicMaterial({ color: evo ? 0xff6238 : 0x26d8ff })
  );
  ring.rotation.x = Math.PI * 0.5;
  g.add(shell, ring);
  return g;
}
