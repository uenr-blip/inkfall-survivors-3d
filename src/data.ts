export type WeaponId = 'boomerang' | 'drone' | 'tesla' | 'boba' | 'frost' | 'paw';
export type PassiveId = 'sneakers' | 'magnet' | 'crit' | 'milk' | 'power' | 'scope';

export interface HeroDef {
  id: number;
  name: string;
  title: string;
  model: string;
  yaw: number;
  starter: WeaponId;
  hp: number;
  speed: number;
  aura: number;
  accent: string;
  desc: string;
}

export const HEROES: HeroDef[] = [
  {
    id: 0,
    name: '柴犬剑客',
    title: '元气疾风',
    model: 'toy_hero_shiba',
    yaw: -Math.PI * 0.5,
    starter: 'boomerang',
    hp: 120,
    speed: 6.7,
    aura: 0xff7b42,
    accent: '#ff7b42',
    desc: '初始武器【回旋光镖】· 高速灵巧全能王',
  },
  {
    id: 1,
    name: '黑猫忍者',
    title: '霓虹影刃',
    model: 'toy_hero_cat',
    yaw: -Math.PI * 0.5,
    starter: 'tesla',
    hp: 110,
    speed: 6.9,
    aura: 0xe64cff,
    accent: '#e64cff',
    desc: '初始武器【电磁雷塔】· 高暴击闪电清场',
  },
  {
    id: 2,
    name: '机甲熊',
    title: '重装炮手',
    model: 'toy_hero_bear',
    yaw: -Math.PI * 0.5,
    starter: 'boba',
    hp: 155,
    speed: 6.0,
    aura: 0x26d8ff,
    accent: '#26d8ff',
    desc: '初始武器【爆裂泡泡弹】· 超厚血量范围轰炸',
  },
];

export interface WeaponDef {
  id: WeaponId;
  icon: string;
  name: string;
  desc: string;
  evoPair: PassiveId;
  evoName: string;
  evoDesc: string;
  color: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  boomerang: {
    id: 'boomerang', icon: '镖', name: '回旋光镖',
    desc: '自动齐射高能光镖，穿透一排淘气怪',
    evoPair: 'sneakers', evoName: '幻影飞镖阵',
    evoDesc: '【超武】五连光镖极速狂飙，全屏穿透收割！',
    color: 0xff7b42,
  },
  drone: {
    id: 'drone', icon: '机', name: '环绕无人机',
    desc: '可爱迷你无人机绕身高速旋转撞飞怪物',
    evoPair: 'magnet', evoName: '量子光刃盾',
    evoDesc: '【超武】8 台炽金量子无人机高速绞杀，近身即灭！',
    color: 0xffd233,
  },
  tesla: {
    id: 'tesla', icon: '电', name: '电磁雷塔',
    desc: '随机召唤霓虹电弧劈碎怪堆',
    evoPair: 'crit', evoName: '超载电磁炮',
    evoDesc: '【超武】六道超载电磁雷暴，必出双倍暴击！',
    color: 0xd94cff,
  },
  boba: {
    id: 'boba', icon: '炮', name: '爆裂泡泡弹',
    desc: '抛射高弹糖果炸弹，炸出大范围冲击波',
    evoPair: 'milk', evoName: '彩虹核爆弹',
    evoDesc: '【超武】三连发巨型彩虹炸弹，全屏炸翻天！',
    color: 0xff4c78,
  },
  frost: {
    id: 'frost', icon: '冰', name: '急冻冰霜波',
    desc: '周期性释放薄荷冰环，冻结并减速怪潮',
    evoPair: 'scope', evoName: '绝对零度环',
    evoDesc: '【超武】360° 超大范围极寒冻爆，全场变冰雕！',
    color: 0x3be8ff,
  },
  paw: {
    id: 'paw', icon: '爪', name: '天降巨爪锤',
    desc: '在怪群头顶砸落巨型玩具重锤震碎地面',
    evoPair: 'power', evoName: '泰坦巨爪锤',
    evoDesc: '【超武】双重泰坦金锤连环砸地，毁天灭地！',
    color: 0xffb82e,
  },
};

export interface PassiveDef {
  id: PassiveId;
  icon: string;
  name: string;
  desc: string;
}

export const PASSIVES: Record<PassiveId, PassiveDef> = {
  sneakers: { id: 'sneakers', icon: '鞋', name: '涡轮潮鞋', desc: '移速 +10%，全武器攻速 +12%（合成幻影飞镖阵）' },
  magnet: { id: 'magnet', icon: '磁', name: '超级吸铁石', desc: '吸珠范围 +35%，经验 +15%（合成量子光刃盾）' },
  crit: { id: 'crit', icon: '镜', name: '暴击护目镜', desc: '暴击率 +12%，暴伤 2×（合成超载电磁炮）' },
  milk: { id: 'milk', icon: '奶', name: '元气能量饮', desc: '血量上限 +30 并回血（合成彩虹核爆弹）' },
  power: { id: 'power', icon: '拳', name: '超能电池', desc: '全武器伤害 +20%（合成泰坦巨爪锤）' },
  scope: { id: 'scope', icon: '扩', name: '广角增幅器', desc: '全技能范围 +20%（合成绝对零度环）' },
};

export interface MetaSave {
  coins: number;
  heroIdx: number;
  bestTime: number;
  bestKills: number;
  upMight: number;
  upHp: number;
  upSpeed: number;
}

const SAVE_KEY = 'paw_squad_survivors_v1';

export function loadSave(): MetaSave {
  try {
    const r = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      coins: Number(r.coins) || 0,
      heroIdx: Number(r.heroIdx) || 0,
      bestTime: Number(r.bestTime) || 0,
      bestKills: Number(r.bestKills) || 0,
      upMight: Number(r.upMight) || 0,
      upHp: Number(r.upHp) || 0,
      upSpeed: Number(r.upSpeed) || 0,
    };
  } catch {
    return { coins: 0, heroIdx: 0, bestTime: 0, bestKills: 0, upMight: 0, upHp: 0, upSpeed: 0 };
  }
}

export function writeSave(s: MetaSave) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
