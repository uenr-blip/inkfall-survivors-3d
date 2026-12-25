import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface WorldObstacle {
  x: number;
  z: number;
  r: number;
}

export interface CixianCityResult {
  group: THREE.Group;
  obstacles: WorldObstacle[];
  petals: { mesh: THREE.Mesh; vx: number; vy: number; vz: number; phase: number }[];
  lanternGlows: THREE.Mesh[];
}

function makeLanternPost(): { post: THREE.Group; glow: THREE.Mesh } {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b1d1a, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0be48, roughness: 0.3, metalness: 0.6 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd2cbc0, roughness: 0.75 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xff4632,
    emissive: 0xff3b1f,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.36, 8), stoneMat);
  base.position.y = 0.18;
  base.castShadow = true;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.6, 8), woodMat);
  pole.position.y = 2.0;
  pole.castShadow = true;

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.09, 0.09), woodMat);
  arm.position.set(0.38, 3.55, 0);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldMat);
  finial.position.set(0, 3.88, 0);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), lanternMat);
  lantern.scale.set(0.92, 1.18, 0.92);
  lantern.position.set(0.72, 3.12, 0);

  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 10), goldMat);
  capTop.position.set(0.72, 3.48, 0);
  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.08, 10), goldMat);
  capBot.position.set(0.72, 2.75, 0);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xff9b42, transparent: true, opacity: 0.22, depthWrite: false })
  );
  glow.position.set(0.72, 3.12, 0);

  g.add(base, pole, arm, finial, lantern, capTop, capBot, glow);
  return { post: g, glow };
}

function makeStylizedTree(isPeach: boolean): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4732, roughness: 0.85 });
  const leafColors = isPeach ? [0xff9eb8, 0xffb8cc, 0xf2799e] : [0x3d8b55, 0x4ca464, 0x2f7044];

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.4, 8), trunkMat);
  trunk.position.y = 1.2;
  trunk.castShadow = true;
  g.add(trunk);

  const puffs: [number, number, number, number][] = [
    [0, 3.1, 0, 1.45],
    [-0.85, 2.55, 0.45, 1.05],
    [0.82, 2.65, -0.35, 1.12],
    [0.15, 2.6, 0.85, 0.98],
    [-0.3, 3.85, -0.2, 0.95],
  ];
  puffs.forEach(([x, y, z, r], i) => {
    const mat = new THREE.MeshStandardMaterial({
      color: leafColors[i % leafColors.length],
      roughness: 0.62,
    });
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    m.position.set(x, y, z);
    m.scale.set(1.05, 0.84, 1.05);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  });
  return g;
}

function makeCityWallSegment(length: number): THREE.Group {
  const g = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x7c8288, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5c6268, roughness: 0.8 });

  const wall = new THREE.Mesh(new THREE.BoxGeometry(length, 3.2, 1.6), brickMat);
  wall.position.y = 1.6;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Crenellations (垛口)
  const count = Math.floor(length / 2.2);
  for (let i = 0; i < count; i++) {
    const x = -length * 0.5 + 1.1 + i * 2.2;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.7), trimMat);
    merlon.position.set(x, 3.55, 0);
    g.add(merlon);
  }
  return g;
}

