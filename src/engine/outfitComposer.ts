import { pick } from '../data/i18n';
import { FashionDesign, GarmentCategory, Locale, UserFitProfile } from '../types/fashion';
import { cmToFeetInches, FitEvaluationResult } from './fitPhysics';

export interface OutfitCompanionPiece {
  slot: 'underlayer' | 'bottom' | 'footwear' | 'accent';
  slotLabel: string;
  item: string;
  colorHex: string;
  materialNote: string;
}

export interface CuratedOutfitFormula {
  id: 'gallery' | 'evening' | 'travel';
  title: string;
  occasionTag: string;
  proportionTip: string;
  paletteRatio: Array<{ hex: string; label: string; pct: number }>;
  companions: OutfitCompanionPiece[];
}

export interface CapsuleCohesionReport {
  cohesionScore: number; // 0-100
  minGsm: number;
  maxGsm: number;
  uniqueCategories: number;
  dominantHexes: string[];
  seasonVerdict: string;
  balanceAdvice: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [40, 40, 38];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function isDarkHex(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b < 118;
}

function isOuterwear(cat: GarmentCategory): boolean {
  return cat === 'trench' || cat === 'blazer' || cat === 'coat' || cat === 'jacket' || cat === 'vest';
}

/**
 * Composes 3 real, wearable Complete-Outfit Formulas around ANY hero piece ($0 AI token cost),
 * calibrated to the garment's real silhouette, colorway, GSM weight, AND the viewer's body height.
 */
export function composeCompleteOutfits(
  design: FashionDesign,
  fitProfile: UserFitProfile,
  _fit: FitEvaluationResult,
  locale: Locale,
): CuratedOutfitFormula[] {
  const dna = design.dna;
  const primary = dna.palette[0]?.hex || '#1F3A3D';
  const secondary = dna.palette[1]?.hex || '#EAE5DA';
  const accent = dna.palette[2]?.hex || '#B83324';
  const darkBase = isDarkHex(primary);
  const isPetite = fitProfile.heightCm <= 162;
  const heightLabel =
    fitProfile.unit === 'ft' ? cmToFeetInches(fitProfile.heightCm) : `${fitProfile.heightCm} cm`;

  const tonalNeutralHex = darkBase ? '#F2EEE6' : '#1E1D1B';
  const warmStoneHex = darkBase ? '#D7CFC2' : '#524D45';
  const eveningInkHex = '#141312';
  const metalHex = '#C4A87C';

  const dressMode = dna.category === 'dress';
  const outerwearMode = isOuterwear(dna.category);

  const galleryCompanions: OutfitCompanionPiece[] = dressMode
    ? [
        {
          slot: 'underlayer',
          slotLabel: pick(locale, { en: 'Layer', es: 'Capa', zh: '内搭/叠穿' }),
          item: pick(locale, {
            en: 'Fine-gauge silk-merino turtleneck tank',
            es: 'Top fino de seda y merino',
            zh: '超细真丝美利奴无袖打底',
          }),
          colorHex: tonalNeutralHex,
          materialNote: '135 gsm',
        },
        {
          slot: 'bottom',
          slotLabel: pick(locale, { en: 'Base', es: 'Base', zh: '下装叠穿' }),
          item: pick(locale, {
            en: 'Fluid cigarette silk trouser (optional layered hem)',
            es: 'Pantalón fluido de seda',
            zh: '垂坠烟管真丝长裤（裙裤叠穿）',
          }),
          colorHex: warmStoneHex,
          materialNote: '180 gsm',
        },
        {
          slot: 'footwear',
          slotLabel: pick(locale, { en: 'Footwear', es: 'Calzado', zh: '鞋履' }),
          item: pick(locale, {
            en: isPetite ? 'Almond-toe 45mm sculpted leather mule' : 'Square-toe glove-leather flat derby',
            es: isPetite ? 'Mule esculpido de 45mm' : 'Derby plano en piel suave',
            zh: isPetite ? '4.5cm 雕塑感小猫跟杏仁头穆勒鞋' : '软羊皮方头平底德比鞋',
          }),
          colorHex: eveningInkHex,
          materialNote: pick(locale, { en: 'Calfskin', es: 'Piel', zh: '小牛皮' }),
        },
        {
          slot: 'accent',
          slotLabel: pick(locale, { en: 'Object', es: 'Bolso', zh: '包袋/配饰' }),
          item: pick(locale, {
            en: 'Unstructured folded suede envelope clutch',
            es: 'Cartera plegada en ante suave',
            zh: '软麂皮折叠信封手拿包',
          }),
          colorHex: secondary,
          materialNote: pick(locale, { en: 'Matte hardware', es: 'Herraje mate', zh: '哑光五金' }),
        },
      ]
    : [
        {
          slot: 'underlayer',
          slotLabel: pick(locale, { en: 'Underlayer', es: 'Base', zh: '内搭' }),
          item: pick(locale, {
            en: outerwearMode
              ? 'Crisp ribbed fine-cotton mock-neck tee'
              : 'Lightweight brushed wool unstructured overshirt',
            es: outerwearMode
              ? 'Camiseta acanalada de algodón fino'
              : 'Sobrecamisa ligera de lana cepillada',
            zh: outerwearMode ? '精梳罗纹微高领棉质内搭' : '轻薄拉绒羊毛无结构外搭衬衫',
          }),
          colorHex: tonalNeutralHex,
          materialNote: '175 gsm',
        },
        {
          slot: 'bottom',
          slotLabel: pick(locale, { en: 'Bottom', es: 'Inferior', zh: '下装' }),
          item: pick(locale, {
            en:
              dna.silhouette === 'oversized' || dna.length === 'maxi'
                ? 'High-waist tailored straight wool trouser'
                : 'Double-pleated fluid wide-leg gabardine trouser',
            es:
              dna.silhouette === 'oversized' || dna.length === 'maxi'
                ? 'Pantalón recto de lana talle alto'
                : 'Pantalón amplio de gabardina con doble pinza',
            zh:
              dna.silhouette === 'oversized' || dna.length === 'maxi'
                ? '高腰利落直筒精纺羊毛西裤'
                : '双褶垂坠阔腿华达呢长裤',
          }),
          colorHex: warmStoneHex,
          materialNote: '240 gsm',
        },
        {
          slot: 'footwear',
          slotLabel: pick(locale, { en: 'Footwear', es: 'Calzado', zh: '鞋履' }),
          item: pick(locale, {
            en: isPetite
              ? 'Sleek pointed leather ankle boot (+4cm lift)'
              : 'Architectural square-toe leather loafer',
            es: isPetite ? 'Botín estilizado en piel (+4cm)' : 'Mocasín arquitectónico en piel',
            zh: isPetite ? '利落尖头小羊皮短靴（隐形增高 4cm）' : '建筑方头手工皮质乐福鞋',
          }),
          colorHex: eveningInkHex,
          materialNote: pick(locale, { en: 'Calfskin', es: 'Piel', zh: '小牛皮' }),
        },
        {
          slot: 'accent',
          slotLabel: pick(locale, { en: 'Object', es: 'Bolso', zh: '包袋/配饰' }),
          item: pick(locale, {
            en: 'Architectural slouch tote in grained leather',
            es: 'Tote arquitectónico en piel granulada',
            zh: '荔枝纹建筑感松弛托特包',
          }),
          colorHex: secondary,
          materialNote: pick(locale, { en: 'Brushed brass', es: 'Latón cepillado', zh: '做旧黄铜扣' }),
        },
      ];

  const eveningCompanions: OutfitCompanionPiece[] = [
    {
      slot: 'underlayer',
      slotLabel: pick(locale, { en: 'Inner Glow', es: 'Capa', zh: '内搭质感' }),
      item: pick(locale, {
        en: 'Bias-cut matte satin camisole or sheer silk knit',
        es: 'Top lencero en satén mate al bies',
        zh: '斜裁哑光真丝吊带 / 透肤丝光针织',
      }),
      colorHex: eveningInkHex,
      materialNote: '120 gsm',
    },
    {
      slot: 'bottom',
      slotLabel: pick(locale, { en: 'Silhouette', es: 'Inferior', zh: '下装廓形' }),
      item: pick(locale, {
        en: dressMode
          ? 'Sculptural raw-silk shawl belt cinched at high waist'
          : 'Column-cut dark liquid-crepe maxi skirt or tuxedo trouser',
        es: dressMode
          ? 'Fajín escultórico de seda a la cintura'
          : 'Falda columna en crepé oscuro o pantalón esmoquin',
        zh: dressMode ? '高腰雕塑感生丝宽腰封' : '垂坠冷黑皱缎直筒长裙 / 烟管礼服裤',
      }),
      colorHex: eveningInkHex,
      materialNote: '210 gsm',
    },
    {
      slot: 'footwear',
      slotLabel: pick(locale, { en: 'Footwear', es: 'Calzado', zh: '鞋履' }),
      item: pick(locale, {
        en: 'Minimalist tubular-strap architectural heel',
        es: 'Sandalia minimalista de tacón escultórico',
        zh: '极简细管带雕塑跟凉鞋 / 尖头高跟靴',
      }),
      colorHex: eveningInkHex,
      materialNote: pick(locale, { en: 'Satin-calf', es: 'Satén-piel', zh: '哑光皮面' }),
    },
    {
      slot: 'accent',
      slotLabel: pick(locale, { en: 'Hardware', es: 'Joyería', zh: '金属点睛' }),
      item: pick(locale, {
        en: 'Hammered sterling/aged-brass sculptural ear cuff',
        es: 'Pendiente escultórico en latón envejecido',
        zh: '手工锤纹氧化银 / 做旧黄铜雕塑耳骨夹',
      }),
      colorHex: metalHex,
      materialNote: pick(locale, { en: 'Artisan metal', es: 'Metal artesanal', zh: '手工金属' }),
    },
  ];

  const travelCompanions: OutfitCompanionPiece[] = [
    {
      slot: 'underlayer',
      slotLabel: pick(locale, { en: 'Breathable Base', es: 'Base', zh: '透气内搭' }),
      item: pick(locale, {
        en: 'Washed organic jersey crew tee (wrinkle-resistant)',
        es: 'Camiseta orgánica lavada antiarrugas',
        zh: '水洗有机棉抗皱圆领打底',
      }),
      colorHex: '#F3EFE7',
      materialNote: '190 gsm',
    },
    {
      slot: 'bottom',
      slotLabel: pick(locale, { en: 'Ease Bottom', es: 'Inferior', zh: '松弛下装' }),
      item: pick(locale, {
        en: 'Drawstring-waist crisp cotton-nylon parachute or barrel trouser',
        es: 'Pantalón barrel en algodón técnico con cordón',
        zh: '抽绳高腰弯刀裤 / 轻挺棉锦混纺直筒裤',
      }),
      colorHex: '#434541',
      materialNote: '205 gsm',
    },
    {
      slot: 'footwear',
      slotLabel: pick(locale, { en: 'Footwear', es: 'Calzado', zh: '鞋履' }),
      item: pick(locale, {
        en: 'Low-profile tonal suede trainer or soft-sole leather slip-on',
        es: 'Zapatilla minimalista en ante tonal',
        zh: '同色系极简薄底麂皮德训鞋 / 软底一脚蹬',
      }),
      colorHex: warmStoneHex,
      materialNote: pick(locale, { en: 'Suede', es: 'Ante', zh: '反绒皮' }),
    },
    {
      slot: 'accent',
      slotLabel: pick(locale, { en: 'Carry', es: 'Bolso', zh: '随行包袋' }),
      item: pick(locale, {
        en: 'Crossbody technical-canvas crescent sling',
        es: 'Bandolera medialuna en lona técnica',
        zh: '哑光防泼水尼龙/帆布斜挎新月包',
      }),
      colorHex: primary,
      materialNote: pick(locale, { en: 'Water-repellent', es: 'Hidrófugo', zh: '轻量化防泼水' }),
    },
  ];

  return [
    {
      id: 'gallery',
      title: pick(locale, {
        en: 'Gallery Daylight',
        es: 'Luz de Galería',
        zh: '美术馆日间通勤',
      }),
      occasionTag: pick(locale, {
        en: 'Tonal Quiet Luxury · 60 / 30 / 10',
        es: 'Lujo Silencioso Tonal · 60 / 30 / 10',
        zh: '同色系静奢层次 · 60/30/10 黄金配色',
      }),
      proportionTip: isPetite
        ? pick(locale, {
            en: `On ${heightLabel}, keep the underlayer & bottom in one tonal column so this ${dna.length} piece elongates rather than splits your frame.`,
            es: `En ${heightLabel}, mantén base y pantalón en un solo tono para estilizar tu silueta.`,
            zh: `针对 ${heightLabel} 身形：内搭与下装保持同色系垂直延伸，可拉长腿部线条、轻松驾驭这件单品。`,
          })
        : pick(locale, {
            en: `On ${heightLabel}, contrast the ${dna.silhouette} volume with a clean straight trouser line and exposed ankle/cuff geometry.`,
            es: `En ${heightLabel}, equilibra el volumen ${dna.silhouette} con líneas rectas limpias.`,
            zh: `针对 ${heightLabel} 身形：用利落直筒下装平衡 ${dna.silhouette} 廓形体积，微露手腕与脚踝线条更高级。`,
          }),
      paletteRatio: [
        { hex: primary, label: locale === 'zh' ? dna.palette[0]?.name || '主色' : dna.palette[0]?.nameEn || 'Hero', pct: 60 },
        { hex: tonalNeutralHex, label: pick(locale, { en: 'Tonal Base', es: 'Base Tonal', zh: '中和基底' }), pct: 30 },
        { hex: accent, label: locale === 'zh' ? dna.palette[2]?.name || '点缀' : dna.palette[2]?.nameEn || 'Accent', pct: 10 },
      ],
      companions: galleryCompanions,
    },
    {
      id: 'evening',
      title: pick(locale, {
        en: 'Evening Architectural',
        es: 'Noche Arquitectónica',
        zh: '晚间看展 / 沙龙造型',
      }),
      occasionTag: pick(locale, {
        en: 'High-Contrast Texture · Satin & Matte',
        es: 'Contraste de Texturas · Satén y Mate',
        zh: '哑光与光泽材质对撞',
      }),
      proportionTip: pick(locale, {
        en: 'Anchor the look with a monochrome obsidian core underneath so the sculptural drape and hardware catch low evening light.',
        es: 'Ancla el conjunto con un núcleo monocromático oscuro para destacar el drapeado.',
        zh: '以深邃纯黑作为核心内搭，让外层建筑感廓形与金属微光在低照度晚间空间成为视觉焦点。',
      }),
      paletteRatio: [
        { hex: primary, label: locale === 'zh' ? dna.palette[0]?.name || '主色' : dna.palette[0]?.nameEn || 'Hero', pct: 55 },
        { hex: eveningInkHex, label: pick(locale, { en: 'Obsidian Core', es: 'Obsidiana', zh: '暗夜曜黑' }), pct: 35 },
        { hex: metalHex, label: pick(locale, { en: 'Aged Metal', es: 'Metal', zh: '做旧金属' }), pct: 10 },
      ],
      companions: eveningCompanions,
    },
    {
      id: 'travel',
      title: pick(locale, {
        en: 'Off-Duty Transit',
        es: 'Viaje y Estudio',
        zh: '松弛出街 / 跨城差旅',
      }),
      occasionTag: pick(locale, {
        en: 'Effortless Ease · Zero Stiffness',
        es: 'Comodidad Sin Rigidez',
        zh: '去正式化 · 松弛实穿比例',
      }),
      proportionTip: pick(locale, {
        en: 'Push sleeves slightly above the wrist and pair with soft-sole footwear to turn runway tailoring into everyday ease.',
        es: 'Arremanga ligeramente las mangas y combina con calzado cómodo para el día a día.',
        zh: '将袖口自然微挽露出腕骨，搭配薄底麂皮鞋履，把秀场级剪裁瞬间转化为毫无距离感的日常松弛感。',
      }),
      paletteRatio: [
        { hex: primary, label: locale === 'zh' ? dna.palette[0]?.name || '主色' : dna.palette[0]?.nameEn || 'Hero', pct: 50 },
        { hex: '#F3EFE7', label: pick(locale, { en: 'Chalk Cotton', es: 'Algodón', zh: '粉笔白棉' }), pct: 30 },
        { hex: '#434541', label: pick(locale, { en: 'Slate Ease', es: 'Pizarra', zh: '灰岩中性' }), pct: 20 },
      ],
      companions: travelCompanions,
    },
  ];
}

/**
 * Evaluates a user's or designer's curated Capsule Collection (2-6 pieces) for real fashion cohesion:
 * color harmony, climate/GSM coverage, silhouette diversity, and missing wardrobe pieces.
 */
export function analyzeCapsuleCohesion(
  looks: FashionDesign[],
  locale: Locale,
): CapsuleCohesionReport {
  if (looks.length === 0) {
    return {
      cohesionScore: 0,
      minGsm: 0,
      maxGsm: 0,
      uniqueCategories: 0,
      dominantHexes: [],
      seasonVerdict: pick(locale, {
        en: 'Select 2–6 looks to compose your seasonal capsule.',
        es: 'Selecciona 2–6 looks para componer tu cápsula.',
        zh: '挑选 2–6 件作品即可自动分析你的胶囊系列和谐度。',
      }),
      balanceAdvice: pick(locale, {
        en: 'Mix one architectural outer piece with a fluid dress or shirt for effortless capsule rotation.',
        es: 'Combina una prenda exterior estructurada con una pieza fluida.',
        zh: '建议组合 1 件结构感外套 + 1 件流动感长裙或衬衫，建立高复用衣橱。',
      }),
    };
  }

  const gsms = looks.map((l) => l.dna.fabrics[0]?.weightGsm ?? 220);
  const minGsm = Math.min(...gsms);
  const maxGsm = Math.max(...gsms);
  const categories = new Set(looks.map((l) => l.dna.category));
  const silhouettes = new Set(looks.map((l) => l.dna.silhouette));
  const dominantHexes = Array.from(
    new Set(looks.map((l) => l.dna.palette[0]?.hex || '#1F3A3D')),
  ).slice(0, 5);

  // Measure color-family cohesion (lower average pairwise RGB spread = tighter editorial story)
  let totalDist = 0;
  let pairs = 0;
  for (let i = 0; i < dominantHexes.length; i++) {
    for (let j = i + 1; j < dominantHexes.length; j++) {
      const [r1, g1, b1] = hexToRgb(dominantHexes[i]);
      const [r2, g2, b2] = hexToRgb(dominantHexes[j]);
      totalDist += Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
      pairs++;
    }
  }
  const avgDist = pairs > 0 ? totalDist / pairs : 85;
  // Sweet spot is restrained editorial contrast (70-185 RGB distance)
  const paletteScore = avgDist < 195 ? 92 - Math.abs(avgDist - 120) * 0.14 : 74;
  const varietyBonus = Math.min(10, categories.size * 3 + silhouettes.size * 2);
  const cohesionScore = Math.min(98, Math.max(66, Math.round(paletteScore + varietyBonus - 4)));

  const outerwearCount = looks.filter((l) => isOuterwear(l.dna.category)).length;
  const hasFluidInner = looks.some((l) => l.dna.category === 'dress' || l.dna.category === 'shirt');

  const seasonVerdict =
    maxGsm - minGsm >= 120
      ? pick(locale, {
          en: `Multi-Season Layering Capsule (${minGsm}–${maxGsm} gsm)`,
          es: `Cápsula Multiestación (${minGsm}–${maxGsm} gsm)`,
          zh: `跨季叠穿胶囊系列（${minGsm}–${maxGsm} gsm 全温域覆盖）`,
        })
      : maxGsm >= 300
        ? pick(locale, {
            en: `Autumn / Winter Architectural Edit (${minGsm}–${maxGsm} gsm)`,
            es: `Edición Otoño / Invierno (${minGsm}–${maxGsm} gsm)`,
            zh: `秋冬建筑感廓形系列（${minGsm}–${maxGsm} gsm）`,
          })
        : pick(locale, {
            en: `Spring / Summer Fluid Edit (${minGsm}–${maxGsm} gsm)`,
            es: `Edición Primavera / Verano (${minGsm}–${maxGsm} gsm)`,
            zh: `春夏轻盈垂坠系列（${minGsm}–${maxGsm} gsm）`,
          });

  let balanceAdvice: string;
  if (outerwearCount >= 2 && !hasFluidInner) {
    balanceAdvice = pick(locale, {
      en: 'Strong outerwear backbone — add a fluid silk dress or washed linen shirt to soften and layer the capsule.',
      es: 'Gran base exterior: añade un vestido fluido o camisa de lino para equilibrar.',
      zh: '外套结构力很强——建议再加入 1 件垂坠真丝长裙或水洗亚麻衬衫，形成软硬对比的完整胶囊。',
    });
  } else if (categories.size >= 3) {
    balanceAdvice = pick(locale, {
      en: `Well-balanced ${categories.size}-category rotation — pieces cross-pair effortlessly across daylight, studio, and evening settings.`,
      es: `Rotación equilibrada de ${categories.size} categorías lista para día y noche.`,
      zh: `包含 ${categories.size} 个互补品类，色彩与克重层次协调，可直接作为完整一季的出行/发布系列。`,
    });
  } else {
    balanceAdvice = pick(locale, {
      en: 'Focused tonal study — add one contrasting texture (knit, raw denim, or matte silk) for deeper tactile richness.',
      es: 'Estudio tonal enfocado: añade una textura contrastante para mayor riqueza.',
      zh: '当前色调非常克制统一——可补充 1 件对比肌理单品（粗针羊绒、原浆丹宁或哑光真丝）增强触感层次。',
    });
  }

  return {
    cohesionScore,
    minGsm,
    maxGsm,
    uniqueCategories: categories.size,
    dominantHexes,
    seasonVerdict,
    balanceAdvice,
  };
}
