export type WeaponId = 'lanling' | 'biyu' | 'qishe' | 'weiwei' | 'huangliang' | 'jiuding';
export type PassiveId = 'maosui' | 'jiangxiang' | 'hufu' | 'zhibing' | 'xuebu' | 'fujing';

export interface HeroDef {
  id: number;
  name: string;
  title: string;
  era: string;
  model: string;
  yaw: number;
  starter: WeaponId;
  hp: number;
  speed: number;
  aura: number;
  desc: string;
  story: string;
}

export const HEROES: HeroDef[] = [
  {
    id: 0,
    name: '兰陵王',
    title: '捧面入阵',
    era: '磁县 · 北齐',
    model: 'cixian/hero_lanling',
    yaw: 0,
    starter: 'lanling',
    hp: 125,
    speed: 6.7,
    aura: 0xff5e3a,
    desc: '初始绝学【兰陵入阵】· 磁县北朝战神，高速穿透破阵',
    story: '北齐兰陵王高长恭貌柔心壮，邙山之战戴狰狞面具率五百铁骑突入重围，三军共谱《兰陵王入阵曲》。',
  },
  {
    id: 1,
    name: '赵武灵王',
    title: '胡服骑射',
    era: '邯郸 · 战国',
    model: 'cixian/hero_zhaowuling',
    yaw: 0,
    starter: 'qishe',
    hp: 120,
    speed: 6.9,
    aura: 0xff9f2e,
    desc: '初始绝学【胡服骑射】· 战国改革雄主，雷霆连射清屏',
    story: '赵武灵王力排众议推行“胡服骑射”，改宽袍大袖为短衣紧袖，组建精锐骑兵，使赵国跃居战国强邦。',
  },
  {
    id: 2,
    name: '蔺相如',
    title: '完璧归赵',
    era: '邯郸 · 战国',
    model: 'cixian/hero_linxiangru',
    yaw: 0,
    starter: 'biyu',
    hp: 118,
    speed: 6.6,
    aura: 0x20c997,
    desc: '初始绝学【完璧归赵】· 机智谋圣，和氏璧环绕护身',
    story: '秦昭王欲以十五城诈换和氏璧，蔺相如携璧入秦、临危不惧，智夺玉璧完好送回邯郸，成就千古佳话。',
  },
  {
    id: 3,
    name: '廉颇',
    title: '负荆请罪',
    era: '邯郸 · 战国',
    model: 'cixian/hero_lianpo',
    yaw: 0,
    starter: 'jiuding',
    hp: 155,
    speed: 6.0,
    aura: 0xe6a822,
    desc: '初始绝学【一言九鼎】· 铁血老将，厚血重鼎镇压八方',
    story: '廉颇闻蔺相如“先国家之急而后私仇”之言，愧疚肉袒负荆登门谢罪，二人结为刎颈之交，史称“将相和”。',
  },
  {
    id: 4,
    name: '响堂飞天',
    title: '琵琶仙音',
    era: '磁县 · 响堂山',
    model: 'cixian/hero_feitian',
    yaw: 0,
    starter: 'huangliang',
    hp: 115,
    speed: 6.8,
    aura: 0x38c8ff,
    desc: '初始绝学【黄粱一梦】· 响堂山石窟飞天，范围控场减速',
    story: '磁县响堂山石窟乃北齐皇家石窟艺术巅峰，窟顶飞天怀抱琵琶凌空曼舞，仙乐余音绕梁千年。',
  },
  {
    id: 5,
    name: '磁州瓷匠',
    title: '白地黑花',
    era: '磁县 · 磁州窑',
    model: 'cixian/hero_cizhou',
    yaw: 0,
    starter: 'weiwei',
    hp: 130,
    speed: 6.4,
    aura: 0xb05cff,
    desc: '初始绝学【围魏救赵】· 非遗磁州窑匠师，范围爆裂轰炸',
    story: '“南有景德，北有彭城”，磁县磁州窑以豪放潇洒的白地黑花瓷闻名天下，承载千年北方民窑烟火气。',
  },
];

