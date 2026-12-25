import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import './style.css';
import { createToyPlazaMaterial } from './groundShader';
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
import {
  createBoomerangMesh,
  createDroneMesh,
  createToyBoss,
  createToyBot,
  createToyGolem,
  createToySlime,
} from './toyEntities';

interface EnemyEnt {
  node: THREE.Group;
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

interface ProjEnt {
  node: THREE.Object3D;
  x: number; z: number;
  vx: number; vz: number;
  dmg: number;
  pierce: number;
  life: number;
  kind: 'boomerang' | 'boba';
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

const HERO_MODELS = ['toy_hero_shiba', 'toy_hero_cat', 'toy_hero_bear'];
const SLIME_COLORS = [0x3be8a0, 0x3cc8ff, 0xffb838, 0xff6b9d];

class PawSquadGame {
  private canvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
  private dmgLayer = document.getElementById('dmg-layer')!;
  private audio = new ToyAudio();
  private save: MetaSave = loadSave();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private groundMat = createToyPlazaMaterial();
  private groundMesh!: THREE.Mesh;

  private models: Record<string, THREE.Object3D> = {};
  private modelClips: Record<string, THREE.AnimationClip[]> = {};
  private heroMixer: THREE.AnimationMixer | null = null;
  private heroAction: THREE.AnimationAction | null = null;

  private worldRoot = new THREE.Group();
  private fxRoot = new THREE.Group();
  private heroGroup = new THREE.Group();
  private heroModelWrap = new THREE.Group();
  private orbitRoot = new THREE.Group();
  private heroRing!: THREE.Mesh;
  private heroShadow!: THREE.Mesh;

  private gemGeo = new THREE.OctahedronGeometry(0.26, 0);
  private sparkGeo = new THREE.SphereGeometry(0.14, 8, 8);

  // Run state
  private phase: 'title' | 'play' | 'levelup' | 'over' = 'title';
  private px = 0;
  private pz = 0;
  private faceAng = 0;
  private hp = 120;
  private maxHp = 120;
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
  private runCoins = 0;
  private nextBossTime = 55;
  private spawnAccum = 0;

  private wLv: Partial<Record<WeaponId, number>> = {};
  private pLv: Partial<Record<PassiveId, number>> = {};
  private wCd: Record<WeaponId, number> = { boomerang: 0, drone: 0, tesla: 0, boba: 0, frost: 0, paw: 0 };

  private enemies: EnemyEnt[] = [];
  private projs: ProjEnt[] = [];
  private gems: GemEnt[] = [];
  private telegraphs: TelegraphEnt[] = [];
  private fxList: FxEnt[] = [];
  private dmgPops: DmgPop[] = [];
  private orbitDrones: THREE.Object3D[] = [];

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
    await this.loadModels();
    this.setupHeroVisual(this.save.heroIdx);
    this.renderTitle();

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
    this.scene.background = new THREE.Color(0xc8e4dc);

    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.5, 110);
    this.camera.position.set(0, 14.5, 11.2);
    this.camera.lookAt(0, 0.8, 0);

