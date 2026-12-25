import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import './style.css';
import { createCixianCityGround } from './groundShader';
import { buildCixianCityDiorama, type CixianCityResult } from './cixianWorld';
import { ToyAudio } from './audio';
import {
  HEROES,
  PASSIVES,
  WEAPONS,
  loadSave,
  writeSave,
  type MetaSave,
  type PassiveId,
  type WeaponId,
} from './data';
import { createDroneMesh, createToyBoss, createToySlime } from './toyEntities';

interface EnemyEnt {
  node: THREE.Group;
  hpBar?: THREE.Mesh;
  x: number; z: number;
  hp: number; maxHp: number;
  speed: number;
  radius: number;
  dmg: number;
  isBoss: boolean;
  frozen: number;
  flash: number;
  slamCd: number;
  hopPhase: number;
}

interface JarEnt {
  node: THREE.Group;
  x: number; z: number;
  hp: number;
}

interface PickupEnt {
  mesh: THREE.Group;
  x: number; z: number;
  kind: 'heal' | 'magnet';
}

interface ProjEnt {
  node: THREE.Object3D;
  x: number; z: number;
  vx: number; vz: number;
  dmg: number;
  pierce: number;
  life: number;
  kind: 'lanling' | 'weiwei';
  hitSet: Set<EnemyEnt>;
}

interface GemEnt {
  mesh: THREE.Mesh;
  x: number; z: number;
  xp: number;
  isCoin: boolean;
  magnet: boolean;
}

interface TelegraphEnt {
  ring: THREE.Mesh;
  fill: THREE.Mesh;
  x: number; z: number;
  r: number;
  life: number;
  max: number;
}

interface FxEnt {
  node: THREE.Object3D;
  life: number;
  max: number;
  update: (p: number, dt: number) => void;
}

interface DmgPop {
  el: HTMLDivElement;
  pos: THREE.Vector3;
  life: number;
  max: number;
}

const ALL_MODELS = [
  'cixian/hero_lanling',
  'cixian/hero_zhaowuling',
  'cixian/hero_linxiangru',
  'cixian/hero_lianpo',
  'cixian/hero_feitian',
  'cixian/hero_cizhou',
  'cixian/mob_chariot',
  'cixian/mob_lion',
  'cixian/mob_qilin',
  'cixian/boss_zhenmushou',
  'cixian/landmark_gulou',
  'cixian/prop_ding',
  'cixian/prop_meiping',
  'cixian/prop_pillar',
];

function createCrescentSlashMesh(evo: boolean): THREE.Group {
  const g = new THREE.Group();
  const arcGeo = new THREE.TorusGeometry(evo ? 1.15 : 0.82, evo ? 0.16 : 0.12, 8, 24, Math.PI * 0.92);
  const arcMat = new THREE.MeshBasicMaterial({
    color: evo ? 0xffd233 : 0xff6238,
    transparent: true,
    opacity: 0.96,
  });
  const arc = new THREE.Mesh(arcGeo, arcMat);
  arc.rotation.x = Math.PI * 0.5;
  arc.rotation.z = -Math.PI * 0.46;

  const coreGeo = new THREE.TorusGeometry(evo ? 1.15 : 0.82, evo ? 0.08 : 0.06, 6, 20, Math.PI * 0.82);
  const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xfff8d6 }));
  core.rotation.x = Math.PI * 0.5;
  core.rotation.z = -Math.PI * 0.41;

  g.add(arc, core);
  return g;
}

class CixianIdiomGame {
  private canvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
  private dmgLayer = document.getElementById('dmg-layer')!;
  private audio = new ToyAudio();
  private save: MetaSave = loadSave();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private groundMat = createCixianCityGround();
  private groundMesh!: THREE.Mesh;

  private models: Record<string, THREE.Object3D> = {};
  private city: CixianCityResult | null = null;
  private worldRoot = new THREE.Group();
  private fxRoot = new THREE.Group();
  private heroGroup = new THREE.Group();
  private heroModelWrap = new THREE.Group();
  private orbitRoot = new THREE.Group();
  private heroRing!: THREE.Mesh;
  private heroShadow!: THREE.Mesh;

  private gemGeo = new THREE.OctahedronGeometry(0.28, 0);
  private sparkGeo = new THREE.SphereGeometry(0.14, 8, 8);

  // Run state
  private phase: 'title' | 'play' | 'levelup' | 'over' = 'title';
  private px = 0;
  private pz = 0;
  private faceAng = 0;
  private hp = 125;
  private maxHp = 125;
  private invuln = 0;
  private dashTimer = 0;
  private dashCd = 0;
  private dashDir = { x: 0, z: -1 };
  private stepDustCd = 0;

  private level = 1;
  private xp = 0;
  private xpNext = 18;
  private runTime = 0;
  private kills = 0;
  private combo = 0;
  private comboTimer = 0;
  private runCoins = 0;
  private nextBossTime = 55;
  private spawnAccum = 0;

  private wLv: Partial<Record<WeaponId, number>> = {};
  private pLv: Partial<Record<PassiveId, number>> = {};
  private wCd: Record<WeaponId, number> = { lanling: 0, biyu: 0, qishe: 0, weiwei: 0, huangliang: 0, jiuding: 0 };

  private enemies: EnemyEnt[] = [];
  private jars: JarEnt[] = [];
  private pickups: PickupEnt[] = [];
  private projs: ProjEnt[] = [];
  private gems: GemEnt[] = [];
  private telegraphs: TelegraphEnt[] = [];
  private fxList: FxEnt[] = [];
  private dmgPops: DmgPop[] = [];
  private orbitBiyus: THREE.Object3D[] = [];

  // Input
  private keys = new Set<string>();
  private joyActive = false;
  private joyPtrId = -1;
  private joyOrigin = { x: 0, y: 0 };
  private joyVec = { x: 0, z: 0 };

  private shake = 0;
  private elapsed = 0;
  private lastTs = 0;
  private bannerTimer: number | null = null;

