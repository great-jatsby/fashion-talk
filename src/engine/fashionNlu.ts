import {
  CollarStyle,
  ColorSwatch,
  CraftDetail,
  FabricSpec,
  FabricTexture,
  GarmentCategory,
  GarmentDNA,
  GarmentLength,
  Locale,
  SilhouetteFit,
  SleeveStyle,
} from '../types/fashion';

export interface LocalNluResult {
  title: string;
  titleEn: string;
  dna: GarmentDNA;
  directorReply: string;
  diffSummary: string[];
}

interface PalettePreset {
  keywords: string[];
  swatches: ColorSwatch[];
  moodZh: string;
  moodEn: string;
}

const PALETTE_PRESETS: PalettePreset[] = [
  {
    keywords: ['墨青', '青绿', '松绿', '暗绿', '墨绿', 'teal', 'emerald', 'jade', 'forest', 'dark green', 'verde tinta', 'esmeralda', 'verde oscuro'],
    swatches: [
      { name: '雨夜墨青', nameEn: 'Rain Ink Teal', hex: '#1E3A3A', role: 'primary' },
      { name: '青灰雾色', nameEn: 'Celadon Mist', hex: '#8FA6A3', role: 'secondary' },
      { name: '古铜微金', nameEn: 'Aged Brass', hex: '#AD824B', role: 'accent' },
    ],
    moodZh: '墨青',
    moodEn: 'Ink Teal',
  },
  {
    keywords: ['炭黑', '暗黑', '纯黑', '黑红', '黑色', '全黑', 'obsidian', 'black', 'noir', 'dark', 'charcoal', 'negro', 'obsidiana', 'oscuro'],
    swatches: [
      { name: '曜石炭黑', nameEn: 'Obsidian Noir', hex: '#191A1C', role: 'primary' },
      { name: '冷灰岩影', nameEn: 'Slate Shadow', hex: '#4B4E53', role: 'secondary' },
      { name: '先锋朱砂', nameEn: 'Signal Vermilion', hex: '#C83E2B', role: 'accent' },
    ],
    moodZh: '暗夜曜黑',
    moodEn: 'Obsidian Noir',
  },
  {
    keywords: ['朱砂', '绯红', '酒红', '勃艮第', '深红', '红色', 'crimson', 'burgundy', 'red', 'vermilion', 'wine', 'rojo', 'carmesí', 'burdeos', 'bermellón'],
    swatches: [
      { name: '釉面绯红', nameEn: 'Glazed Crimson', hex: '#8E2329', role: 'primary' },
      { name: '深酒勃艮第', nameEn: 'Deep Burgundy', hex: '#471217', role: 'secondary' },
      { name: '暖象牙白', nameEn: 'Warm Ivory', hex: '#EAE2D3', role: 'accent' },
    ],
    moodZh: '釉面绯红',
    moodEn: 'Glazed Crimson',
  },
  {
    keywords: ['燕麦', '卡其', '米白', '奶油', '驼色', '大地', 'oat', 'beige', 'camel', 'ivory', 'cream', 'sand', 'khaki', 'avena', 'crema', 'marfil', 'arena'],
    swatches: [
      { name: '暖调燕麦', nameEn: 'Warm Oat', hex: '#D8CEBD', role: 'primary' },
      { name: '焙烤焦糖', nameEn: 'Roasted Umber', hex: '#634A38', role: 'secondary' },
      { name: '哑光香槟', nameEn: 'Muted Champagne', hex: '#B9A78C', role: 'accent' },
    ],
    moodZh: '雕塑燕麦',
    moodEn: 'Sculpted Oat',
  },
  {
    keywords: ['靛蓝', '牛仔蓝', '克莱因', '深蓝', '藏青', '海蓝', 'indigo', 'navy', 'cobalt', 'blue', 'denim', 'índigo', 'azul', 'marino', 'mezclilla'],
    swatches: [
      { name: '原浆靛蓝', nameEn: 'Raw Indigo', hex: '#233657', role: 'primary' },
      { name: '水洗云蓝', nameEn: 'Washed Horizon', hex: '#718BAD', role: 'secondary' },
      { name: '赤铜车线', nameEn: 'Copper Stitch', hex: '#C67A47', role: 'accent' },
    ],
    moodZh: '原浆靛蓝',
    moodEn: 'Raw Indigo',
  },
  {
    keywords: ['月白', '纯白', '云白', '银白', '白色', 'white', 'moonlight', 'alabaster', 'silver', 'pearl', 'blanco', 'plata', 'perla', 'alabastro'],
    swatches: [
      { name: '月光瓷白', nameEn: 'Moonlight Alabaster', hex: '#ECE8DF', role: 'primary' },
      { name: '雾银浅灰', nameEn: 'Mist Silver', hex: '#B8B7B2', role: 'secondary' },
      { name: '碳黑描边', nameEn: 'Carbon Ink', hex: '#2B2B29', role: 'accent' },
    ],
    moodZh: '月白留白',
    moodEn: 'Moonlight Ivory',
  },
  {
    keywords: ['鼠尾草', '苔藓', '橄榄', '军绿', 'sage', 'olive', 'moss', 'khaki green', 'musgo', 'oliva', 'salvia'],
    swatches: [
      { name: '苔藓橄榄', nameEn: 'Moss Olive', hex: '#555E4A', role: 'primary' },
      { name: '烟熏鼠尾草', nameEn: 'Smoked Sage', hex: '#9CA690', role: 'secondary' },
      { name: '暖铜铆钉', nameEn: 'Burnished Bronze', hex: '#9D6B3B', role: 'accent' },
    ],
    moodZh: '山野苔绿',
    moodEn: 'Moss Olive',
  },
  {
    keywords: ['薰衣草', '烟紫', '梅子', '丁香', 'violet', 'lavender', 'plum', 'purple', 'lilac', 'ciruela', 'morado', 'violeta', 'lila'],
    swatches: [
      { name: '烟雾梅紫', nameEn: 'Smoked Plum', hex: '#563D57', role: 'primary' },
      { name: '灰调丁香', nameEn: 'Ash Lilac', hex: '#A999AD', role: 'secondary' },
      { name: '冷银金属', nameEn: 'Cold Chrome', hex: '#C6C8CC', role: 'accent' },
    ],
    moodZh: '烟雾梅紫',
    moodEn: 'Smoked Plum',
  },
  {
    keywords: ['银灰', '水泥', '灰岩', '石墨', '高级灰', 'grey', 'gray', 'slate', 'concrete', 'metallic', 'gris', 'pizarra', 'cemento', 'metálico'],
    swatches: [
      { name: '建筑灰岩', nameEn: 'Architectural Slate', hex: '#595F65', role: 'primary' },
      { name: '冷雾水泥', nameEn: 'Concrete Mist', hex: '#A8ADB2', role: 'secondary' },
      { name: '信号朱红', nameEn: 'Signal Red', hex: '#D6452E', role: 'accent' },
    ],
    moodZh: '建筑灰岩',
    moodEn: 'Architectural Slate',
  },
];