export interface WeaponDef {
  id: WeaponId;
  icon: string;
  name: string;
  idiomOrigin: string;
  desc: string;
  evoPair: PassiveId;
  evoName: string;
  evoDesc: string;
  color: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  lanling: {
    id: 'lanling', icon: '阵', name: '兰陵入阵',
    idiomOrigin: '【北齐 · 磁县】高长恭戴面具率五百骑突围邙山，所向披靡。',
    desc: '齐射鎏金破阵刃，直线穿透前方怪潮',
    evoPair: 'maosui', evoName: '破阵入阵曲',
    evoDesc: '【超武】五连鎏金破阵光刃极速狂飙，穿透一切敌阵！',
    color: 0xff5e3a,
  },
  biyu: {
    id: 'biyu', icon: '璧', name: '完璧归赵',
    idiomOrigin: '【战国 · 邯郸】蔺相如智斗秦王，使和氏璧完好归赵。',
    desc: '多枚发光和氏璧绕身旋转，击退近身妖潮',
    evoPair: 'jiangxiang', evoName: '玉璧镇山河',
    evoDesc: '【超武】8 枚帝王和氏璧高速旋舞，近身即溃！',
    color: 0x20d4a4,
  },
  qishe: {
    id: 'qishe', icon: '射', name: '胡服骑射',
    idiomOrigin: '【战国 · 邯郸】赵武灵王变法强军，开创骑射先河。',
    desc: '召唤天雷疾箭精准狙击密集敌群',
    evoPair: 'hufu', evoName: '万箭破长空',
    evoDesc: '【超武】六道紫金天箭齐落，必出双倍暴击！',
    color: 0xff9f2e,
  },
  weiwei: {
    id: 'weiwei', icon: '围', name: '围魏救赵',
    idiomOrigin: '【战国 · 邯郸】孙膑避实击虚直捣大梁，巧解邯郸之围。',
    desc: '抛射爆裂战车火球，炸出范围灼烧波',
    evoPair: 'zhibing', evoName: '奇谋焚天阵',
    evoDesc: '【超武】三连发巨型奇谋爆弹，全屏炸翻！',
    color: 0xff4769,
  },
  huangliang: {
    id: 'huangliang', icon: '梦', name: '黄粱一梦',
    idiomOrigin: '【唐 · 邯郸黄粱梦】卢生枕青瓷枕入梦荣华，醒时黄粱未熟。',
    desc: '释放青瓷梦境冰环，大幅减速并冻伤群敌',
    evoPair: 'xuebu', evoName: '梦回磁州域',
    evoDesc: '【超武】360° 超大范围梦境冻爆，全场定身！',
    color: 0x38d0ff,
  },
  jiuding: {
    id: 'jiuding', icon: '鼎', name: '一言九鼎',
    idiomOrigin: '【战国 · 邯郸】毛遂舌战楚王促成合纵，平原君赞其“一言九鼎”。',
    desc: '召唤真实 3D 战国九龙大圆鼎从天而降砸碎怪群',
    evoPair: 'fujing', evoName: '九鼎镇乾坤',
    evoDesc: '【超武】双重巨型九龙青铜鼎连环天降，地动山摇！',
    color: 0xf5b728,
  },
};

export interface PassiveDef {
  id: PassiveId;
  icon: string;
  name: string;
  idiomOrigin: string;
  desc: string;
}

export const PASSIVES: Record<PassiveId, PassiveDef> = {
  maosui: {
    id: 'maosui', icon: '颖', name: '脱颖而出',
    idiomOrigin: '【战国 · 邯郸】毛遂自荐如锥处囊中，其末立见。',
    desc: '移速 +10%，全技能攻速 +12%（合成破阵入阵曲）',
  },
  jiangxiang: {
    id: 'jiangxiang', icon: '和', name: '将相和',
    idiomOrigin: '【战国 · 邯郸】廉颇与蔺相如化干戈为玉帛，同心护赵。',
    desc: '吸珠范围 +35%，经验 +15%（合成玉璧镇山河）',
  },
  hufu: {
    id: 'hufu', icon: '符', name: '窃符救赵',
    idiomOrigin: '【战国 · 邯郸】信陵君礼贤下士，盗魏王虎符星夜驰援邯郸。',
    desc: '暴击率 +12%，暴伤 2×（合成万箭破长空）',
  },
  zhibing: {
    id: 'zhibing', icon: '兵', name: '纸上谈兵',
    idiomOrigin: '【战国 · 邯郸】赵括熟读兵书却不知变通，以史为鉴强体魄。',
    desc: '气血上限 +30 并回血（合成奇谋焚天阵）',
  },
  fujing: {
    id: 'fujing', icon: '荆', name: '负荆请罪',
    idiomOrigin: '【战国 · 邯郸】廉颇知错能改，背负荆条登门谢罪。',
    desc: '全技能伤害 +20%（合成九鼎镇乾坤）',
  },
  xuebu: {
    id: 'xuebu', icon: '步', name: '邯郸学步',
    idiomOrigin: '【战国 · 邯郸】燕国少年慕名来邯郸学优雅步态，反忘故步。',
    desc: '全技能范围 +20%（合成梦回磁州域）',
  },
};

export interface MetaSave {
  coins: number;
  heroIdx: number;
  bestTime: number;
  bestKills: number;
  upMight: number;
  upHp: number;
  upSpeed: number;
  unlockedIdioms: string[];
}

const SAVE_KEY = 'cixian_idiom_survivors_v1';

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
      unlockedIdioms: Array.isArray(r.unlockedIdioms) ? r.unlockedIdioms : ['lanling'],
    };
  } catch {
    return { coins: 0, heroIdx: 0, bestTime: 0, bestKills: 0, upMight: 0, upHp: 0, upSpeed: 0, unlockedIdioms: ['lanling'] };
  }
}

export function writeSave(s: MetaSave) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