  async init() {
    this.setupThree();
    this.bindUI();
    this.renderTitle();
    await this.loadModels();
    this.city = buildCixianCityDiorama(this.models);
    this.scene.add(this.city.group);
    this.setupHeroVisual(this.save.heroIdx);

    this.lastTs = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  private setupThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdbe8e2);

    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.5, 130);
    this.camera.position.set(0, 14.5, 11.2);
    this.camera.lookAt(0, 0.8, 0);

    const hemi = new THREE.HemisphereLight(0xfff6e5, 0x8fa892, 1.32);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.15);
    sun.position.set(16, 28, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const rim = new THREE.DirectionalLight(0x88dcff, 0.78);
    rim.position.set(-16, 14, -12);
    this.scene.add(hemi, sun, rim, this.worldRoot, this.fxRoot);

    this.groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), this.groundMat);
    this.groundMesh.rotation.x = -Math.PI * 0.5;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    this.heroShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 24),
      new THREE.MeshBasicMaterial({ color: 0x1e2620, transparent: true, opacity: 0.28, depthWrite: false })
    );
    this.heroShadow.rotation.x = -Math.PI * 0.5;
    this.heroShadow.position.y = 0.03;

    this.heroRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.12, 0.07, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xff5e3a, transparent: true, opacity: 0.92 })
    );
    this.heroRing.rotation.x = Math.PI * 0.5;
    this.heroRing.position.y = 0.06;

    this.heroGroup.add(this.heroShadow, this.heroModelWrap, this.heroRing, this.orbitRoot);
    this.scene.add(this.heroGroup);

    const resize = () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    resize();
  }

  private async loadModels() {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    await Promise.all(
      ALL_MODELS.map(async (k) => {
        try {
          const gltf = await loader.loadAsync(`./models/${k}.glb`);
          gltf.scene.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              mesh.geometry.computeVertexNormals();
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((mt) => {
                if ('flatShading' in mt) {
                  (mt as THREE.MeshStandardMaterial).flatShading = false;
                  mt.needsUpdate = true;
                }
              });
            }
          });
          gltf.scene.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const s = 1.0 / Math.max(size.y, 0.01);
          gltf.scene.scale.setScalar(s);
          gltf.scene.position.set(-center.x * s, -box.min.y * s, -center.z * s);
          const wrap = new THREE.Group();
          wrap.add(gltf.scene);
          this.models[k] = wrap;
        } catch (err) {
          console.warn('Model fallback:', k, err);
        }
      })
    );
  }

  private setupHeroVisual(heroIdx: number) {
    while (this.heroModelWrap.children.length > 0) this.heroModelWrap.remove(this.heroModelWrap.children[0]);
    const h = HEROES[heroIdx % HEROES.length];
    const src = this.models[h.model];
    let m: THREE.Object3D;
    if (src) {
      m = SkeletonUtils.clone(src);
      m.scale.setScalar(2.45);
      m.rotation.y = h.yaw;
    } else {
      m = createToySlime(h.aura);
      m.scale.setScalar(1.4);
    }
    this.heroModelWrap.add(m);
    (this.heroRing.material as THREE.MeshBasicMaterial).color.setHex(h.aura);
  }

  private unlockIdiom(id: string) {
    if (!this.save.unlockedIdioms.includes(id)) {
      this.save.unlockedIdioms.push(id);
      writeSave(this.save);
    }
  }

  private bindUI() {
    document.getElementById('btn-start')!.onclick = () => this.startRun();
    document.getElementById('btn-retry')!.onclick = () => this.startRun();
    document.getElementById('btn-home')!.onclick = () => this.returnToTitle();
    document.getElementById('btn-over-home')!.onclick = () => this.returnToTitle();
    document.getElementById('btn-codex')!.onclick = () => this.openCodex();
    document.getElementById('btn-codex-close')!.onclick = () => {
      document.getElementById('codex-overlay')!.classList.add('hidden');
    };
    document.getElementById('btn-sound')!.onclick = () => {
      const on = this.audio.toggle();
      document.getElementById('btn-sound')!.textContent = on ? '♪' : '✕';
    };
    document.getElementById('btn-dash')!.onclick = () => this.triggerDash();

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (this.phase === 'play' && (e.code === 'Space' || e.code === 'ShiftLeft')) {
        e.preventDefault();
        this.triggerDash();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    const joyBase = document.getElementById('joy-base')!;
    const joyKnob = document.getElementById('joy-knob')!;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.phase !== 'play') return;
      this.audio.startBgm();
      this.joyActive = true;
      this.joyPtrId = e.pointerId;
      this.joyOrigin = { x: e.clientX, y: e.clientY };
      this.joyVec = { x: 0, z: 0 };
      joyBase.style.left = `${e.clientX}px`;
      joyBase.style.top = `${e.clientY}px`;
      joyKnob.style.transform = 'translate(-50%, -50%)';
      joyBase.classList.remove('hidden');
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.joyActive || e.pointerId !== this.joyPtrId) return;
      const dx = e.clientX - this.joyOrigin.x;
      const dy = e.clientY - this.joyOrigin.y;
      const maxR = 46;
      const d = Math.hypot(dx, dy);
      const cl = Math.min(maxR, d);
      const nx = d > 2 ? (dx / d) * (cl / maxR) : 0;
      const nz = d > 2 ? (dy / d) * (cl / maxR) : 0;
      this.joyVec = { x: nx, z: nz };
      joyKnob.style.transform = `translate(calc(-50% + ${nx * maxR}px), calc(-50% + ${nz * maxR}px))`;
    });
    const endJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPtrId) return;
      this.joyActive = false;
      this.joyVec = { x: 0, z: 0 };
      joyBase.classList.add('hidden');
    };
    this.canvas.addEventListener('pointerup', endJoy);
    this.canvas.addEventListener('pointercancel', endJoy);
  }

  private openCodex() {
    const list = document.getElementById('codex-list')!;
    list.innerHTML = '';
    const all = [
      ...Object.values(WEAPONS).map((w) => ({ id: w.id, icon: w.icon, name: `${w.name} → ${w.evoName}`, origin: w.idiomOrigin })),
      ...Object.values(PASSIVES).map((p) => ({ id: p.id, icon: p.icon, name: p.name, origin: p.idiomOrigin })),
    ];
    for (const item of all) {
      const unlocked = this.save.unlockedIdioms.includes(item.id);
      const div = document.createElement('div');
      div.className = `codex-item${unlocked ? '' : ' locked'}`;
      div.innerHTML = `
        <div class="codex-title">
          <span>[${item.icon}] ${item.name}</span>
          <span>${unlocked ? '★ 已领悟' : '局内拾取解锁'}</span>
        </div>
        <div class="codex-origin">${item.origin}</div>
      `;
      list.appendChild(div);
    }
    document.getElementById('codex-overlay')!.classList.remove('hidden');
  }

  private renderTitle() {
    const h = HEROES[this.save.heroIdx % HEROES.length];
    document.getElementById('meta-pill')!.textContent =
      `🪙 ${this.save.coins} 磁币 · 最佳 ${this.fmtTime(this.save.bestTime)} · 最高 ${this.save.bestKills} 破敌`;

    const grid = document.getElementById('hero-grid')!;
    grid.innerHTML = '';
    HEROES.forEach((hero, i) => {
      const c = document.createElement('button');
      c.className = `hero-card${i === this.save.heroIdx ? ' active' : ''}`;
      c.innerHTML = `<div class="hc-name">${hero.name}</div><div class="hc-sub">${hero.title}</div>`;
      c.onclick = () => {
        this.save.heroIdx = i;
        writeSave(this.save);
        this.setupHeroVisual(i);
        this.audio.playGem();
        this.renderTitle();
      };
      grid.appendChild(c);
    });
    document.getElementById('hero-desc')!.textContent = `${h.era} · ${h.desc}`;
    document.getElementById('hero-story')!.textContent = h.story;

    const upRow = document.getElementById('up-row')!;
    upRow.innerHTML = '';
    const ups: { key: 'upMight' | 'upHp' | 'upSpeed'; label: string }[] = [
      { key: 'upMight', label: '武艺 +12%' },
      { key: 'upHp', label: '气血 +25' },
      { key: 'upSpeed', label: '轻功 +6%' },
    ];
    for (const u of ups) {
      const lv = this.save[u.key];
      const cost = 20 + lv * 20;
      const b = document.createElement('button');
      b.className = 'up-btn';
      b.disabled = lv >= 5 || this.save.coins < cost;
      b.textContent = lv >= 5 ? `${u.label} MAX` : `${u.label} Lv.${lv} (🪙${cost})`;
      b.onclick = () => {
        if (lv >= 5 || this.save.coins < cost) return;
        this.save.coins -= cost;
        this.save[u.key]++;
        writeSave(this.save);
        this.audio.playLevelUp(false);
        this.renderTitle();
      };
      upRow.appendChild(b);
    }
  }

  private clearWorld() {
    this.enemies.forEach((e) => this.worldRoot.remove(e.node));
    this.jars.forEach((j) => this.worldRoot.remove(j.node));
    this.pickups.forEach((p) => this.worldRoot.remove(p.mesh));
    this.projs.forEach((p) => this.worldRoot.remove(p.node));
    this.gems.forEach((g) => this.worldRoot.remove(g.mesh));
    this.telegraphs.forEach((t) => { this.fxRoot.remove(t.ring); this.fxRoot.remove(t.fill); });
    this.fxList.forEach((f) => this.fxRoot.remove(f.node));
    this.dmgPops.forEach((d) => d.el.remove());
    this.orbitBiyus.forEach((b) => this.orbitRoot.remove(b));
    this.enemies = []; this.jars = []; this.pickups = []; this.projs = []; this.gems = [];
    this.telegraphs = []; this.fxList = []; this.dmgPops = []; this.orbitBiyus = [];
  }

  private spawnTreasureJars() {
    const spots: [number, number][] = [
      [-9, -2], [9, -2], [-9, 10], [9, 10],
      [-18, 2], [18, 2], [0, 18], [0, -26],
    ];
    for (const [x, z] of spots) {
      const node = new THREE.Group();
      if (this.models['cixian/prop_meiping']) {
        const m = SkeletonUtils.clone(this.models['cixian/prop_meiping']);
        m.scale.setScalar(1.85);
        node.add(m);
      } else {
        node.add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.35, 1.3, 12), new THREE.MeshStandardMaterial({ color: 0xf5f0e6 })));
      }
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.75, 0.05, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xffd233, transparent: true, opacity: 0.78 })
      );
      halo.rotation.x = Math.PI * 0.5;
      halo.position.y = 0.08;
      node.add(halo);
      node.position.set(x, 0, z);
      this.worldRoot.add(node);
      this.jars.push({ node, x, z, hp: 18 });
    }
  }

  private spawnPickup(x: number, z: number, kind: 'heal' | 'magnet') {
    const g = new THREE.Group();
    const col = kind === 'heal' ? 0x20e070 : 0x38c8ff;
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, clearcoat: 1.0 })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = Math.PI * 0.5;
    g.add(core, ring);
    g.position.set(x, 0.6, z);
    this.worldRoot.add(g);
    this.pickups.push({ mesh: g, x, z, kind });
  }

  private startRun() {
    this.audio.startBgm();
    this.clearWorld();
    const h = HEROES[this.save.heroIdx % HEROES.length];
    this.setupHeroVisual(this.save.heroIdx);
    this.unlockIdiom(h.starter);

    this.px = 0; this.pz = 0;
    this.maxHp = h.hp + this.save.upHp * 25;
    this.hp = this.maxHp;
    this.invuln = 0;
    this.dashTimer = 0;
    this.dashCd = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = 18;
    this.runTime = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.runCoins = 0;
    this.nextBossTime = 55;
    this.spawnAccum = 0;

    this.wLv = { [h.starter]: 1 };
    this.pLv = {};
    this.wCd = { lanling: 0.15, biyu: 0, qishe: 0.35, weiwei: 0.35, huangliang: 0.45, jiuding: 0.5 };
    this.syncOrbitBiyus();
    this.spawnTreasureJars();

    this.phase = 'play';
    document.getElementById('title-overlay')!.classList.add('hidden');
    document.getElementById('codex-overlay')!.classList.add('hidden');
    document.getElementById('over-overlay')!.classList.add('hidden');
    document.getElementById('lvl-overlay')!.classList.add('hidden');
    document.getElementById('xp-bar-wrap')!.classList.remove('hidden');
    document.getElementById('hud-top')!.classList.remove('hidden');
    document.getElementById('btn-dash')!.classList.remove('hidden');
    document.getElementById('ctrl-tip')!.classList.remove('hidden');
    this.updateHUD();
    this.showBanner(`${h.name} · ${h.title}！击碎磁州梅瓶可爆补给！`, 1800);

    for (let i = 0; i < 10; i++) {
      this.spawnEnemy(false, 9.5 + Math.random() * 4.0);
    }
  }

  private returnToTitle() {
    this.phase = 'title';
    this.clearWorld();
    document.getElementById('xp-bar-wrap')!.classList.add('hidden');
    document.getElementById('hud-top')!.classList.add('hidden');
    document.getElementById('boss-wrap')!.classList.add('hidden');
    document.getElementById('combo-badge')!.classList.add('hidden');
    document.getElementById('btn-dash')!.classList.add('hidden');
    document.getElementById('ctrl-tip')!.classList.add('hidden');
    document.getElementById('lvl-overlay')!.classList.add('hidden');
    document.getElementById('over-overlay')!.classList.add('hidden');
    document.getElementById('title-overlay')!.classList.remove('hidden');
    this.renderTitle();
  }

  private fmtTime(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  private showBanner(txt: string, ms = 1200) {
    const el = document.getElementById('banner')!;
    el.textContent = txt;
    el.classList.remove('hidden');
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => el.classList.add('hidden'), ms);
  }

  private triggerDash() {
    if (this.phase !== 'play' || this.dashCd > 0) return;
    this.dashTimer = 0.24;
    this.dashCd = 1.55 / (1 + (this.pLv.maosui || 0) * 0.1);
    this.invuln = 0.36;
    this.audio.playDash();
    this.spawnRing(new THREE.Vector3(this.px, 0.2, this.pz), HEROES[this.save.heroIdx].aura, 3.2, 0.3);
    this.spawnSparks(new THREE.Vector3(this.px, 0.7, this.pz), 0xffe066, 14);
  }

  private mightMult(): number { return 1 + this.save.upMight * 0.12 + (this.pLv.fujing || 0) * 0.2; }
  private hasteMult(): number { return 1 + (this.pLv.maosui || 0) * 0.12; }
  private areaMult(): number { return 1 + (this.pLv.xuebu || 0) * 0.2; }
  private critChance(): number { return 0.15 + (this.pLv.hufu || 0) * 0.12; }

  // ==================== 100% Authentic MOTE 3D Cixian Enemies ====================
  private spawnEnemy(isBoss = false, customDist?: number) {
    const ang = Math.random() * Math.PI * 2;
    const dist = customDist ?? (isBoss ? 12.5 : 11.5 + Math.random() * 4.5);
    const ex = Math.max(-35, Math.min(35, this.px + Math.cos(ang) * dist));
    const ez = Math.max(-35, Math.min(35, this.pz + Math.sin(ang) * dist));

    const mins = this.runTime / 60;
    const scaleHp = 1 + mins * 0.95 + mins * mins * 0.28;

    let node = new THREE.Group();
    let hp = Math.round(18 * scaleHp);
    let speed = 3.35 + Math.min(2.2, mins * 0.3);
    let radius = 0.9;
    let dmg = 10;

    if (isBoss) {
      const bossSrc = this.models['cixian/boss_zhenmushou'];
      if (bossSrc) {
        const bm = SkeletonUtils.clone(bossSrc);
        bm.scale.setScalar(3.7);
        node.add(bm);
      } else {
        node = createToyBoss();
      }
      hp = Math.round(540 * scaleHp);
      speed = 2.7;
      radius = 2.0;
      dmg = 24;
      this.audio.playBossHorn();
      this.showBanner('♛ 湾漳大墓 · 北齐镇墓兽降临！快躲红圈！', 2400);
    } else {
      const r = Math.random();
      if (r < 0.38 && this.models['cixian/mob_chariot']) {
        const m = SkeletonUtils.clone(this.models['cixian/mob_chariot']);
        m.scale.setScalar(1.85);
        node.add(m);
        hp = Math.round(20 * scaleHp);
        speed = 3.95 + Math.min(1.6, mins * 0.25);
        radius = 0.92;
      } else if (r < 0.72 && this.models['cixian/mob_lion']) {
        const m = SkeletonUtils.clone(this.models['cixian/mob_lion']);
        m.scale.setScalar(1.75);
        node.add(m);
        hp = Math.round(26 * scaleHp);
        speed = 3.25;
        radius = 0.92;
      } else if (this.models['cixian/mob_qilin']) {
        const m = SkeletonUtils.clone(this.models['cixian/mob_qilin']);
        m.scale.setScalar(1.9);
        node.add(m);
        hp = Math.round(42 * scaleHp);
        speed = 2.65;
        radius = 1.02;
        dmg = 14;
      } else {
        node = createToySlime(0xff7b42);
      }
    }

    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.95, 16),
      new THREE.MeshBasicMaterial({ color: 0x1e2620, transparent: true, opacity: 0.24, depthWrite: false })
    );
    sh.rotation.x = -Math.PI * 0.5;
    sh.position.y = 0.02;
    node.add(sh);

    // Floating enemy mini HP bar (visible once damaged)
    let hpBar: THREE.Mesh | undefined;
    if (!isBoss) {
      hpBar = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 0.14),
        new THREE.MeshBasicMaterial({ color: 0xff3b47, side: THREE.DoubleSide })
      );
      hpBar.position.set(0, 2.35, 0);
      hpBar.visible = false;
      node.add(hpBar);
    }

    node.position.set(ex, 0.02, ez);
    this.worldRoot.add(node);

    this.enemies.push({
      node, hpBar, x: ex, z: ez, hp, maxHp: hp, speed, radius, dmg, isBoss,
      frozen: 0, flash: 0, slamCd: 3.4, hopPhase: Math.random() * Math.PI * 2,
    });
  }

  private damageEnemy(e: EnemyEnt, rawDmg: number, knockX = 0, knockZ = 0, forceCrit = false) {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    const crit = forceCrit || Math.random() < this.critChance();
    const dmg = Math.max(1, Math.round(rawDmg * this.mightMult() * (crit ? 2 : 1)));
    e.hp -= dmg;
    e.flash = 0.14;
    if (e.hpBar && e.hp > 0) {
      e.hpBar.visible = true;
      e.hpBar.scale.x = Math.max(0.05, e.hp / e.maxHp);
    }
    if (!e.isBoss) {
      e.x += knockX * 0.32;
      e.z += knockZ * 0.32;
    }

    this.spawnDmgPop(new THREE.Vector3(e.x, e.isBoss ? 3.2 : 1.75, e.z), crit ? `${dmg}!` : String(dmg), crit);
    this.audio.playHit(crit);

    if (e.hp <= 0) {
      this.enemies.splice(idx, 1);
      this.worldRoot.remove(e.node);
      this.kills++;
      this.combo++;
      this.comboTimer = 3.2;
      this.spawnSparks(new THREE.Vector3(e.x, 0.8, e.z), e.isBoss ? 0xffd233 : 0xff7b42, e.isBoss ? 28 : 11);
      this.spawnRing(new THREE.Vector3(e.x, 0.18, e.z), e.isBoss ? 0xffd233 : 0xffb838, e.isBoss ? 5.4 : 2.1, e.isBoss ? 0.48 : 0.28);

      if (e.isBoss) {
        this.shake = 0.9;
        this.runCoins += 50;
        this.save.coins += 50;
        writeSave(this.save);
        this.showBanner('♛ 镇服北齐镇墓兽 · 🪙+50磁币 + 国宝盲盒!', 2200);
        this.openLevelUp(true);
      } else {
        this.spawnGem(e.x, e.z, e.maxHp > 35 ? 10 : 5, false);
        if (Math.random() < 0.12) this.spawnGem(e.x + 0.4, e.z, 0, true);
      }
    }
  }

  private spawnGem(x: number, z: number, xp: number, isCoin: boolean) {
    const col = isCoin ? 0xffcc29 : xp >= 10 ? 0xd94cff : 0x20e0b0;
    const mat = new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0.4, roughness: 0.18, clearcoat: 1.0 });
    const mesh = new THREE.Mesh(this.gemGeo, mat);
    mesh.position.set(x, 0.46, z);
    this.worldRoot.add(mesh);
    this.gems.push({ mesh, x, z, xp, isCoin, magnet: false });
  }

  // ==================== 6 Idiom Weapons & Super Evolutions ====================
  private syncOrbitBiyus() {
    this.orbitBiyus.forEach((b) => this.orbitRoot.remove(b));
    this.orbitBiyus = [];
    const lv = this.wLv.biyu || 0;
    if (lv <= 0) return;
    const evo = lv >= 6;
    const count = evo ? 8 : lv + 1;
    for (let i = 0; i < count; i++) {
      const orb = createDroneMesh(evo);
      this.orbitRoot.add(orb);
      this.orbitBiyus.push(orb);
    }
  }

  private spawnDingDrop(x: number, z: number, rad: number, evo: boolean) {
    const src = this.models['cixian/prop_ding'];
    const node = new THREE.Group();
    if (src) {
      const m = SkeletonUtils.clone(src);
      m.scale.setScalar(evo ? 3.3 : 2.4);
      node.add(m);
    } else {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.9, 1.4, 12), new THREE.MeshStandardMaterial({ color: 0xf5b728, metalness: 0.7 }));
      node.add(cyl);
    }
    node.position.set(x, 9, z);
    this.fxRoot.add(node);
    this.fxList.push({
      node, life: 0.58, max: 0.58,
      update: (p) => {
        if (p < 0.35) {
          const t = p / 0.35;
          node.position.y = 9 * (1 - t * t);
        } else {
          node.position.y = 0;
          const fade = (p - 0.35) / 0.65;
          node.scale.setScalar(1 + fade * 0.15);
          if (fade > 0.75) node.visible = false;
        }
      },
    });
    this.spawnRing(new THREE.Vector3(x, 0.18, z), 0xf5b728, rad, 0.48);
  }

  private stepWeapons(dt: number) {
    const haste = this.hasteMult();
    const area = this.areaMult();

    // 1. 兰陵入阵 -> Glowing Crescent Slash Waves!
    const bLv = this.wLv.lanling || 0;
    if (bLv > 0) {
      this.wCd.lanling -= dt * haste;
      if (this.wCd.lanling <= 0 && (this.enemies.length > 0 || this.jars.length > 0)) {
        const evo = bLv >= 6;
        this.wCd.lanling = evo ? 0.32 : Math.max(0.42, 0.88 - bLv * 0.09);
        const nearest = this.nearestEnemy();
        const baseAng = nearest ? Math.atan2(nearest.z - this.pz, nearest.x - this.px) : this.faceAng - Math.PI * 0.5;
        const count = evo ? 5 : Math.min(4, Math.ceil(bLv / 2) + (bLv >= 4 ? 1 : 0));
        for (let i = 0; i < count; i++) {
          const a = baseAng + (i - (count - 1) * 0.5) * 0.22;
          const m = createCrescentSlashMesh(evo);
          m.position.set(this.px, 0.9, this.pz);
          m.rotation.y = -a;
          this.worldRoot.add(m);
          this.projs.push({
            node: m, x: this.px, z: this.pz,
            vx: Math.cos(a) * (evo ? 24 : 18.5), vz: Math.sin(a) * (evo ? 24 : 18.5),
            dmg: evo ? 36 : 15 + bLv * 5,
            pierce: evo ? 99 : 2 + Math.floor(bLv / 2),
            life: 1.4, kind: 'lanling', hitSet: new Set(),
          });
        }
      }
    }

    // 2. 完璧归赵 -> Orbiting Jade Rings
    const dLv = this.wLv.biyu || 0;
    if (dLv > 0 && this.orbitBiyus.length > 0) {
      const evo = dLv >= 6;
      const rad = (evo ? 3.8 : 2.7 + dLv * 0.2) * area;
      this.orbitRoot.rotation.y += dt * (evo ? 5.6 : 3.2 + dLv * 0.35) * haste;
      this.orbitBiyus.forEach((b, i) => {
        const a = (i / this.orbitBiyus.length) * Math.PI * 2;
        b.position.set(Math.cos(a) * rad, 0.9, Math.sin(a) * rad);
        b.rotation.y += dt * 4;
      });
      this.wCd.biyu -= dt;
      if (this.wCd.biyu <= 0) {
        this.wCd.biyu = evo ? 0.16 : 0.28;
        for (const e of [...this.enemies]) {
          const d = Math.hypot(e.x - this.px, e.z - this.pz);
          if (Math.abs(d - rad) < 1.2 + e.radius) {
            this.damageEnemy(e, evo ? 26 : 11 + dLv * 4, (e.x - this.px) / Math.max(0.1, d), (e.z - this.pz) / Math.max(0.1, d), false);
          }
        }
      }
    }

    // 3. 胡服骑射 -> Golden Sky Arrows
    const tLv = this.wLv.qishe || 0;
    if (tLv > 0) {
      this.wCd.qishe -= dt * haste;
      if (this.wCd.qishe <= 0 && this.enemies.length > 0) {
        const evo = tLv >= 6;
        this.wCd.qishe = evo ? 0.95 : Math.max(1.2, 2.1 - tLv * 0.18);
        const strikes = evo ? 6 : 1 + Math.ceil(tLv * 0.7);
        this.audio.playThunder();
        for (let i = 0; i < strikes && this.enemies.length > 0; i++) {
          const t = this.enemies[Math.floor(Math.random() * this.enemies.length)];
          this.spawnBeam(new THREE.Vector3(t.x, 14, t.z), new THREE.Vector3(t.x, 0.2, t.z), 0xff9f2e, evo ? 0.28 : 0.18, 0.34);
          this.spawnRing(new THREE.Vector3(t.x, 0.2, t.z), 0xff9f2e, (evo ? 3.5 : 2.3) * area, 0.36);
          const aoeR = (evo ? 3.2 : 2.1) * area;
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - t.x, e.z - t.z) <= aoeR + e.radius) {
              this.damageEnemy(e, evo ? 42 : 20 + tLv * 7, 0, 0, evo);
            }
          }
        }
      }
    }

    // 4. 围魏救赵 -> Exploding Fire Orbs
    const boLv = this.wLv.weiwei || 0;
    if (boLv > 0) {
      this.wCd.weiwei -= dt * haste;
      if (this.wCd.weiwei <= 0 && this.enemies.length > 0) {
        const evo = boLv >= 6;
        this.wCd.weiwei = evo ? 0.85 : Math.max(1.1, 1.85 - boLv * 0.15);
        const cnt = evo ? 3 : 1 + (boLv >= 3 ? 1 : 0);
        for (let i = 0; i < cnt; i++) {
          const t = this.enemies[Math.floor(Math.random() * this.enemies.length)];
          const a = Math.atan2(t.z - this.pz, t.x - this.px);
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(evo ? 0.56 : 0.42, 14, 14),
            new THREE.MeshPhysicalMaterial({ color: evo ? 0xffd233 : 0xff4769, emissive: 0xff3b5c, emissiveIntensity: 0.45, clearcoat: 1.0 })
          );
          orb.position.set(this.px, 0.85, this.pz);
          this.worldRoot.add(orb);
          this.projs.push({
            node: orb, x: this.px, z: this.pz,
            vx: Math.cos(a) * 13, vz: Math.sin(a) * 13,
            dmg: evo ? 52 : 22 + boLv * 8,
            pierce: 1, life: 1.5, kind: 'weiwei', hitSet: new Set(),
          });
        }
      }
    }

    // 5. 黄粱一梦 -> Frost Dream Nova
    const frLv = this.wLv.huangliang || 0;
    if (frLv > 0) {
      this.wCd.huangliang -= dt * haste;
      if (this.wCd.huangliang <= 0) {
        const evo = frLv >= 6;
        this.wCd.huangliang = evo ? 1.45 : Math.max(1.9, 2.95 - frLv * 0.22);
        const rad = (evo ? 7.2 : 4.2 + frLv * 0.5) * area;
        this.spawnRing(new THREE.Vector3(this.px, 0.2, this.pz), 0x38d0ff, rad, 0.45);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - this.px, e.z - this.pz) <= rad + e.radius) {
            e.frozen = evo ? 2.2 : 1.4;
            this.damageEnemy(e, evo ? 34 : 12 + frLv * 5, 0, 0, false);
          }
        }
      }
    }

    // 6. 一言九鼎 -> Descending 3D Nine-Dragon Bronze Ding
    const pLv = this.wLv.jiuding || 0;
    if (pLv > 0) {
      this.wCd.jiuding -= dt * haste;
      if (this.wCd.jiuding <= 0 && this.enemies.length > 0) {
        const evo = pLv >= 6;
        this.wCd.jiuding = evo ? 1.45 : Math.max(1.9, 2.9 - pLv * 0.2);
        const hits = evo ? 2 : 1;
        for (let h = 0; h < hits; h++) {
          const t = this.enemies[Math.floor(Math.random() * this.enemies.length)];
          const rad = (evo ? 4.5 : 2.9 + pLv * 0.3) * area;
          this.spawnDingDrop(t.x, t.z, rad, evo);
          this.shake = Math.min(0.65, this.shake + 0.3);
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - t.x, e.z - t.z) <= rad + e.radius) {
              this.damageEnemy(e, evo ? 58 : 25 + pLv * 9, 0, 0, false);
            }
          }
        }
      }
    }
  }

  private nearestEnemy(): EnemyEnt | null {
    let best: EnemyEnt | null = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      const d = (e.x - this.px) ** 2 + (e.z - this.pz) ** 2;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  // ==================== Level Up & Idiom Story Draft ====================
  private openLevelUp(isBossChest = false) {
    this.phase = 'levelup';
    const options: { isEvo: boolean; icon: string; title: string; badge: string; origin: string; desc: string; apply: () => void }[] = [];

    for (const w of Object.values(WEAPONS)) {
      const lv = this.wLv[w.id] || 0;
      const pairLv = this.pLv[w.evoPair] || 0;
      if (lv === 5 && pairLv >= 1) {
        options.push({
          isEvo: true, icon: w.icon, title: `★ 成语超武 · ${w.evoName}`, badge: '超武!',
          origin: w.idiomOrigin,
          desc: w.evoDesc,
          apply: () => {
            this.wLv[w.id] = 6;
            if (w.id === 'biyu') this.syncOrbitBiyus();
            this.audio.playLevelUp(true);
            this.showBanner(`★ 成语超武觉醒：${w.evoName}!`, 1800);
          },
        });
      }
    }

    const pool: typeof options = [];
    for (const w of Object.values(WEAPONS)) {
      const lv = this.wLv[w.id] || 0;
      if (lv < 5) {
        pool.push({
          isEvo: false, icon: w.icon, title: w.name, badge: lv === 0 ? '新成语绝学' : `Lv.${lv + 1}`,
          origin: w.idiomOrigin,
          desc: `${w.desc}（满级+${PASSIVES[w.evoPair].name}→${w.evoName}）`,
          apply: () => {
            this.wLv[w.id] = lv + 1;
            this.unlockIdiom(w.id);
            if (w.id === 'biyu') this.syncOrbitBiyus();
          },
        });
      }
    }
    for (const p of Object.values(PASSIVES)) {
      const lv = this.pLv[p.id] || 0;
      if (lv < 5) {
        pool.push({
          isEvo: false, icon: p.icon, title: p.name, badge: lv === 0 ? '新成语心法' : `Lv.${lv + 1}`,
          origin: p.idiomOrigin,
          desc: p.desc,
          apply: () => {
            this.pLv[p.id] = lv + 1;
            this.unlockIdiom(p.id);
            if (p.id === 'zhibing') { this.maxHp += 30; this.hp = Math.min(this.maxHp, this.hp + 45); }
          },
        });
      }
    }

    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    while (options.length < 3 && pool.length > 0) options.push(pool.shift()!);
    if (options.length === 0) {
      options.push({
        isEvo: false, icon: '★', title: '磁州大补给', badge: '满级奖励',
        origin: '【磁县 · 古城嘉奖】',
        desc: '回复 50% 气血并收获 🪙 +20 磁币!',
        apply: () => { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.5); this.runCoins += 20; this.save.coins += 20; writeSave(this.save); },
      });
    }

    this.audio.playLevelUp(options.some((o) => o.isEvo));
    document.getElementById('lvl-kicker')!.textContent = isBossChest
      ? '♛ 国宝盲盒 · 择一成语神通 ♛'
      : `★ 悟道升级 Lv.${this.level} · 择一成语绝学 ★`;
    const box = document.getElementById('lvl-cards')!;
    box.innerHTML = '';
    for (const opt of options.slice(0, 3)) {
      const b = document.createElement('button');
      b.className = `choice-btn${opt.isEvo ? ' evo' : ''}`;
      b.innerHTML = `
        <div class="ch-head"><span>[${opt.icon}] ${opt.title}</span><span>${opt.badge}</span></div>
        <div class="ch-origin">${opt.origin}</div>
        <div class="ch-desc">${opt.desc}</div>
      `;
      b.onclick = () => {
        opt.apply();
        document.getElementById('lvl-overlay')!.classList.add('hidden');
        this.phase = 'play';
        this.updateHUD();
      };
      box.appendChild(b);
    }
    document.getElementById('lvl-overlay')!.classList.remove('hidden');
  }

  private triggerGameOver() {
    this.phase = 'over';
    const bonus = Math.floor(this.kills * 0.4 + this.runTime * 0.25);
    this.runCoins += bonus;
    this.save.coins += bonus;
    if (this.runTime > this.save.bestTime) this.save.bestTime = this.runTime;
    if (this.kills > this.save.bestKills) this.save.bestKills = this.kills;
    writeSave(this.save);

    document.getElementById('over-time')!.textContent = this.fmtTime(this.runTime);
    document.getElementById('over-sub')!.textContent = `达到 Lv.${this.level} · 破敌 ${this.kills} · 已悟 ${this.save.unlockedIdioms.length}/12 条成语`;
    document.getElementById('over-stones')!.textContent = `本局收获 🪙 +${this.runCoins} 磁币（可永久提升武艺）`;
    document.getElementById('over-overlay')!.classList.remove('hidden');
  }

  // ==================== VFX Helpers ====================
  private spawnSparks(pos: THREE.Vector3, colorHex: number, count = 10) {
    const grp = new THREE.Group();
    grp.position.copy(pos);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
    const vels: THREE.Vector3[] = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, mat);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 5.2;
      vels.push(new THREE.Vector3(Math.cos(a) * spd, 2.5 + Math.random() * 4.5, Math.sin(a) * spd));
      grp.add(m);
    }
    this.fxRoot.add(grp);
    this.fxList.push({
      node: grp, life: 0.38, max: 0.38,
      update: (p, dt) => {
        grp.children.forEach((c, idx) => {
          vels[idx].y -= 15 * dt;
          c.position.addScaledVector(vels[idx], dt);
          c.scale.setScalar(Math.max(0.05, 1 - p));
        });
        mat.opacity = 1 - p;
      },
    });
  }

  private spawnRing(pos: THREE.Vector3, colorHex: number, maxR = 2.5, life = 0.34) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 32), mat);
    mesh.rotation.x = Math.PI * 0.5;
    mesh.position.copy(pos);
    mesh.scale.setScalar(0.2);
    this.fxRoot.add(mesh);
    this.fxList.push({
      node: mesh, life, max: life,
      update: (p) => {
        const r = 0.2 + (maxR - 0.2) * (1 - Math.pow(1 - p, 2));
        mesh.scale.set(r, r, 1);
        mat.opacity = 1 - p;
      },
    });
  }

  private spawnBeam(p1: THREE.Vector3, p2: THREE.Vector3, colorHex: number, radius = 0.2, life = 0.3) {
    const diff = new THREE.Vector3().subVectors(p2, p1);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, diff.length(), 8), mat);
    mesh.position.addVectors(p1, p2).multiplyScalar(0.5);
    this.fxRoot.add(mesh);
    this.fxList.push({
      node: mesh, life, max: life,
      update: (p) => {
        const sc = Math.max(0.05, 1 - p);
        mesh.scale.set(sc, 1, sc);
        mat.opacity = 1 - p;
      },
    });
  }

  private spawnDmgPop(pos: THREE.Vector3, text: string, crit: boolean) {
    if (this.dmgPops.length > 36) {
      const old = this.dmgPops.shift()!;
      old.el.remove();
    }
    const el = document.createElement('div');
    el.className = `dmg-pop${crit ? ' crit' : ''}`;
    el.textContent = text;
    this.dmgLayer.appendChild(el);
    this.dmgPops.push({ el, pos: pos.clone(), life: crit ? 0.58 : 0.42, max: crit ? 0.58 : 0.42 });
  }

  private spawnBossTelegraph(x: number, z: number, r: number) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.1, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xff2e58, transparent: true, opacity: 0.95 })
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(x, 0.12, z);
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(r, 32),
      new THREE.MeshBasicMaterial({ color: 0xff2e58, transparent: true, opacity: 0.28, depthWrite: false })
    );
    fill.rotation.x = -Math.PI * 0.5;
    fill.position.set(x, 0.08, z);
    fill.scale.setScalar(0.05);
    this.fxRoot.add(ring, fill);
    this.telegraphs.push({ ring, fill, x, z, r, life: 1.15, max: 1.15 });
  }

  private updateHUD() {
    document.getElementById('xp-fill')!.style.width = `${Math.min(100, (this.xp / this.xpNext) * 100)}%`;
    document.getElementById('xp-lbl')!.textContent = `Lv.${this.level} · 悟道 ${Math.floor(this.xp)}/${this.xpNext}`;
    document.getElementById('hp-fill')!.style.width = `${Math.max(0, (this.hp / this.maxHp) * 100)}%`;
    document.getElementById('hp-lbl')!.textContent = `${Math.ceil(this.hp)} / ${this.maxHp}`;
    document.getElementById('lbl-timer')!.textContent = this.fmtTime(this.runTime);
    document.getElementById('lbl-kills')!.textContent = `★ ${this.kills} 破敌 · 🪙 ${this.runCoins} 磁币`;

    const cb = document.getElementById('combo-badge')!;
    if (this.combo >= 3 && this.phase === 'play') {
      cb.classList.remove('hidden');
      document.getElementById('combo-num')!.textContent = String(this.combo);
    } else {
      cb.classList.add('hidden');
    }

    const strip = document.getElementById('build-strip')!;
    strip.innerHTML = '';
    for (const [k, lv] of Object.entries(this.wLv)) {
      const w = WEAPONS[k as WeaponId];
      const tag = document.createElement('span');
      tag.className = `b-tag${(lv || 0) >= 6 ? ' evo' : ''}`;
      tag.textContent = (lv || 0) >= 6 ? `★${w.evoName}` : `${w.icon}${lv}`;
      strip.appendChild(tag);
    }

    const boss = this.enemies.find((e) => e.isBoss);
    const bw = document.getElementById('boss-wrap')!;
    if (boss && this.phase === 'play') {
      bw.classList.remove('hidden');
      document.getElementById('boss-fill')!.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      document.getElementById('boss-lbl')!.textContent = `♛ 湾漳大墓·北齐镇墓兽  ${Math.ceil(boss.hp)} / ${boss.maxHp}`;
    } else {
      bw.classList.add('hidden');
    }
  }

  private stepCityAtmosphere(dt: number) {
    if (!this.city) return;
    for (const p of this.city.petals) {
      p.mesh.position.x += (p.vx + Math.sin(this.elapsed * 2 + p.phase) * 0.4) * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 1.6;
      p.mesh.rotation.y += dt * 2.1;
      if (p.mesh.position.y < 0.2) {
        p.mesh.position.set(this.px + (Math.random() - 0.5) * 34, 7.5 + Math.random() * 3, this.pz + (Math.random() - 0.5) * 34);
      }
    }
    const pulse = 0.2 + Math.sin(this.elapsed * 3.2) * 0.06;
    for (const gl of this.city.lanternGlows) {
      (gl.material as THREE.MeshBasicMaterial).opacity = pulse;
    }
  }

  // ==================== Main Loop ====================
  private loop(ts: number) {
    const dt = Math.min((ts - this.lastTs) / 1000, 0.033);
    this.lastTs = ts;
    this.elapsed += dt;
    this.groundMat.uniforms.uTime.value = this.elapsed;
    this.stepCityAtmosphere(dt);

    if (this.phase === 'play') {
      this.stepPlay(dt);
    } else if (this.phase === 'title') {
      this.heroGroup.position.set(0, 0, 0);
      this.heroModelWrap.rotation.set(0, Math.sin(this.elapsed * 0.85) * 0.38, 0);
      const breathe = 1 + Math.sin(this.elapsed * 3.6) * 0.035;
      this.heroModelWrap.scale.set(1 / Math.sqrt(breathe), breathe, 1 / Math.sqrt(breathe));
      this.heroModelWrap.position.y = Math.max(0, Math.sin(this.elapsed * 3.6)) * 0.08;
      this.camera.position.set(Math.sin(this.elapsed * 0.22) * 2.4, 3.0, 6.2);
      this.camera.lookAt(0, 1.35, -2.0);
    }

    this.renderer.render(this.scene, this.camera);
    this.projectDmgPops(dt);
    requestAnimationFrame((t) => this.loop(t));
  }

  private stepPlay(dt: number) {
    this.runTime += dt;
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    document.getElementById('dash-cd')!.style.height = `${Math.min(100, (this.dashCd / 1.55) * 100)}%`;

    let mx = this.joyVec.x;
    let mz = this.joyVec.z;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) mz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    const len = Math.hypot(mx, mz);
    if (len > 0.05) {
      mx /= len; mz /= len;
      this.dashDir = { x: mx, z: mz };
      this.faceAng = Math.atan2(mx, mz);
    }

    const baseSpd = HEROES[this.save.heroIdx % HEROES.length].speed * (1 + this.save.upSpeed * 0.06 + (this.pLv.maosui || 0) * 0.1);
    const moving = len > 0.05 || this.dashTimer > 0;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.px += this.dashDir.x * baseSpd * 2.85 * dt;
      this.pz += this.dashDir.z * baseSpd * 2.85 * dt;
    } else if (len > 0.05) {
      this.px += mx * baseSpd * dt;
      this.pz += mz * baseSpd * dt;
    }

    // Keep player inside Cixian Ancient City walls (±36m) + push smoothly around Drum Tower/Pillars/Trees
    this.px = Math.max(-36, Math.min(36, this.px));
    this.pz = Math.max(-36, Math.min(36, this.pz));
    if (this.city) {
      for (const ob of this.city.obstacles) {
        const dx = this.px - ob.x;
        const dz = this.pz - ob.z;
        const d = Math.hypot(dx, dz);
        const minR = ob.r + 0.65;
        if (d < minR && d > 0.01) {
          this.px = ob.x + (dx / d) * minR;
          this.pz = ob.z + (dz / d) * minR;
        }
      }
    }

    this.heroGroup.position.set(this.px, 0, this.pz);
    this.heroModelWrap.rotation.y = this.faceAng;
    if (this.dashTimer > 0) {
      this.heroModelWrap.rotation.z = 0;
      this.heroModelWrap.rotation.x = 0.42;
      this.heroModelWrap.scale.set(0.86, 1.24, 0.86);
      this.heroModelWrap.position.y = 0.45;
    } else if (moving) {
      const hop = Math.abs(Math.sin(this.elapsed * 14));
      this.heroModelWrap.position.y = hop * 0.34;
      this.heroModelWrap.rotation.z = Math.sin(this.elapsed * 14) * 0.14;
      this.heroModelWrap.rotation.x = 0.12;
      const sy = 0.92 + hop * 0.18;
      const sxz = 1 / Math.sqrt(sy);
      this.heroModelWrap.scale.set(sxz, sy, sxz);
      this.stepDustCd -= dt;
      if (this.stepDustCd <= 0) {
        this.stepDustCd = 0.18;
        this.spawnSparks(new THREE.Vector3(this.px, 0.15, this.pz), 0xfff0d4, 2);
      }
    } else {
      const br = 1 + Math.sin(this.elapsed * 4) * 0.04;
      this.heroModelWrap.position.y = 0;
      this.heroModelWrap.rotation.z = 0;
      this.heroModelWrap.rotation.x = 0;
      this.heroModelWrap.scale.set(1 / Math.sqrt(br), br, 1 / Math.sqrt(br));
    }
    this.heroRing.rotation.z = this.elapsed * 1.8;

    this.groundMat.uniforms.uCenter.value.set(this.px, this.pz);
    let shakeX = 0, shakeZ = 0;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 3.5);
      const m = this.shake * this.shake * 0.55;
      shakeX = (Math.random() * 2 - 1) * m;
      shakeZ = (Math.random() * 2 - 1) * m;
    }
    this.camera.position.set(this.px + shakeX, 13.8, this.pz + 11.2 + shakeZ);
    this.camera.lookAt(this.px, 0.85, this.pz);

    const spawnRate = Math.min(5.6, 2.35 + this.runTime * 0.042);
    this.spawnAccum += dt * spawnRate;
    while (this.spawnAccum >= 1) {
      this.spawnAccum -= 1;
      if (this.enemies.length < 75) this.spawnEnemy(false);
    }
    if (this.runTime >= this.nextBossTime) {
      this.nextBossTime += 70;
      this.spawnEnemy(true);
    }

    this.stepWeapons(dt);

    // Projectiles vs Enemies + Smashable Cizhou Porcelain Jars
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.node.position.set(p.x, 0.88, p.z);
      if (p.life <= 0) {
        this.worldRoot.remove(p.node);
        this.projs.splice(i, 1);
        continue;
      }

      // Check Smashable Porcelain Jars!
      for (let j = this.jars.length - 1; j >= 0; j--) {
        const jar = this.jars[j];
        if (Math.hypot(jar.x - p.x, jar.z - p.z) < 1.15) {
          jar.hp -= p.dmg;
          this.spawnSparks(new THREE.Vector3(jar.x, 0.8, jar.z), 0xffffff, 8);
          if (jar.hp <= 0) {
            this.worldRoot.remove(jar.node);
            this.jars.splice(j, 1);
            this.audio.playLevelUp(false);
            this.spawnRing(new THREE.Vector3(jar.x, 0.2, jar.z), 0xffd233, 2.6, 0.35);
            this.spawnGem(jar.x, jar.z, 0, true);
            this.spawnPickup(jar.x + 0.5, jar.z, Math.random() < 0.55 ? 'heal' : 'magnet');
          }
        }
      }

      let dead = false;
      for (const e of [...this.enemies]) {
        if (p.hitSet.has(e)) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) < e.radius + 0.72) {
          p.hitSet.add(e);
          if (p.kind === 'weiwei') {
            const rad = 3.4 * this.areaMult();
            this.spawnRing(new THREE.Vector3(p.x, 0.2, p.z), 0xff4769, rad, 0.4);
            this.spawnSparks(new THREE.Vector3(p.x, 0.6, p.z), 0xffcc29, 14);
            for (const other of [...this.enemies]) {
              if (Math.hypot(other.x - p.x, other.z - p.z) <= rad + other.radius) {
                this.damageEnemy(other, p.dmg, 0, 0, false);
              }
            }
            dead = true;
            break;
          } else {
            const nLen = Math.max(0.1, Math.hypot(p.vx, p.vz));
            this.damageEnemy(e, p.dmg, p.vx / nLen, p.vz / nLen, false);
            p.pierce--;
            if (p.pierce <= 0) { dead = true; break; }
          }
        }
      }
      if (dead) {
        this.worldRoot.remove(p.node);
        this.projs.splice(i, 1);
      }
    }

    // Pickups (Heal Bun & Full-Map Magnet Scroll)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.mesh.rotation.y += dt * 3;
      pk.mesh.position.y = 0.6 + Math.sin(this.elapsed * 5 + i) * 0.14;
      if (Math.hypot(pk.x - this.px, pk.z - this.pz) < 1.35) {
        this.worldRoot.remove(pk.mesh);
        this.pickups.splice(i, 1);
        this.audio.playLevelUp(false);
        if (pk.kind === 'heal') {
          this.hp = Math.min(this.maxHp, this.hp + 45);
          this.showBanner('🥟 磁州鲜肉包 · 气血 +45!', 1100);
        } else {
          this.gems.forEach((g) => { g.magnet = true; });
          this.showBanner('📜 聚灵卷轴 · 全城经验一键狂吸!', 1300);
        }
      }
    }

    // Update Enemies
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const d = Math.max(0.05, Math.hypot(dx, dz));
      const spdMult = e.frozen > 0 ? 0.35 : 1.0;
      if (e.frozen > 0) e.frozen = Math.max(0, e.frozen - dt);
      e.x += (dx / d) * e.speed * spdMult * dt;
      e.z += (dz / d) * e.speed * spdMult * dt;

      for (let j = i + 1; j < Math.min(this.enemies.length, i + 10); j++) {
        const o = this.enemies[j];
        const sx = e.x - o.x;
        const sz = e.z - o.z;
        const sd = Math.hypot(sx, sz);
        const minD = e.radius + o.radius;
        if (sd < minD && sd > 0.01) {
          const push = (minD - sd) * 0.35;
          e.x += (sx / sd) * push;
          e.z += (sz / sd) * push;
          o.x -= (sx / sd) * push;
          o.z -= (sz / sd) * push;
        }
      }

      const hop = Math.abs(Math.sin(this.elapsed * 7.5 + e.hopPhase));
      e.node.position.set(e.x, 0.02 + hop * (e.isBoss ? 0.35 : 0.22), e.z);
      e.node.rotation.y = Math.atan2(dx, dz);
      if (e.hpBar && e.hpBar.visible) e.hpBar.lookAt(this.camera.position);
      const hitBump = e.flash > 0 ? 1.16 : 1.0;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
      const sy = (0.9 + hop * 0.2) * hitBump;
      const sxz = (1 / Math.sqrt(0.9 + hop * 0.2)) * hitBump;
      e.node.scale.set(sxz, sy, sxz);

      if (e.isBoss) {
        e.slamCd -= dt;
        if (e.slamCd <= 0) {
          e.slamCd = 4.2;
          this.spawnBossTelegraph(this.px, this.pz, 3.6);
        }
      }

      if (d < e.radius + 0.65 && this.invuln <= 0) {
        this.hp -= e.dmg;
        this.invuln = 0.55;
        this.shake = 0.7;
        this.spawnSparks(new THREE.Vector3(this.px, 0.8, this.pz), 0xff4769, 12);
        if (this.hp <= 0) {
          this.hp = 0;
          this.updateHUD();
          this.triggerGameOver();
          return;
        }
      }
    }

    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.life -= dt;
      const p = 1 - Math.max(0, t.life / t.max);
      t.fill.scale.setScalar(Math.max(0.05, p));
      if (t.life <= 0) {
        this.fxRoot.remove(t.ring);
        this.fxRoot.remove(t.fill);
        this.telegraphs.splice(i, 1);
        this.spawnRing(new THREE.Vector3(t.x, 0.25, t.z), 0xff2e58, t.r * 1.15, 0.4);
        this.shake = Math.min(0.85, this.shake + 0.45);
        if (Math.hypot(this.px - t.x, this.pz - t.z) < t.r && this.invuln <= 0) {
          this.hp -= 28;
          this.invuln = 0.65;
          if (this.hp <= 0) { this.hp = 0; this.updateHUD(); this.triggerGameOver(); return; }
        }
      }
    }

    const magR = 3.8 * (1 + (this.pLv.jiangxiang || 0) * 0.35);
    const xpMult = 1 + (this.pLv.jiangxiang || 0) * 0.15;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = this.px - g.x;
      const dz = this.pz - g.z;
      const d = Math.hypot(dx, dz);
      if (d < magR) g.magnet = true;
      if (g.magnet) {
        g.x += (dx / Math.max(0.05, d)) * 18 * dt;
        g.z += (dz / Math.max(0.05, d)) * 18 * dt;
      }
      g.mesh.position.set(g.x, 0.46 + Math.sin(this.elapsed * 5 + i) * 0.12, g.z);
      g.mesh.rotation.y += dt * 3.2;
      if (d < 0.95) {
        this.worldRoot.remove(g.mesh);
        this.gems.splice(i, 1);
        this.audio.playGem();
        if (g.isCoin) {
          this.runCoins += 3;
          this.save.coins += 3;
        } else {
          this.xp += g.xp * xpMult;
          if (this.xp >= this.xpNext) {
            this.xp -= this.xpNext;
            this.level++;
            this.xpNext = Math.round(18 + this.level * 12 + this.level * this.level * 1.8);
            this.updateHUD();
            this.openLevelUp(false);
            return;
          }
        }
      }
    }

    for (let i = this.fxList.length - 1; i >= 0; i--) {
      const f = this.fxList[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.fxRoot.remove(f.node);
        this.fxList.splice(i, 1);
      } else {
        f.update(1 - f.life / f.max, dt);
      }
    }

    this.updateHUD();
  }

  private projectDmgPops(dt: number) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = this.dmgPops.length - 1; i >= 0; i--) {
      const d = this.dmgPops[i];
      d.life -= dt;
      if (d.life <= 0) {
        d.el.remove();
        this.dmgPops.splice(i, 1);
      } else {
        d.pos.y += dt * 2.2;
        const v = d.pos.clone().project(this.camera);
        d.el.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
        d.el.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
        d.el.style.opacity = String(Math.min(1, (d.life / d.max) * 1.5));
      }
    }
  }
}

new CixianIdiomGame().init();