const CATEGORY_MAP: Array<{ value: GarmentCategory; keywords: string[]; zh: string; en: string; es: string }> = [
  { value: 'trench', keywords: ['风衣', 'trench', '雨衣', 'raincoat', 'gabardina'], zh: '解构风衣', en: 'Deconstructed Trench', es: 'Gabardina Deconstruida' },
  { value: 'blazer', keywords: ['西装', '西服', 'blazer', 'suit jacket', 'americana'], zh: '雕塑西装', en: 'Sculpted Blazer', es: 'Blazer Esculpido' },
  { value: 'dress', keywords: ['长裙', '连衣裙', '礼服', '裙子', 'dress', 'gown', 'slip', 'vestido'], zh: '廓形长裙', en: 'Sculptural Dress', es: 'Vestido Escultórico' },
  { value: 'jacket', keywords: ['夹克', '冲锋衣', '机车', '棒球服', '外套', 'jacket', 'bomber', 'shell', 'chaqueta', 'cazadora'], zh: '机能夹克', en: 'Architectural Jacket', es: 'Chaqueta Arquitectónica' },
  { value: 'coat', keywords: ['大衣', '呢大衣', '长外套', 'coat', 'overcoat', 'parka', 'abrigo'], zh: '建筑大衣', en: 'Atelier Overcoat', es: 'Abrigo de Atelier' },
  { value: 'shirt', keywords: ['衬衫', '衬衣', '上衣', 'shirt', 'blouse', 'tunic', 'camisa', 'blusa'], zh: '解构衬衫', en: 'Draped Shirt', es: 'Camisa Drapeada' },
  { value: 'hoodie', keywords: ['卫衣', '连帽衫', '帽衫', 'hoodie', 'sweatshirt', 'pullover', 'sudadera', 'suéter', 'jersey'], zh: '重磅连帽衫', en: 'Sculpted Hoodie', es: 'Punto Escultórico' },
  { value: 'vest', keywords: ['马甲', '背心', '坎肩', 'vest', 'gilet', 'waistcoat', 'chaleco'], zh: '立体马甲', en: 'Utility Gilet', es: 'Chaleco Utilitario' },
];

