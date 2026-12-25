export type WeaponId = 'sword' | 'orbit' | 'thunder' | 'lotus' | 'frost' | 'seal';
export type PassiveId = 'haste' | 'magnet' | 'crit' | 'vitality' | 'might' | 'area';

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
  desc: string;
}

export const HEROES: HeroDef[] = [
  { id: 0, name: '青莲剑仙', title: '御剑无双', model: 'hero_sword_immortal', yaw: Math.PI * 0.5, starter: 'sword', hp: 120, speed: 6.4, aura: 0x3cd8ff, desc: '初始武器【青莲飞剑】· 敏捷高移速' },
  { id: 1, name: '赤焰刀尊', title: '业火焚天', model: 'hero_flame_lord', yaw: Math.PI, starter: 'lotus', hp: 150, speed: 5.9, aura: 0xff4e36, desc: '初始武器【赤莲火轮】· 高血高爆发' },
  { id: 2, name: '九霄雷修', title: '紫霄神罚', model: 'hero_thunder_daoist', yaw: Math.PI, starter: 'thunder', hp: 115, speed: 6.2, aura: 0xc26bff, desc: '初始武器【九霄天雷】· 范围雷击清屏' },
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
  sword: { id: 'sword', icon: '剑', name: '青莲飞剑', desc: '自动齐射穿透飞剑斩杀近敌', evoPair: 'haste', evoName: '万剑归宗', evoDesc: '【超武】五剑扇形极速连射，穿透一切妖魔！', color: 0x3cd8ff },
  orbit: { id: 'orbit', icon: '阵', name: '太极环剑', desc: '多柄飞剑贴身旋转绞杀妖潮', evoPair: 'magnet', evoName: '诛仙剑阵', evoDesc: '【超武】8 柄炽金巨剑高速狂旋，近身即灭！', color: 0xffe066 },
  thunder: { id: 'thunder', icon: '雷', name: '九霄天雷', desc: '天降紫霄雷柱劈碎密集妖群', evoPair: 'crit', evoName: '紫霄神罚', evoDesc: '【超武】连环天雷风暴，必触发双倍暴击！', color: 0xc26bff },
  lotus: { id: 'lotus', icon: '火', name: '赤莲火轮', desc: '抛射爆裂红莲，炸出灼烧范围伤', evoPair: 'vitality', evoName: '红莲业火', evoDesc: '【超武】双发巨型业火连环爆，焚尽八荒！', color: 0xff522e },
  frost: { id: 'frost', icon: '冰', name: '玄冰剑气', desc: '释放寒霜震波减速并冻伤群妖', evoPair: 'area', evoName: '极寒领域', evoDesc: '【超武】360° 极寒冰环高频爆裂，冰封全场！', color: 0x6ef2ff },
  seal: { id: 'seal', icon: '印', name: '八卦镇印', desc: '在妖群脚下砸落巨型金印震伤', evoPair: 'might', evoName: '混元天印', evoDesc: '【超武】双重混元震地金印，毁天灭地！', color: 0xf7cf68 },
};

export interface PassiveDef {
  id: PassiveId;
  icon: string;
  name: string;
  desc: string;
}

export const PASSIVES: Record<PassiveId, PassiveDef> = {
  haste: { id: 'haste', icon: '💨', name: '疾风步', desc: '移速 +10%，全武器攻速 +12%（可合成万剑归宗）' },
  magnet: { id: 'magnet', icon: '🧲', name: '聚灵玉', desc: '吸珠范围 +35%，经验 +15%（可合成诛仙剑阵）' },
  crit: { id: 'crit', icon: '✧', name: '暴击心法', desc: '暴击率 +12%，暴伤 2×（可合成紫霄神罚）' },
  vitality: { id: 'vitality', icon: '♥', name: '炼体神功', desc: '气血上限 +30 并回血（可合成红莲业火）' },
  might: { id: 'might', icon: '▲', name: '重剑无锋', desc: '全武器伤害 +20%（可合成混元天印）' },
  area: { id: 'area', icon: '◎', name: '灵脉扩张', desc: '全技能范围 +20%（可合成极寒领域）' },
};

export interface MetaSave {
  stones: number;
  heroIdx: number;
  bestTime: number;
  bestKills: number;
  upMight: number;
  upHp: number;
  upSpeed: number;
}

const SAVE_KEY = 'inkfall_survivors_save_v1';

export function loadSave(): MetaSave {
  try {
    const r = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      stones: Number(r.stones) || 0,
      heroIdx: Number(r.heroIdx) || 0,
      bestTime: Number(r.bestTime) || 0,
      bestKills: Number(r.bestKills) || 0,
      upMight: Number(r.upMight) || 0,
      upHp: Number(r.upHp) || 0,
      upSpeed: Number(r.upSpeed) || 0,
    };
  } catch {
    return { stones: 0, heroIdx: 0, bestTime: 0, bestKills: 0, upMight: 0, upHp: 0, upSpeed: 0 };
  }
}

export function writeSave(s: MetaSave) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