export function buildCixianCityDiorama(models: Record<string, THREE.Object3D>): CixianCityResult {
  const group = new THREE.Group();
  const obstacles: WorldObstacle[] = [];
  const lanternGlows: THREE.Mesh[] = [];

  // 1. Majestic Cixian Drum Tower (磁县鼓楼) on a carved marble terrace
  const gulouPos = { x: 0, z: -14.5 };
  const terrace = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 0.45, 9.2),
    new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.65 })
  );
  terrace.position.set(gulouPos.x, 0.22, gulouPos.z);
  terrace.receiveShadow = true;
  group.add(terrace);

  if (models['cixian/landmark_gulou']) {
    const gulou = SkeletonUtils.clone(models['cixian/landmark_gulou']);
    gulou.scale.setScalar(9.6);
    gulou.position.set(gulouPos.x, 0.44, gulouPos.z);
    group.add(gulou);
  }
  obstacles.push({ x: gulouPos.x, z: gulouPos.z, r: 4.5 });

  // 2. Xiangtangshan Stone Pillars (响堂山石雕经幢) framing the Imperial Avenue
  if (models['cixian/prop_pillar']) {
    const pillarCoords: [number, number][] = [
      [-6.2, -9.2], [6.2, -9.2],
      [-6.2, 8.2], [6.2, 8.2],
      [-15.5, -6.0], [15.5, -6.0],
      [-15.5, 6.0], [15.5, 6.0],
    ];
    for (const [x, z] of pillarCoords) {
      const p = SkeletonUtils.clone(models['cixian/prop_pillar']);
      p.scale.setScalar(3.4);
      p.position.set(x, 0, z);
      group.add(p);
      obstacles.push({ x, z, r: 0.95 });
    }
  }

  // 3. Glowing Vermilion Palace Lantern Posts lining the 4 Avenues
  const lanternCoords: [number, number, number][] = [
    [-5.4, -3.5, 0], [5.4, -3.5, Math.PI],
    [-5.4, 3.5, 0], [5.4, 3.5, Math.PI],
    [-5.4, 15.5, 0], [5.4, 15.5, Math.PI],
    [-5.4, 26.0, 0], [5.4, 26.0, Math.PI],
    [-11.0, -5.4, Math.PI * 0.5], [11.0, -5.4, Math.PI * 0.5],
    [-11.0, 5.4, -Math.PI * 0.5], [11.0, 5.4, -Math.PI * 0.5],
    [-23.0, -5.4, Math.PI * 0.5], [23.0, -5.4, Math.PI * 0.5],
    [-23.0, 5.4, -Math.PI * 0.5], [23.0, 5.4, -Math.PI * 0.5],
  ];
  for (const [x, z, rot] of lanternCoords) {
    const { post, glow } = makeLanternPost();
    post.position.set(x, 0, z);
    post.rotation.y = rot;
    group.add(post);
    lanternGlows.push(glow);
    obstacles.push({ x, z, r: 0.45 });
  }

  // 4. Stylized Peach-Blossom & Ancient Pine Trees in the 4 Garden Quadrants
  const treeCoords: [number, number, boolean, number][] = [
    [-13.5, -13.5, true, 1.15], [13.5, -13.5, true, 1.1],
    [-18.5, -18.0, false, 1.25], [18.5, -18.0, false, 1.2],
    [-25.0, -12.0, true, 1.05], [25.0, -12.0, true, 1.1],
    [-13.0, 13.5, true, 1.12], [13.0, 13.5, true, 1.18],
    [-21.0, 15.0, false, 1.28], [21.0, 15.0, false, 1.22],
    [-16.0, 24.0, true, 1.08], [16.0, 24.0, true, 1.12],
    [-27.0, 22.0, false, 1.3], [27.0, 22.0, false, 1.25],
    [-30.0, -24.0, true, 1.2], [30.0, -24.0, true, 1.18],
  ];
  for (const [x, z, isPeach, sc] of treeCoords) {
    const t = makeStylizedTree(isPeach);
    t.position.set(x, 0, z);
    t.scale.setScalar(sc);
    t.rotation.y = (x * 1.7 + z * 2.3) % (Math.PI * 2);
    group.add(t);
    obstacles.push({ x, z, r: 0.8 });
  }

  // 5. Ancient Cixian City Battlement Walls at ±38m (with open gates on the 4 avenues)
  const wallSides: [number, number, number][] = [
    [-22, -38, 0], [22, -38, 0],
    [-22, 38, 0], [22, 38, 0],
    [-38, -22, Math.PI * 0.5], [-38, 22, Math.PI * 0.5],
    [38, -22, Math.PI * 0.5], [38, 22, Math.PI * 0.5],
  ];
  for (const [x, z, rot] of wallSides) {
    const seg = makeCityWallSegment(30);
    seg.position.set(x, 0, z);
    seg.rotation.y = rot;
    group.add(seg);
  }

  // 6. Drifting Peach-Blossom Petals across the sunlit city
  const petals: CixianCityResult['petals'] = [];
  const petalGeo = new THREE.PlaneGeometry(0.24, 0.16);
  const petalMats = [
    new THREE.MeshBasicMaterial({ color: 0xffb3c8, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }),
    new THREE.MeshBasicMaterial({ color: 0xffd6e2, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    new THREE.MeshBasicMaterial({ color: 0xffe488, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }),
  ];
  for (let i = 0; i < 85; i++) {
    const mesh = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
    mesh.position.set((Math.random() - 0.5) * 46, 0.8 + Math.random() * 8.5, (Math.random() - 0.5) * 46);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    group.add(mesh);
    petals.push({
      mesh,
      vx: 0.7 + Math.random() * 0.9,
      vy: -(0.35 + Math.random() * 0.55),
      vz: 0.25 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
    });
  }

  return { group, obstacles, petals, lanternGlows };
}