const TEXTURE_MAP: Array<{
  value: FabricTexture;
  keywords: string[];
  spec: FabricSpec;
}> = [
  {
    value: 'organza',
    keywords: ['欧根纱', '轻纱', '半透明', '透视', '薄纱', 'organza', 'sheer', 'translucent', 'tulle', 'translúcida', 'gasa'],
    spec: { name: '半透明真丝欧根纱', nameEn: 'Sheer Silk Organza', percentage: 65, texture: 'organza', weightGsm: 68 },
  },
  {
    value: 'silk',
    keywords: ['真丝', '丝绸', '缎面', '醋酸', '桑蚕丝', 'silk', 'satin', 'cupro', 'seda', 'satén'],
    spec: { name: '重磅哑光桑蚕丝', nameEn: 'Heavy Matte Mulberry Silk', percentage: 72, texture: 'silk', weightGsm: 235 },
  },
  {
    value: 'denim',
    keywords: ['牛仔', '丹宁', '原牛', '单宁', 'denim', 'selvedge', 'jean', 'mezclilla', 'vaquero'],
    spec: { name: '13oz 回收赤耳单宁', nameEn: '13oz Upcycled Selvedge Denim', percentage: 90, texture: 'denim', weightGsm: 420 },
  },
  {
    value: 'wool',
    keywords: ['羊毛', '羊绒', '毛呢', '精纺', '呢子', 'wool', 'cashmere', 'tweed', 'merino', 'lana', 'cachemir', 'paño'],
    spec: { name: '高支美利奴精纺羊毛', nameEn: 'Super 140s Merino Wool', percentage: 86, texture: 'wool', weightGsm: 320 },
  },
  {
    value: 'techwear',
    keywords: ['机能', '冲锋', '防水', '尼龙', '科技面料', '压胶', 'nylon', 'gore-tex', 'ripstop', 'tech', 'shell', 'waterproof', 'nailon', 'impermeable', 'técnico'],
    spec: { name: '3L 防风微格机能尼龙', nameEn: '3L Ripstop Technical Shell', percentage: 84, texture: 'techwear', weightGsm: 190 },
  },
  {
    value: 'leather',
    keywords: ['皮革', '皮衣', '小羊皮', '植鞣', '做旧皮', 'leather', 'suede', 'nappa', 'cuero', 'piel'],
    spec: { name: '植鞣做旧小羊皮', nameEn: 'Vegetable-Tanned Lambskin', percentage: 95, texture: 'leather', weightGsm: 520 },
  },
  {
    value: 'linen',
    keywords: ['亚麻', '苎麻', '棉麻', '粗麻', 'linen', 'ramie', 'hemp', 'cotton', 'lino', 'algodón'],
    spec: { name: '水洗长纤比利时亚麻', nameEn: 'Washed Belgian Linen', percentage: 74, texture: 'linen', weightGsm: 165 },
  },
  {
    value: 'knit',
    keywords: ['针织', '毛衣', '粗针', '罗纹', '马海毛', 'knit', 'ribbed', 'mohair', 'crochet', 'punto', 'tejido'],
    spec: { name: '立体坑条精梳羊绒针织', nameEn: 'Sculpted Ribbed Cashmere Knit', percentage: 80, texture: 'knit', weightGsm: 360 },
  },
];