    // Bright Pop-Mart Toy Studio Daylight Lighting (crisp, joyful, zero darkness!)
    const hemi = new THREE.HemisphereLight(0xffffff, 0xb8d4c8, 1.35);
    const sun = new THREE.DirectionalLight(0xfff9ec, 2.05);
    sun.position.set(12, 24, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const rim = new THREE.DirectionalLight(0x88e6ff, 0.85);
    rim.position.set(-14, 12, -10);
    this.scene.add(hemi, sun, rim, this.worldRoot, this.fxRoot);

    this.groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), this.groundMat);
    this.groundMesh.rotation.x = -Math.PI * 0.5;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // Crisp contact shadow + bright toy aura ring beneath hero
    this.heroShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 24),
      new THREE.MeshBasicMaterial({ color: 0x1e3038, transparent: true, opacity: 0.24, depthWrite: false })
    );
    this.heroShadow.rotation.x = -Math.PI * 0.5;
    this.heroShadow.position.y = 0.03;

    this.heroRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.065, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0xff7b42, transparent: true, opacity: 0.9 })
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
      HERO_MODELS.map(async (k) => {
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
          if (gltf.animations && gltf.animations.length > 0) {
            this.modelClips[k] = gltf.animations;
          }
        } catch (err) {
          console.warn('Hero model fallback:', k, err);
        }
      })
    );
  }

  private setupHeroVisual(heroIdx: number) {
    while (this.heroModelWrap.children.length > 0) this.heroModelWrap.remove(this.heroModelWrap.children[0]);
    this.heroMixer = null;
    this.heroAction = null;

    const h = HEROES[heroIdx % HEROES.length];
    const src = this.models[h.model];
    let m: THREE.Object3D;
    if (src) {
      m = SkeletonUtils.clone(src);
      m.scale.setScalar(2.35);
      m.rotation.y = h.yaw;
      const clips = this.modelClips[h.model];
      if (clips && clips.length > 0) {
        this.heroMixer = new THREE.AnimationMixer(m);
        this.heroAction = this.heroMixer.clipAction(clips[0]);
        this.heroAction.play();
      }
    } else {
      m = createToySlime(h.aura);
      m.scale.setScalar(1.4);
    }
    this.heroModelWrap.add(m);
    (this.heroRing.material as THREE.MeshBasicMaterial).color.setHex(h.aura);
  }

  private bindUI() {
    document.getElementById('btn-start')!.onclick = () => this.startRun();
    document.getElementById('btn-retry')!.onclick = () => this.startRun();
    document.getElementById('btn-home')!.onclick = () => this.returnToTitle();
    document.getElementById('btn-over-home')!.onclick = () => this.returnToTitle();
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

  private renderTitle() {
    document.getElementById('meta-pill')!.textContent =
      `🪙 ${this.save.coins} 潮币 · 最佳存活 ${this.fmtTime(this.save.bestTime)} · 最高 ${this.save.bestKills} 击败`;

    const grid = document.getElementById('hero-grid')!;
    grid.innerHTML = '';
    HEROES.forEach((h, i) => {
      const c = document.createElement('button');
      c.className = `hero-card${i === this.save.heroIdx ? ' active' : ''}`;
      c.innerHTML = `<div class="hc-name">${h.name}</div><div class="hc-sub">${h.title}</div>`;
      c.onclick = () => {
        this.save.heroIdx = i;
        writeSave(this.save);
        this.setupHeroVisual(i);
        this.audio.playGem();
        this.renderTitle();
      };
      grid.appendChild(c);
    });
    document.getElementById('hero-desc')!.textContent = HEROES[this.save.heroIdx].desc;

    const upRow = document.getElementById('up-row')!;
    upRow.innerHTML = '';
    const ups: { key: 'upMight' | 'upHp' | 'upSpeed'; label: string }[] = [
      { key: 'upMight', label: '火力 +12%' },
      { key: 'upHp', label: '血量 +25' },
      { key: 'upSpeed', label: '移速 +6%' },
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
    this.projs.forEach((p) => this.worldRoot.remove(p.node));
    this.gems.forEach((g) => this.worldRoot.remove(g.mesh));
    this.telegraphs.forEach((t) => { this.fxRoot.remove(t.ring); this.fxRoot.remove(t.fill); });
    this.fxList.forEach((f) => this.fxRoot.remove(f.node));
    this.dmgPops.forEach((d) => d.el.remove());
    this.orbitDrones.forEach((b) => this.orbitRoot.remove(b));
    this.enemies = []; this.projs = []; this.gems = []; this.telegraphs = [];
    this.fxList = []; this.dmgPops = []; this.orbitDrones = [];
  }

  private startRun() {
    this.audio.startBgm();
    this.clearWorld();
    const h = HEROES[this.save.heroIdx];
    this.setupHeroVisual(this.save.heroIdx);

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
    this.runCoins = 0;
    this.nextBossTime = 55;
    this.spawnAccum = 0;

    this.wLv = { [h.starter]: 1 };
    this.pLv = {};
    this.wCd = { boomerang: 0.15, drone: 0, tesla: 0.35, boba: 0.35, frost: 0.45, paw: 0.5 };
    this.syncOrbitDrones();

    this.phase = 'play';
    document.getElementById('title-overlay')!.classList.add('hidden');
    document.getElementById('over-overlay')!.classList.add('hidden');
    document.getElementById('lvl-overlay')!.classList.add('hidden');
    document.getElementById('xp-bar-wrap')!.classList.remove('hidden');
    document.getElementById('hud-top')!.classList.remove('hidden');
    document.getElementById('btn-dash')!.classList.remove('hidden');
    document.getElementById('ctrl-tip')!.classList.remove('hidden');
    this.updateHUD();
    this.showBanner('萌爪出击 · 史莱姆大军来啦!', 1400);

    for (let i = 0; i < 10; i++) {
      this.spawnEnemy(false, 9.2 + Math.random() * 3.8);
    }
  }

  private returnToTitle() {
    this.phase = 'title';
    this.clearWorld();
    document.getElementById('xp-bar-wrap')!.classList.add('hidden');
    document.getElementById('hud-top')!.classList.add('hidden');
    document.getElementById('boss-wrap')!.classList.add('hidden');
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
    this.dashCd = 1.55 / (1 + (this.pLv.sneakers || 0) * 0.1);
    this.invuln = 0.36;
    this.audio.playDash();
    this.spawnRing(new THREE.Vector3(this.px, 0.2, this.pz), HEROES[this.save.heroIdx].aura, 3.0, 0.3);
    this.spawnSparks(new THREE.Vector3(this.px, 0.7, this.pz), 0xffffff, 12);
  }

  private mightMult(): number { return 1 + this.save.upMight * 0.12 + (this.pLv.power || 0) * 0.2; }
  private hasteMult(): number { return 1 + (this.pLv.sneakers || 0) * 0.12; }
  private areaMult(): number { return 1 + (this.pLv.scope || 0) * 0.2; }
  private critChance(): number { return 0.14 + (this.pLv.crit || 0) * 0.12; }

  // ==================== Pop-Mart Toy Enemies & Boss ====================
  private spawnEnemy(isBoss = false, customDist?: number) {
    const ang = Math.random() * Math.PI * 2;
    const dist = customDist ?? (isBoss ? 12 : 11.5 + Math.random() * 4.0);
    const ex = this.px + Math.cos(ang) * dist;
    const ez = this.pz + Math.sin(ang) * dist;

    const mins = this.runTime / 60;
    const scaleHp = 1 + mins * 0.95 + mins * mins * 0.28;

    let node: THREE.Group;
    let hp = Math.round(16 * scaleHp);
    let speed = 3.25 + Math.min(2.2, mins * 0.3);
    let radius = 0.8;
    let dmg = 10;

    if (isBoss) {
      node = createToyBoss();
      hp = Math.round(480 * scaleHp);
      speed = 2.7;
      radius = 1.85;
      dmg = 24;
      this.audio.playBossHorn();
      this.showBanner('♛ 巨型果冻魔王降临 · 快躲红圈!', 2200);
    } else {
      const r = Math.random();
      if (r < 0.34 && this.runTime > 6) {
        node = createToyBot();
        hp = Math.round(24 * scaleHp);
        speed = 3.85;
      } else if (r < 0.56 && this.runTime > 15) {
        node = createToyGolem();
        hp = Math.round(44 * scaleHp);
        speed = 2.4;
        radius = 1.0;
        dmg = 15;
      } else {
        const col = SLIME_COLORS[Math.floor(Math.random() * SLIME_COLORS.length)];
        node = createToySlime(col);
      }
    }

    // Soft contact shadow under each toy enemy
    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.95, 16),
      new THREE.MeshBasicMaterial({ color: 0x1e3038, transparent: true, opacity: 0.22, depthWrite: false })
    );
    sh.rotation.x = -Math.PI * 0.5;
    sh.position.y = 0.02;
    node.add(sh);

    node.position.set(ex, 0.02, ez);
    this.worldRoot.add(node);

    this.enemies.push({
      node, x: ex, z: ez, hp, maxHp: hp, speed, radius, dmg, isBoss,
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
    if (!e.isBoss) {
      e.x += knockX * 0.3;
      e.z += knockZ * 0.3;
    }

    this.spawnDmgPop(new THREE.Vector3(e.x, e.isBoss ? 2.9 : 1.55, e.z), crit ? `${dmg}!` : String(dmg), crit);
    this.audio.playHit(crit);

    if (e.hp <= 0) {
      this.enemies.splice(idx, 1);
      this.worldRoot.remove(e.node);
      this.kills++;
      this.spawnSparks(new THREE.Vector3(e.x, 0.75, e.z), e.isBoss ? 0xffd233 : 0xff7b42, e.isBoss ? 28 : 10);
      this.spawnRing(new THREE.Vector3(e.x, 0.18, e.z), e.isBoss ? 0xffd233 : 0x26d8ff, e.isBoss ? 5.2 : 1.9, e.isBoss ? 0.48 : 0.26);

      if (e.isBoss) {
        this.shake = 0.9;
        this.runCoins += 45;
        this.save.coins += 45;
        writeSave(this.save);
        this.showBanner('♛ 击败大魔王 · 🪙+45潮币 + 超级盲盒!', 2200);
        this.openLevelUp(true);
      } else {
        this.spawnGem(e.x, e.z, e.maxHp > 35 ? 10 : 5, false);
        if (Math.random() < 0.1) this.spawnGem(e.x + 0.4, e.z, 0, true);
      }
    }
  }

  private spawnGem(x: number, z: number, xp: number, isCoin: boolean) {
    const col = isCoin ? 0xffcc29 : xp >= 10 ? 0xd94cff : 0x20e0b0;
    const mat = new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.18, clearcoat: 1.0 });
    const mesh = new THREE.Mesh(this.gemGeo, mat);
    mesh.position.set(x, 0.44, z);
    this.worldRoot.add(mesh);
    this.gems.push({ mesh, x, z, xp, isCoin, magnet: false });
  }

  // ==================== 6 Toy Weapons & Super Evolutions ====================
  private syncOrbitDrones() {
    this.orbitDrones.forEach((b) => this.orbitRoot.remove(b));
    this.orbitDrones = [];
    const lv = this.wLv.drone || 0;
    if (lv <= 0) return;
    const evo = lv >= 6;
    const count = evo ? 8 : lv + 1;
    for (let i = 0; i < count; i++) {
      const dr = createDroneMesh(evo);
      this.orbitRoot.add(dr);
      this.orbitDrones.push(dr);
    }
  }

  private stepWeapons(dt: number) {
    const haste = this.hasteMult();
    const area = this.areaMult();

    // 1. 回旋光镖 -> 超武【幻影飞镖阵】
    const bLv = this.wLv.boomerang || 0;
    if (bLv > 0) {
      this.wCd.boomerang -= dt * haste;
      if (this.wCd.boomerang <= 0 && this.enemies.length > 0) {
        const evo = bLv >= 6;
        this.wCd.boomerang = evo ? 0.34 : Math.max(0.45, 0.92 - bLv * 0.09);
        const nearest = this.nearestEnemy();
        if (nearest) {
          const baseAng = Math.atan2(nearest.z - this.pz, nearest.x - this.px);
          const count = evo ? 5 : Math.min(4, Math.ceil(bLv / 2) + (bLv >= 4 ? 1 : 0));
          for (let i = 0; i < count; i++) {
            const a = baseAng + (i - (count - 1) * 0.5) * 0.2;
            const m = createBoomerangMesh(evo);
            m.position.set(this.px, 0.85, this.pz);
            this.worldRoot.add(m);
            this.projs.push({
              node: m, x: this.px, z: this.pz,
              vx: Math.cos(a) * (evo ? 24 : 18), vz: Math.sin(a) * (evo ? 24 : 18),
              dmg: evo ? 32 : 13 + bLv * 5,
              pierce: evo ? 99 : 1 + Math.floor(bLv / 2),
              life: 1.45, kind: 'boomerang', hitSet: new Set(),
            });
          }
        }
      }
    }

    // 2. 环绕无人机 -> 超武【量子光刃盾】
    const dLv = this.wLv.drone || 0;
    if (dLv > 0 && this.orbitDrones.length > 0) {
      const evo = dLv >= 6;
      const rad = (evo ? 3.8 : 2.7 + dLv * 0.2) * area;
      this.orbitRoot.rotation.y += dt * (evo ? 5.6 : 3.2 + dLv * 0.35) * haste;
      this.orbitDrones.forEach((b, i) => {
        const a = (i / this.orbitDrones.length) * Math.PI * 2;
        b.position.set(Math.cos(a) * rad, 0.9, Math.sin(a) * rad);
        b.rotation.y += dt * 4;
      });
      this.wCd.drone -= dt;
      if (this.wCd.drone <= 0) {
        this.wCd.drone = evo ? 0.16 : 0.28;
        for (const e of [...this.enemies]) {
          const d = Math.hypot(e.x - this.px, e.z - this.pz);
          if (Math.abs(d - rad) < 1.15 + e.radius) {
            this.damageEnemy(e, evo ? 26 : 10 + dLv * 4, (e.x - this.px) / Math.max(0.1, d), (e.z - this.pz) / Math.max(0.1, d), false);
          }
        }
      }
    }

    // 3. 电磁雷塔 -> 超武【超载电磁炮】
    const tLv = this.wLv.tesla || 0;
    if (tLv > 0) {
      this.wCd.tesla -= dt * haste;
      if (this.wCd.tesla <= 0 && this.enemies.length > 0) {
        const evo = tLv >= 6;
        this.wCd.tesla = evo ? 0.95 : Math.max(1.2, 2.15 - tLv * 0.18);
        const strikes = evo ? 6 : 1 + Math.ceil(tLv * 0.7);
        this.audio.playThunder();
        for (let i = 0; i < strikes && this.enemies.length > 0; i++) {
          const t = this.enemies[Math.floor(Math.random() * this.enemies.length)];
          this.spawnBeam(new THREE.Vector3(t.x, 14, t.z), new THREE.Vector3(t.x, 0.2, t.z), 0xd94cff, evo ? 0.28 : 0.18, 0.34);
          this.spawnRing(new THREE.Vector3(t.x, 0.2, t.z), 0xd94cff, (evo ? 3.4 : 2.2) * area, 0.36);
          const aoeR = (evo ? 3.2 : 2.0) * area;
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - t.x, e.z - t.z) <= aoeR + e.radius) {
              this.damageEnemy(e, evo ? 42 : 20 + tLv * 7, 0, 0, evo);
            }
          }
        }
      }
    }

    // 4. 爆裂泡泡弹 -> 超武【彩虹核爆弹】
    const boLv = this.wLv.boba || 0;
    if (boLv > 0) {
      this.wCd.boba -= dt * haste;
      if (this.wCd.boba <= 0 && this.enemies.length > 0) {
        const evo = boLv >= 6;
        this.wCd.boba = evo ? 0.85 : Math.max(1.1, 1.9 - boLv * 0.15);
        const cnt = evo ? 3 : 1 + (boLv >= 3 ? 1 : 0);
        for (let i = 0; i < cnt; i++) {
          const t = this.enemies[Math.floor(Math.random() * this.enemies.length)];
          const a = Math.atan2(t.z - this.pz, t.x - this.px);
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(evo ? 0.56 : 0.4, 14, 14),
            new THREE.MeshPhysicalMaterial({ color: evo ? 0xffd233 : 0xff4c78, emissive: 0xff3b5c, emissiveIntensity: 0.4, clearcoat: 1.0 })
          );
          orb.position.set(this.px, 0.85, this.pz);
          this.worldRoot.add(orb);
          this.projs.push({
            node: orb, x: this.px, z: this.pz,
            vx: Math.cos(a) * 12.5, vz: Math.sin(a) * 12.5,
            dmg: evo ? 52 : 22 + boLv * 8,
            pierce: 1, life: 1.5, kind: 'boba', hitSet: new Set(),
          });
        }
      }
    }

    // 5. 急冻冰霜波 -> 超武【绝对零度环】
    const frLv = this.wLv.frost || 0;
    if (frLv > 0) {
      this.wCd.frost -= dt * haste;
      if (this.wCd.frost <= 0) {
        const evo = frLv >= 6;
        this.wCd.frost = evo ? 1.45 : Math.max(1.9, 3.0 - frLv * 0.22);
        const rad = (evo ? 7.2 : 4.2 + frLv * 0.5) * area;
        this.spawnRing(new THREE.Vector3(this.px, 0.2, this.pz), 0x3be8ff, rad, 0.45);
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - this.px, e.z - this.pz) <= rad + e.radius) {
            e.frozen = evo ? 2.2 : 1.4;
            this.damageEnemy(e, evo ? 34 : 12 + frLv * 5, 0, 0, false);
          }
        }
      }
    }

    // 6. 天降巨爪锤 -> 超武【泰坦巨爪锤】
    const pLv = this.wLv.paw || 0;
    if (pLv > 0) {
      this.wCd.paw -= dt * haste;
      if (this.wCd.paw <= 0 && this.enemies.length > 0) {
        const evo = pLv >= 6;
        this.wCd.paw = evo ? 1.35 : Math.max(1.8, 2.85 - pLv * 0.2);
        const hits = evo ? 2 : 1;
        for (let h = 0; h < hits; h++) {
          const t = this.enemies[Math.floor(Math.random() * this.enemies.length)];
          const rad = (evo ? 4.4 : 2.8 + pLv * 0.3) * area;
          this.spawnRing(new THREE.Vector3(t.x, 0.18, t.z), 0xffb82e, rad, 0.45);
          this.shake = Math.min(0.6, this.shake + 0.26);
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - t.x, e.z - t.z) <= rad + e.radius) {
              this.damageEnemy(e, evo ? 56 : 24 + pLv * 9, 0, 0, false);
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

  // ==================== Level Up & Super-Weapon Draft ====================
  private openLevelUp(isBossChest = false) {
    this.phase = 'levelup';
    const options: { isEvo: boolean; icon: string; title: string; badge: string; desc: string; apply: () => void }[] = [];

    for (const w of Object.values(WEAPONS)) {
      const lv = this.wLv[w.id] || 0;
      const pairLv = this.pLv[w.evoPair] || 0;
      if (lv === 5 && pairLv >= 1) {
        options.push({
          isEvo: true, icon: w.icon, title: `★ 超武进化 · ${w.evoName}`, badge: '超武!',
          desc: w.evoDesc,
          apply: () => {
            this.wLv[w.id] = 6;
            if (w.id === 'drone') this.syncOrbitDrones();
            this.audio.playLevelUp(true);
            this.showBanner(`★ 超武觉醒：${w.evoName}!`, 1800);
          },
        });
      }
    }

    const pool: typeof options = [];
    for (const w of Object.values(WEAPONS)) {
      const lv = this.wLv[w.id] || 0;
      if (lv < 5) {
        pool.push({
          isEvo: false, icon: w.icon, title: w.name, badge: lv === 0 ? '新装备' : `Lv.${lv + 1}`,
          desc: `${w.desc}（满级+${PASSIVES[w.evoPair].name}→${w.evoName}）`,
          apply: () => {
            this.wLv[w.id] = lv + 1;
            if (w.id === 'drone') this.syncOrbitDrones();
          },
        });
      }
    }
    for (const p of Object.values(PASSIVES)) {
      const lv = this.pLv[p.id] || 0;
      if (lv < 5) {
        pool.push({
          isEvo: false, icon: p.icon, title: p.name, badge: lv === 0 ? '新配件' : `Lv.${lv + 1}`,
          desc: p.desc,
          apply: () => {
            this.pLv[p.id] = lv + 1;
            if (p.id === 'milk') { this.maxHp += 30; this.hp = Math.min(this.maxHp, this.hp + 45); }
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
        isEvo: false, icon: '★', title: '满级大补给', badge: '奖励',
        desc: '回复 50% 血量并收获 🪙 +20 潮币!',
        apply: () => { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.5); this.runCoins += 20; this.save.coins += 20; writeSave(this.save); },
      });
    }

    this.audio.playLevelUp(options.some((o) => o.isEvo));
    document.getElementById('lvl-kicker')!.textContent = isBossChest
      ? '♛ 超级盲盒 · 择一强力神装 ♛'
      : `★ 等级提升 Lv.${this.level} · 三选一 ★`;
    const box = document.getElementById('lvl-cards')!;
    box.innerHTML = '';
    for (const opt of options.slice(0, 3)) {
      const b = document.createElement('button');
      b.className = `choice-btn${opt.isEvo ? ' evo' : ''}`;
      b.innerHTML = `<div class="ch-head"><span>[${opt.icon}] ${opt.title}</span><span>${opt.badge}</span></div><div class="ch-desc">${opt.desc}</div>`;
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
    document.getElementById('over-sub')!.textContent = `达到 Lv.${this.level} · 击败 ${this.kills} 只淘气怪`;
    document.getElementById('over-stones')!.textContent = `本局收获 🪙 +${this.runCoins} 潮币（可永久升级属性）`;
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
    document.getElementById('xp-lbl')!.textContent = `Lv.${this.level} · 经验 ${Math.floor(this.xp)}/${this.xpNext}`;
    document.getElementById('hp-fill')!.style.width = `${Math.max(0, (this.hp / this.maxHp) * 100)}%`;
    document.getElementById('hp-lbl')!.textContent = `${Math.ceil(this.hp)} / ${this.maxHp}`;
    document.getElementById('lbl-timer')!.textContent = this.fmtTime(this.runTime);
    document.getElementById('lbl-kills')!.textContent = `★ ${this.kills} 击败 · 🪙 ${this.runCoins} 潮币`;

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
      document.getElementById('boss-lbl')!.textContent = `♛ 巨型果冻魔王  ${Math.ceil(boss.hp)} / ${boss.maxHp}`;
    } else {
      bw.classList.add('hidden');
    }
  }

  // ==================== Main Loop ====================
  private loop(ts: number) {
    const dt = Math.min((ts - this.lastTs) / 1000, 0.033);
    this.lastTs = ts;
    this.elapsed += dt;
    this.groundMat.uniforms.uTime.value = this.elapsed;

    if (this.phase === 'play') {
      this.stepPlay(dt);
    } else if (this.phase === 'title') {
      this.heroGroup.position.set(0, 0, 0);
      this.heroModelWrap.rotation.set(0, Math.sin(this.elapsed * 0.9) * 0.45, 0);
      const breathe = 1 + Math.sin(this.elapsed * 3.6) * 0.035;
      this.heroModelWrap.scale.set(1 / Math.sqrt(breathe), breathe, 1 / Math.sqrt(breathe));
      this.heroModelWrap.position.y = Math.max(0, Math.sin(this.elapsed * 3.6)) * 0.08;
      if (this.heroMixer) this.heroMixer.update(dt * 0.4);
      this.camera.position.set(Math.sin(this.elapsed * 0.25) * 2.2, 2.7, 5.2);
      this.camera.lookAt(0, 1.05, 0);
    }

    this.renderer.render(this.scene, this.camera);
    this.projectDmgPops(dt);
    requestAnimationFrame((t) => this.loop(t));
  }

  private stepPlay(dt: number) {
    this.runTime += dt;
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - dt);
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

    const baseSpd = HEROES[this.save.heroIdx].speed * (1 + this.save.upSpeed * 0.06 + (this.pLv.sneakers || 0) * 0.1);
    const moving = len > 0.05 || this.dashTimer > 0;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.px += this.dashDir.x * baseSpd * 2.85 * dt;
      this.pz += this.dashDir.z * baseSpd * 2.85 * dt;
    } else if (len > 0.05) {
      this.px += mx * baseSpd * dt;
      this.pz += mz * baseSpd * dt;
    }

    // Supercell / Brawl-Stars Q-Bounce Run Waddle + Squash & Stretch + Optional Skeletal Mixer
    this.heroGroup.position.set(this.px, 0, this.pz);
    this.heroModelWrap.rotation.y = this.faceAng;
    if (this.heroMixer) {
      this.heroMixer.update(moving ? dt * 1.4 : dt * 0.35);
    }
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
        this.spawnSparks(new THREE.Vector3(this.px, 0.15, this.pz), 0xffffff, 2);
      }
    } else {
      const br = 1 + Math.sin(this.elapsed * 4) * 0.04;
      this.heroModelWrap.position.y = 0;
      this.heroModelWrap.rotation.z = 0;
      this.heroModelWrap.rotation.x = 0;
      this.heroModelWrap.scale.set(1 / Math.sqrt(br), br, 1 / Math.sqrt(br));
    }
    this.heroRing.rotation.z = this.elapsed * 1.8;

    this.groundMesh.position.set(this.px, 0, this.pz);
    this.groundMat.uniforms.uCenter.value.set(this.px, this.pz);
    let shakeX = 0, shakeZ = 0;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 3.5);
      const m = this.shake * this.shake * 0.55;
      shakeX = (Math.random() * 2 - 1) * m;
      shakeZ = (Math.random() * 2 - 1) * m;
    }
    this.camera.position.set(this.px + shakeX, 13.6, this.pz + 10.6 + shakeZ);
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

    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.node.position.set(p.x, 0.85, p.z);
      if (p.kind === 'boomerang') p.node.rotation.y += dt * 16;
      if (p.life <= 0) {
        this.worldRoot.remove(p.node);
        this.projs.splice(i, 1);
        continue;
      }
      let dead = false;
      for (const e of [...this.enemies]) {
        if (p.hitSet.has(e)) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) < e.radius + 0.6) {
          p.hitSet.add(e);
          if (p.kind === 'boba') {
            const rad = 3.3 * this.areaMult();
            this.spawnRing(new THREE.Vector3(p.x, 0.2, p.z), 0xff4c78, rad, 0.4);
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

      // Bouncy jelly squash-and-stretch hop!
      const hop = Math.abs(Math.sin(this.elapsed * 7.5 + e.hopPhase));
      e.node.position.set(e.x, 0.02 + hop * (e.isBoss ? 0.35 : 0.25), e.z);
      e.node.rotation.y = Math.atan2(dx, dz);
      const hitBump = e.flash > 0 ? 1.18 : 1.0;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
      const sy = (0.88 + hop * 0.24) * hitBump;
      const sxz = (1 / Math.sqrt(0.88 + hop * 0.24)) * hitBump;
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

    const magR = 3.5 * (1 + (this.pLv.magnet || 0) * 0.35);
    const xpMult = 1 + (this.pLv.magnet || 0) * 0.15;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = this.px - g.x;
      const dz = this.pz - g.z;
      const d = Math.hypot(dx, dz);
      if (d < magR) g.magnet = true;
      if (g.magnet) {
        g.x += (dx / Math.max(0.05, d)) * 17 * dt;
        g.z += (dz / Math.max(0.05, d)) * 17 * dt;
      }
      g.mesh.position.set(g.x, 0.44 + Math.sin(this.elapsed * 5 + i) * 0.12, g.z);
      g.mesh.rotation.y += dt * 3.2;
      if (d < 0.9) {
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

new PawSquadGame().init();