function includesAny(text: string, keywords: string[]): boolean {
  const lower = text.toLowerCase();
  return keywords.some((k) => {
    const kw = k.toLowerCase();
    // Enforce word boundaries for Latin/Spanish words so "tailored" never matches "red"
    // and "coat" never matches "oat", while keeping substring matching for CJK terms.
    if (/^[a-z0-9áéíóúüñ\s-]+$/i.test(kw)) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?:^|[^a-z0-9áéíóúüñ])${escaped}(?:$|[^a-z0-9áéíóúüñ])`, 'i');
      return re.test(lower);
    }
    return lower.includes(kw);
  });
}

export function createBlankDNA(): GarmentDNA {
  return {
    category: 'trench',
    silhouette: 'oversized',
    collar: 'mandarin',
    sleeves: 'wide',
    length: 'midi',
    primaryTexture: 'silk',
    palette: [
      { name: '雨夜墨青', nameEn: 'Rain Ink Teal', hex: '#1E3A3A', role: 'primary' },
      { name: '雾白画纸', nameEn: 'Atelier Alabaster', hex: '#DED7C8', role: 'secondary' },
      { name: '朱砂印泥', nameEn: 'Atelier Vermilion', hex: '#C83E2B', role: 'accent' },
    ],
    fabrics: [
      { name: '重磅哑光桑蚕丝', nameEn: 'Heavy Matte Mulberry Silk', percentage: 70, texture: 'silk', weightGsm: 230 },
      { name: '轻质真丝欧根纱', nameEn: 'Sheer Silk Organza', percentage: 30, texture: 'organza', weightGsm: 70 },
    ],
    details: ['belt', 'asymmetric-hem'],
    styleTags: ['语音定制', '当代廓形'],
    season: 'AW / 跨季',
    occasion: '都市日常 · 艺术空间',
    constructionNotes: [
      '采用舒展的落肩建筑版型，强调行进间的布料垂坠动态',
      '前门襟暗线收口，兼顾克制视觉与手工结构感',
    ],
    stylingNotes: '搭配极简同色系内搭与利落鞋履，让廓形线条成为核心表达。',
    imagePrompt:
      'High-fashion editorial lookbook photography of an oversized contemporary ink-teal heavy silk midi trench coat with mandarin collar, wide sculptural sleeves, flowing waist belt, minimalist warm limestone studio backdrop, natural diffused lighting --ar 3:4',
  };
}

export function buildChineseImagePromptFromDNA(dna: GarmentDNA, voiceQuote: string): string {
  const catZh: Record<GarmentCategory, string> = {
    trench: '解构风衣',
    blazer: '建筑廓形西装',
    jacket: '先锋机能夹克',
    dress: '雕塑廓形长裙',
    coat: '高定建筑大衣',
    shirt: '垂坠设计师衬衫',
    hoodie: '重磅廓形连帽衫',
    vest: '立体机能马甲',
  };
  const colors = dna.palette.map((c) => c.name).join('搭配');
  const fabrics = dna.fabrics.map((f) => `${f.percentage}%${f.name}`).join('拼接');
  return `高定时尚杂志全身大片，模特身穿一件${colors}的${catZh[dna.category]}，面料为${fabrics}，风格关键词：${dna.styleTags.join('、')}。灵感语境：「${voiceQuote.slice(0, 80)}」。中画幅胶片质感，建筑自然光影，织物肌理极度清晰，Vogue / SSENSE 编辑部构图，3:4 竖版。`;
}

export const COUTURE_MUSE_DICE = {
  zh: [
    '一件像江南梅雨天青瓦一样温润的半透明真丝风衣，宋代立领配做旧黄铜盘扣，腰带自然垂到脚踝',
    '如果极简建筑师来做冬季羽绒服：银雾灰几何折纸廓形短斗篷，高护颈立领配哑光黑织带',
    '一条深勃艮第釉红无袖立体压褶长裙，肩线不对称，腰侧有一处克制的三角形镂空',
    '回收旧牛仔拼接的落肩毛边长风衣，深浅靛蓝错位拼贴，赤铜双针明线配抽象银线袖口刺绣',
    '松烟苔绿粗针羊绒毛衣，超大不对称漏斗翻领，锁骨处微镂空，超长微喇叭罗纹袖',
    '暗夜曜石黑植鞣小羊皮宝塔肩长外套，一道斜切氧化银金属拉链，下摆露出哑光黑羊毛叠层',
  ],
  en: [
    'Translucent rain-mist ink-teal heavy silk trench with Song mandarin collar, aged brass frog buttons, ankle-grazing belt',
    'If an architect designed winter outerwear: silver-mist origami sculpted puffer cape jacket with tall stand collar',
    'Glazed burgundy micro-pleated sleeveless couture maxi dress with asymmetric neckline and crisp triangular waist cutout',
    'Upcycled raw indigo selvedge denim patchwork midi coat with artisan frayed seams, copper topstitch, silver cuff embroidery',
    'Moss-olive chunky ribbed cashmere sweater with sculptural asymmetric draped funnel neck, subtle collarbone cutout, flared sleeves',
    'Obsidian vegetable-tanned lambskin long coat with sharp pagoda shoulders, diagonal oxidized silver zip, layered matte wool hem',
  ],
  es: [
    'Gabardina de seda verde tinta con organza translúcida, cuello Mao estilo Song, botones anudados y cinturón hasta el tobillo',
    'Chaqueta plumífera arquitectónica en nailon gris niebla con paneles geométricos de origami y cuello alto protector',
    'Vestido largo carmesí esmaltado con microplisado radial, escote asimétrico sin mangas y sutil abertura geométrica en la cintura',
    'Abrigo amplio de mezclilla índigo reciclada en patchwork con costuras deshilachadas, pespuntes en cobre y bordado plateado',
    'Suéter grueso de cachemir verde musgo con cuello embudo asimétrico, abertura sutil en la clavícula y mangas acampanadas',
    'Abrigo largo de piel negra obsidiana curtida vegetalmente con hombros arquitectónicos y cremallera diagonal en plata oxidada',
  ],
};

export function buildImagePromptFromDNA(dna: GarmentDNA, voiceQuote: string): string {
  const colorDesc = dna.palette.map((c) => `${c.nameEn} (${c.hex})`).join(', ');
  const fabricDesc = dna.fabrics.map((f) => `${f.percentage}% ${f.nameEn}`).join(' + ');
  const detailLabels: Record<CraftDetail, string> = {
    'frog-buttons': 'handmade oriental knotted frog buttons',
    zipper: 'exposed oxidized metallic industrial zippers',
    belt: 'extra-long sculptural draped waist belt',
    pleats: 'architectural micro-origami pleats',
    'cargo-pockets': '3D structured utility cargo pockets',
    'asymmetric-hem': 'deconstructed asymmetric draped hemline',
    'layered-panel': 'layered architectural panel construction',
    embroidery: 'delicate minimalist metallic thread embroidery',
    cutout: 'restrained geometric tailored cutout',
    'raw-edge': 'intentional artisan frayed raw seam edges',
  };
  const detailsDesc = dna.details.map((d) => detailLabels[d]).join(', ');

  const article = /^[aeiou]/i.test(dna.silhouette) ? 'an' : 'a';
  const sleevePhrase =
    dna.sleeves === 'sleeveless' ? 'sleeveless construction' : `${dna.sleeves} sleeves`;

  return `High-fashion editorial runway lookbook photography, full-length portrait of ${article} ${dna.silhouette} ${dna.length}-length ${dna.category}, ${dna.collar} collar, ${sleevePhrase}. Palette: ${colorDesc}. Materials: ${fabricDesc} with tactile ${dna.primaryTexture} surface texture. Key craftsmanship: ${detailsDesc || 'minimalist couture tailoring'}. Mood & inspiration: "${voiceQuote.slice(0, 140)}". Shot on medium-format film, sculptural daylight shadows, clean gallery editorial atmosphere, ultra-sharp fabric grain --ar 3:4`;
}

export function parseVoiceDesign(
  utterance: string,
  prevDna: GarmentDNA | null,
  locale: Locale,
): LocalNluResult {
  const isRefinement = prevDna !== null;
  const base: GarmentDNA = prevDna
    ? structuredClone(prevDna)
    : createBlankDNA();

  const diffs: string[] = [];
  const lower = utterance.toLowerCase();

  // 1. Category detection
  let matchedCat = CATEGORY_MAP.find((c) => includesAny(utterance, c.keywords));
  if (matchedCat && (!isRefinement || matchedCat.value !== base.category)) {
    base.category = matchedCat.value;
    diffs.push(locale === 'zh' ? `品类 → ${matchedCat.zh}` : `Category → ${matchedCat.en}`);
  } else if (!matchedCat) {
    matchedCat = CATEGORY_MAP.find((c) => c.value === base.category) || CATEGORY_MAP[0];
  }

  // 2. Silhouette detection
  const silhouetteRules: Array<{ val: SilhouetteFit; kw: string[]; zh: string; en: string }> = [
    { val: 'oversized', kw: ['宽松', '廓形', 'oversized', '松弛', '宽大', '斗篷', '落肩', 'boxy', 'relaxed'], zh: '宽松廓形', en: 'Oversized' },
    { val: 'cropped', kw: ['短款', '露腰', '高腰短', 'cropped', 'short', 'bolero'], zh: '短款利落', en: 'Cropped' },
    { val: 'architectural', kw: ['建筑', '雕塑', '硬挺', '解构', '立体', '垫肩', 'architectural', 'sculptural', 'structured', 'avant-garde', '先锋'], zh: '建筑雕塑感', en: 'Architectural' },
    { val: 'draped', kw: ['垂坠', '飘逸', '流动', '轻盈', '海风', 'draped', 'fluid', 'flowing', 'breezy'], zh: '流动垂坠', en: 'Fluid Draped' },
    { val: 'tailored', kw: ['收腰', '修身', '利落', '合体', 'tailored', 'fitted', 'cinched', 'slim'], zh: '立体收腰', en: 'Tailored' },
  ];
  for (const rule of silhouetteRules) {
    if (includesAny(utterance, rule.kw)) {
      if (base.silhouette !== rule.val || !isRefinement) {
        base.silhouette = rule.val;
        diffs.push(locale === 'zh' ? `廓形 → ${rule.zh}` : `Silhouette → ${rule.en}`);
      }
      break;
    }
  }

  // 3. Length detection
  const lengthRules: Array<{ val: GarmentLength; kw: string[]; zh: string; en: string }> = [
    { val: 'cropped', kw: ['短款', '齐腰', '变短', '改短', 'cropped', 'crop', 'short'], zh: '短款衣长', en: 'Cropped length' },
    { val: 'maxi', kw: ['超长', '曳地', '及踝', '长风衣', '长裙', '加长', '变长', 'maxi', 'floor', 'long'], zh: '超长款', en: 'Maxi length' },
    { val: 'midi', kw: ['中长', '过膝', 'midi', 'knee'], zh: '中长款', en: 'Midi length' },
    { val: 'hip', kw: ['常规', '齐臀', '中短', 'hip', 'regular'], zh: '常规臀长', en: 'Hip length' },
  ];
  for (const rule of lengthRules) {
    if (includesAny(utterance, rule.kw)) {
      if (base.length !== rule.val || !isRefinement) {
        base.length = rule.val;
        diffs.push(locale === 'zh' ? `衣长 → ${rule.zh}` : `Length → ${rule.en}`);
      }
      break;
    }
  }
  if (!isRefinement && base.category === 'dress' && !includesAny(utterance, ['短款', 'mini', 'cropped', 'midi', '中长'])) {
    base.length = 'maxi';
  }

  // 4. Collar detection
  const collarRules: Array<{ val: CollarStyle; kw: string[]; zh: string; en: string }> = [
    { val: 'mandarin', kw: ['立领', '宋代', '中式领', '旗袍领', '唐装', 'mandarin', 'stand collar', 'neo-chinese', '新中式'], zh: '东方立领', en: 'Mandarin Collar' },
    { val: 'funnel', kw: ['漏斗领', '高领', '护颈', '拉链领', 'funnel', 'turtleneck', 'high neck'], zh: '高护颈漏斗领', en: 'Funnel Collar' },
    { val: 'hooded', kw: ['连帽', '帽子', '兜帽', 'hood', 'hooded'], zh: '雕塑连帽', en: 'Sculpted Hood' },
    { val: 'asymmetric', kw: ['不对称领', '斜领', '斜襟', '挂脖', '单肩', 'asymmetric', 'one-shoulder', 'wrap'], zh: '斜裁不对称领', en: 'Asymmetric Collar' },
    { val: 'v-neck', kw: ['v领', 'v字', '开领', 'v-neck', 'v neck', 'plunge'], zh: '舒展 V 领', en: 'V-Neck' },
    { val: 'lapel', kw: ['驳领', '翻领', '西装领', '大翻领', 'lapel', 'notched', 'collar'], zh: '建筑驳领', en: 'Architectural Lapel' },
    { val: 'crew', kw: ['圆领', '无领', 'crew', 'collarless', 'round neck'], zh: '极简圆领', en: 'Minimal Crew' },
  ];
  for (const rule of collarRules) {
    if (includesAny(utterance, rule.kw)) {
      if (base.collar !== rule.val || !isRefinement) {
        base.collar = rule.val;
        diffs.push(locale === 'zh' ? `领型 → ${rule.zh}` : `Collar → ${rule.en}`);
      }
      break;
    }
  }

  // 5. Sleeve detection
  const sleeveRules: Array<{ val: SleeveStyle; kw: string[]; zh: string; en: string }> = [
    { val: 'sleeveless', kw: ['无袖', '背心', '吊带', '马甲', '露肩', 'sleeveless', 'vest', 'tank'], zh: '无袖利落', en: 'Sleeveless' },
    { val: 'bell', kw: ['喇叭袖', '水袖', '泡泡袖', '飘逸袖', 'bell', 'flared', 'puff'], zh: '微喇叭水袖', en: 'Bell Sleeves' },
    { val: 'wide', kw: ['宽袖', '大袖', '袖子改宽', '袖子宽', '阔袖', 'wide sleeve', 'dramatic sleeve', 'widen'], zh: '建筑大宽袖', en: 'Wide Dramatic Sleeves' },
    { val: 'raglan', kw: ['插肩', '弯刀袖', '机能袖', 'raglan', 'articulated', 'curved'], zh: '弯刀插肩袖', en: 'Articulated Raglan' },
    { val: 'structured', kw: ['垫肩', '挺括袖', '西装袖', 'structured', 'tailored sleeve', 'sharp shoulder'], zh: '雕塑挺括袖', en: 'Structured Sleeves' },
    { val: 'fitted', kw: ['修身袖', '窄袖', '紧袖', 'fitted sleeve', 'slim sleeve'], zh: '贴合窄袖', en: 'Fitted Sleeves' },
  ];
  for (const rule of sleeveRules) {
    if (includesAny(utterance, rule.kw)) {
      if (base.sleeves !== rule.val || !isRefinement) {
        base.sleeves = rule.val;
        diffs.push(locale === 'zh' ? `袖型 → ${rule.zh}` : `Sleeves → ${rule.en}`);
      }
      break;
    }
  }
  if (base.category === 'vest') {
    base.sleeves = 'sleeveless';
  }

  // 6. Palette detection
  let matchedPalette = PALETTE_PRESETS.find((p) => includesAny(utterance, p.keywords));
  let paletteMoodZh = base.palette[0]?.name || '墨青';
  let paletteMoodEn = base.palette[0]?.nameEn || 'Ink Teal';

  if (matchedPalette) {
    base.palette = matchedPalette.swatches.map((s) => ({ ...s }));
    paletteMoodZh = matchedPalette.moodZh;
    paletteMoodEn = matchedPalette.moodEn;
    diffs.push(locale === 'zh' ? `配色 → ${matchedPalette.moodZh}` : `Palette → ${matchedPalette.moodEn}`);
  } else {
    const existingPreset = PALETTE_PRESETS.find(
      (p) => p.swatches[0].hex.toLowerCase() === base.palette[0]?.hex?.toLowerCase(),
    );
    if (existingPreset) {
      paletteMoodZh = existingPreset.moodZh;
      paletteMoodEn = existingPreset.moodEn;
    }
  }
  // Special accent override if vermilion/red accent explicitly mentioned alongside black/grey
  if (includesAny(utterance, ['朱砂红', '红线', '红拉链', '撞色红', 'vermilion', 'red zip', 'red stitch'])) {
    base.palette[2] = { name: '信号朱砂红', nameEn: 'Signal Vermilion', hex: '#D6452E', role: 'accent' };
  }

  // 7. Fabric & Texture detection
  const matchedTextures = TEXTURE_MAP.filter((t) => includesAny(utterance, t.keywords));
  if (matchedTextures.length > 0) {
    base.primaryTexture = matchedTextures[0].value;
    if (matchedTextures.length >= 2) {
      base.fabrics = [
        { ...matchedTextures[0].spec, percentage: 65 },
        { ...matchedTextures[1].spec, percentage: 35 },
      ];
    } else {
      const main = matchedTextures[0].spec;
      const secondary: FabricSpec =
        main.texture === 'silk'
          ? { name: '半透明真丝欧根纱', nameEn: 'Sheer Silk Organza', percentage: 100 - main.percentage, texture: 'organza', weightGsm: 68 }
          : { name: '透气铜氨丝高定里布', nameEn: 'Breathable Cupro Lining', percentage: 100 - main.percentage, texture: 'silk', weightGsm: 95 };
      base.fabrics = [main, secondary];
    }
    diffs.push(
      locale === 'zh'
        ? `面料 → ${base.fabrics.map((f) => f.name).join(' + ')}`
        : `Fabrics → ${base.fabrics.map((f) => f.nameEn).join(' + ')}`,
    );
  }

  // 8. Craft details detection (additive during refinement!)
  const detailRules: Array<{ val: CraftDetail; kw: string[]; zh: string; en: string }> = [
    { val: 'frog-buttons', kw: ['盘扣', '中式扣', '绳结', 'frog button', 'knotted', 'botones anudados'], zh: '手工盘扣', en: 'Frog Buttons' },
    { val: 'zipper', kw: ['拉链', '金属链', '压胶', 'zipper', 'zip', 'metal', 'cremallera'], zh: '工业金属拉链', en: 'Metal Zipper' },
    { val: 'belt', kw: ['腰带', '系带', '绑带', '飘带', 'belt', 'sash', 'tie waist', 'cinturón'], zh: '垂坠长腰带', en: 'Draped Belt' },
    { val: 'pleats', kw: ['压褶', '褶皱', '风琴褶', '捏褶', '抽褶', 'pleat', 'origami', 'gather', 'plisado'], zh: '建筑立体压褶', en: 'Origami Pleats' },
    { val: 'cargo-pockets', kw: ['口袋', '工装袋', '风琴袋', '大兜', 'pocket', 'cargo', 'utility', 'bolsillo'], zh: '3D 立体工装袋', en: '3D Cargo Pockets' },
    { val: 'asymmetric-hem', kw: ['不对称', '斜摆', '解构', '前短后长', 'asymmetric', 'deconstruct', 'asimétrico'], zh: '不对称解构下摆', en: 'Asymmetric Hem' },
    { val: 'layered-panel', kw: ['拼接', '叠穿', '假两件', '双层', '解构', 'patchwork', 'panel', 'layer', 'capas'], zh: '多层次解构拼接', en: 'Layered Paneling' },
    { val: 'embroidery', kw: ['刺绣', '绣花', '暗纹', '提花', '银线', 'embroid', 'jacquard', 'bordado'], zh: '极简抽象刺绣', en: 'Abstract Embroidery' },
    { val: 'cutout', kw: ['镂空', '挖空', '开衩', '露背', 'cutout', 'slit', 'open', 'abertura'], zh: '克制几何镂空', en: 'Geometric Cutout' },
    { val: 'raw-edge', kw: ['毛边', '做旧', '磨破', '明线', 'raw edge', 'frayed', 'distressed', 'deshilachado'], zh: '手作外露毛边', en: 'Artisan Raw Edges' },
  ];

  const newDetails = isRefinement ? new Set<CraftDetail>(base.details) : new Set<CraftDetail>();
  for (const rule of detailRules) {
    if (includesAny(utterance, rule.kw)) {
      if (!newDetails.has(rule.val)) {
        newDetails.add(rule.val);
        diffs.push(locale === 'zh' ? `工艺 + ${rule.zh}` : `Detail + ${rule.en}`);
      }
    }
  }
  // Handle removal hints like "不要腰带" / "no belt"
  if (includesAny(utterance, ['不要腰带', '去掉腰带', 'no belt', 'without belt'])) {
    newDetails.delete('belt');
  }
  if (newDetails.size === 0) {
    newDetails.add('layered-panel');
    newDetails.add('asymmetric-hem');
  }
  base.details = Array.from(newDetails).slice(0, 5);

  // 9. Style tags
  const tagMap: Array<{ kw: string[]; tag: string }> = [
    { kw: ['新中式', '宋代', '东方', '盘扣', '立领', 'neo-chinese', 'oriental'], tag: '新中式' },
    { kw: ['赛博', '机能', '未来', 'cyber', 'gorpcore', 'tech'], tag: '赛博机能' },
    { kw: ['静奢', '极简', '老钱', 'quiet', 'minimal'], tag: '静奢极简' },
    { kw: ['解构', '先锋', '暗黑', 'avant-garde', 'deconstruct', 'dark'], tag: '暗黑解构' },
    { kw: ['雨夜', '东京', '都市', 'rain', 'tokyo', 'urban'], tag: '雨夜都市' },
    { kw: ['可持续', '回收', '再造', '牛仔', 'upcycle', 'sustain'], tag: '可持续再造' },
    { kw: ['松弛', '度假', '海风', '亚麻', 'resort', 'breezy'], tag: '松弛氛围' },
    { kw: ['雕塑', '建筑', '压褶', 'sculpt', 'architect', 'origami'], tag: '建筑雕塑' },
  ];
  const newlyMatchedTags: string[] = [];
  for (const tm of tagMap) {
    if (includesAny(utterance, tm.kw)) newlyMatchedTags.push(tm.tag);
  }
  if (includesAny(utterance, ['羊绒', '羊毛', '秋天', '温柔', '逛展', 'cashmere', 'wool'])) {
    newlyMatchedTags.push('静奢羊绒');
  }
  const carriedTags = isRefinement
    ? base.styleTags
        .filter((tag) => {
          if (base.primaryTexture !== 'techwear' && (tag.includes('羽绒') || tag.includes('机能'))) {
            return false;
          }
          return true;
        })
        .slice(0, 2)
    : [];
  const tags = new Set<string>([...newlyMatchedTags, ...carriedTags]);
  if (tags.size < 2) {
    tags.add('语音共创');
    tags.add(paletteMoodZh);
  }
  base.styleTags = Array.from(tags).slice(0, 4);

  // 10. Season & Occasion
  if (includesAny(lower, ['夏', '海风', '轻薄', '透', 'summer', 'ss', 'beach'])) {
    base.season = 'SS / 春夏轻盈';
    base.occasion = '都市漫步 · 度假 · 画廊日场';
  } else if (includesAny(lower, ['冬', '厚', '羊毛', '大衣', 'winter', 'aw', 'heavy'])) {
    base.season = 'AW / 秋冬厚感';
    base.occasion = '秋冬季街拍 · 晚间聚会 · 艺术展';
  } else if (includesAny(lower, ['雨夜', '夜', '晚宴', '派对', 'night', 'evening', 'rain'])) {
    base.season = 'ALL / 夜间情绪';
    base.occasion = '雨夜都市 · 秀场看展 · 夜间社交';
  }

  // 11. Construction & Styling Notes
  const detailNotesZh: Record<CraftDetail, string> = {
    'frog-buttons': '手工斜向细绳盘扣固定门襟，强化东方工艺辨识度',
    zipper: '配置做旧金属双头拉链与压胶止口，提升机能结构张力',
    belt: '加长同面料垂坠腰带，支持自由收腰或自然垂落构图',
    pleats: '立体微压褶工艺随身体律动展开，增强光影层次',
    'cargo-pockets': '前片融入 3D 立体风琴工装袋，兼顾收纳与建筑体积感',
    'asymmetric-hem': '错位斜裁不对称下摆，打破常规对称视觉平衡',
    'layered-panel': '多片解构拼接缝线，体现面料材质碰撞与手工感',
    embroidery: '在袖口或肩背局部置入克制的抽象金属丝刺绣细节',
    cutout: '以精裁几何镂空留白，形成高级呼吸感而不显冗余',
    'raw-edge': '保留可控外露毛边与撞色明线，随穿着沉淀独特肌理',
  };
  base.constructionNotes = [
    `主面料选用 ${base.fabrics[0].name}（${base.fabrics[0].weightGsm}gsm），构建「${base.silhouette}」比例骨架`,
    ...base.details.slice(0, 3).map((d) => detailNotesZh[d]),
  ];

  base.stylingNotes =
    locale === 'zh'
      ? `建议以「${base.palette[1]?.name ?? '极简中性色'}」作为干净内搭，把视觉焦点完全留给这件${matchedCat.zh}的廓形、色彩与材质呼吸感。`
      : `Pair with clean minimalist layering in ${base.palette[1]?.nameEn ?? 'neutral tones'} so the ${matchedCat.en.toLowerCase()}'s silhouette and tactile material stay center stage.`;

  // 12. Rebuild image prompt
  base.imagePrompt = buildImagePromptFromDNA(base, utterance);

  // 13. Editorial Title (prevent redundant prefix overlap in both ZH & EN)
  const rawStylePrefixZh = base.styleTags[0] || '先锋';
  const hasOverlapWithCat =
    matchedCat.zh.includes(rawStylePrefixZh) ||
    (rawStylePrefixZh.length >= 2 &&
      (matchedCat.zh.includes(rawStylePrefixZh.slice(0, 2)) ||
        matchedCat.zh.includes(rawStylePrefixZh.slice(-2))));
  const hasOverlapWithPalette =
    paletteMoodZh.includes(rawStylePrefixZh) || rawStylePrefixZh.includes(paletteMoodZh);
  const stylePrefixZh = hasOverlapWithCat || hasOverlapWithPalette ? '' : rawStylePrefixZh;
  const title = `${paletteMoodZh} · ${stylePrefixZh}${matchedCat.zh}`;
  const paletteWordsEn = new Set(paletteMoodEn.toLowerCase().split(/\s+/));
  const cleanCatEn = matchedCat.en
    .split(/\s+/)
    .filter((w) => !paletteWordsEn.has(w.toLowerCase()))
    .join(' ');
  const titleEn = `${paletteMoodEn} ${cleanCatEn || matchedCat.en}`.trim();

  // 14. Director response (V6 Trilingual Living Stage copy)
  const diffList =
    diffs.length > 0
      ? diffs
      : [
          locale === 'zh'
            ? '已微调细节与氛围表达'
            : locale === 'es'
              ? 'Matices de silueta y tono actualizados'
              : 'Refined mood & styling nuances',
        ];
  const directorReply =
    locale === 'zh'
      ? isRefinement
        ? `已按你的口述重塑「${title}」：${diffList.join('；')}。按住画面可随时对比原版，点「详情」查看面料工艺与版型图。`
        : `已为你编织「${title}」——主色采用${base.palette[0].name}搭配${base.fabrics[0].name}，呈现${base.styleTags.join(' / ')}气质。继续开口就能实时改款，或直接生成 3:4 杂志海报。`
      : locale === 'es'
        ? isRefinement
          ? `Silueta actualizada como «${matchedCat.es} · ${paletteMoodEn}»: ${diffList.join('; ')}. Mantén pulsado el lienzo para comparar con el original o abre Ficha para ver tejidos y patrón.`
          : `Hemos creado «${matchedCat.es} · ${paletteMoodEn}» en ${base.palette[0].nameEn} con ${base.fabrics[0].nameEn}. Sigue hablando para ajustar cortes, materiales o exportar tu póster.`
        : isRefinement
          ? `Reshaped "${titleEn}": ${diffList.join('; ')}. Hold the canvas to compare with the original, or open Dossier for fabrics & flat patterns.`
          : `Wove "${titleEn}" in ${base.palette[0].nameEn} with ${base.fabrics[0].nameEn}. Keep speaking to tweak silhouette, colorway, or details in real time!`;

  return {
    title,
    titleEn,
    dna: base,
    directorReply,
    diffSummary: diffList,
  };
}
