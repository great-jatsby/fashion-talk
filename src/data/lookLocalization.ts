import { DesignerProfile, FashionDesign, Locale } from '../types/fashion';

interface LocalizedLookEntry {
  titleEn: string;
  titleEs: string;
  titleZh: string;
  quoteEn: string;
  quoteEs: string;
  quoteZh: string;
}

const CURATED_LOOK_TRANSLATIONS: Record<string, LocalizedLookEntry> = {
  'ft-001-rain-night-trench': {
    titleEn: 'Rain-Night Ink-Teal Song Collar Trench',
    titleEs: 'Gabardina Verde Tinta con Cuello Song',
    titleZh: '雨夜墨青 · 宋领解构风衣',
    quoteEn:
      'A translucent couture trench you could wear on a rainy midnight walk in Tokyo — heavy ink-teal matte silk layered with sheer organza, Song-era stand collar, asymmetric frog buttons, and an ankle-grazing belt.',
    quoteEs:
      'Una gabardina translúcida de alta costura para caminar bajo la lluvia nocturna en Tokio: seda mate verde tinta con organza ligera, cuello Song, botones anudados asimétricos y cinturón largo.',
    quoteZh:
      '我想要一件雨夜去东京便利店也能穿出高定感的半透明风衣，墨青色重磅真丝拼接轻纱，带一点宋代立领和不对称盘扣，腰带要长到可以随风飘。',
  },
  'ft-002-sculpted-oat-blazer': {
    titleEn: 'Sculpted Oat Architectural Blazer',
    titleEs: 'Blazer Arquitectónico Avena Esculpido',
    titleZh: '雕塑燕麦 · 建筑收腰西装',
    quoteEn:
      'Tailor a warm oat-beige wool blazer crisp as gallery stone — slightly extended shoulders for quiet strength, sculpted origami waist darts, zero visible buttons, and a subtle diagonal wrap closure.',
    quoteEs:
      'Un blazer de lana color avena cálida tan preciso como la arquitectura: hombros sutilmente extendidos, cintura entallada con pinzas de origami, sin botones visibles y cierre diagonal oculto.',
    quoteZh:
      '帮我设计一件像建筑一样利落的燕麦色羊毛西装，肩线微宽带一点力量感，但腰部要自然捏褶收进去，不要扣子，用一根隐形搭扣和微斜不对称门襟。',
  },
  'ft-003-alpine-mist-shell': {
    titleEn: 'Alpine Mist Deconstructed Shell Jacket',
    titleEs: 'Chaqueta Técnica Niebla Alpina',
    titleZh: '山雾机能 · 解构冲锋短夹克',
    quoteEn:
      'A cropped technical shell equally at home in a contemporary museum or an alpine trail — slate ripstop nylon punctuated by razor-sharp vermilion waterproof zippers, tall funnel collar, and articulated sleeves.',
    quoteEs:
      'Una chaqueta técnica corta pensada tanto para una galería como para la montaña: nailon gris pizarra con cremalleras selladas en bermellón, cuello alto protector y mangas articuladas.',
    quoteZh:
      '来一件可以穿去美术馆也能去徒步的机能短夹克，灰岩色拼接一点高饱和朱砂红拉链压胶，高漏斗领能护住下巴，胸前有两个立体工装风琴袋，袖子要有弯刀弧度。',
  },
  'ft-004-refracted-crimson-dress': {
    titleEn: 'Refracted Crimson Origami Pleat Gown',
    titleEs: 'Vestido Carmesí Plisado Origami',
    titleZh: '折光绯红 · 雕塑压褶长裙',
    quoteEn:
      'Imagine a glazed crimson maxi gown folded like architectural origami — sleeveless asymmetric halter neckline, radiating micro-pleats, a restrained geometric waist cutout, and a fluid kinetic hem.',
    quoteEs:
      'Imagina un vestido largo carmesí esmaltado como origami arquitectónico: escote asimétrico sin mangas, microplisado radial, una abertura geométrica sutil en la cintura y caída fluida.',
    quoteZh:
      '想象一条像建筑折纸一样的暗绯红长裙，无袖挂脖不对称肩线，全身是细密的立体压褶，腰侧有一处克制的几何镂空，走动时裙摆像水波一样散开。',
  },
  'ft-005-upcycled-indigo-coat': {
    titleEn: 'Upcycled Raw Indigo Patchwork Coat',
    titleEs: 'Abrigo Patchwork Índigo Reciclado',
    titleZh: '靛蓝拼贴 · 再造原牛毛边大衣',
    quoteEn:
      'Reborn from archival selvedge denim — an oversized patchwork midi coat alternating raw and washed indigo panels, exposed artisan raw seams, copper topstitching, and silver thread cuff embroidery.',
    quoteEs:
      'Renacido de mezclilla reciclada: un abrigo amplio en tonos índigo crudo y lavado con costuras deshilachadas a mano, pespuntes en cobre y bordado abstracto plateado en puños.',
    quoteZh:
      '想把旧牛仔裤改造成一件超有态度的大廓形长风衣，深浅不同的靛蓝手工拼接，保留自然的做旧毛边和明线车缝，再加一点银线抽象刺绣在后背和袖口。',
  },
  'ft-006-moonlight-linen-shirt': {
    titleEn: 'Moonlight Cloud Bell-Sleeve Linen Shirt',
    titleEs: 'Camisa de Lino Luz de Luna',
    titleZh: '月白浮云 · 宽松喇叭袖亚麻衬衫',
    quoteEn:
      'Light as a coastal breeze in moonlight ivory — washed Belgian linen blended with silk, gently flared bell sleeves, a soft gathered V-neck with mother-of-pearl buttons, completely weightless.',
    quoteEs:
      'Ligera como la brisa marina en blanco luna: lino belga lavado con seda, mangas ligeramente acampanadas, escote en V fruncido a mano y botones de nácar natural.',
    quoteZh:
      '给我一件像夏天海风一样的月白色宽松衬衫，水洗亚麻混纺真丝，袖子做成微微散开的喇叭袖，V 领口不要太深，带一点手工抽褶和贝壳纽扣，穿上去完全没束缚感。',
  },
  'ft-007-obsidian-leather-coat': {
    titleEn: 'Obsidian Pagoda-Shoulder Zip Leather Coat',
    titleEs: 'Abrigo de Piel Obsidiana con Cremallera Oblicua',
    titleZh: '暗廊曜石 · 宝塔肩斜拉链皮大衣',
    quoteEn:
      'Cold as a brutalist corridor — vegetable-tanned obsidian lambskin overcoat with sharp pagoda shoulders, a diagonal oxidized silver zipper, wide leather belt, and matte wool hemline layers.',
    quoteEs:
      'Sobrio como una galería brutalista: abrigo largo de piel de cordero negra curtida vegetalmente, hombros estructurados, cremallera diagonal en plata oxidada y bajo de lana mate.',
    quoteZh:
      '我想做一件像暗黑建筑走廊一样冷峻的做旧小羊皮长风衣，肩线要有锐利的宝塔肩结构，胸前一道斜切氧化银拉链，腰间配宽皮带，下摆露出不对称哑光羊毛叠层。',
  },
  'ft-008-smoked-plum-organza': {
    titleEn: 'Smoked Plum Layered Organza Cape Dress',
    titleEs: 'Vestido Capa de Organza Ciruela Ahumada',
    titleZh: '暮雾梅紫 · 欧根纱浮影斗篷裙',
    quoteEn:
      'Like a glass conservatory at dusk — a tailored matte silk smoked-plum column dress veiled in a weightless sheer organza floating cape with delicate silver geometric cuff embroidery.',
    quoteEs:
      'Como un invernadero de cristal al atardecer: vestido columna en seda mate color ciruela ahumada cubierto por una capa etérea de organza translúcida con bordado geométrico en plata.',
    quoteZh:
      '帮我做一条像黄昏玻璃温室一样的烟雾梅紫色连衣裙，里面是合体哑光真丝立领长裙，外面罩一层轻到像雾气一样的半透明欧根纱斗篷，袖口带一点极简银线几何刺绣。',
  },
  'ft-009-moss-ribbed-knit': {
    titleEn: 'Moss-Olive Asymmetric Ribbed Cashmere Knit',
    titleEs: 'Suéter de Cachemir Musgo Asimétrico',
    titleZh: '松烟苔绿 · 不对称镂空粗针毛衣',
    quoteEn:
      'Built for quiet autumn mornings in a cedar studio — chunky ribbed moss-olive cashmere with an oversized asymmetric funnel collar, subtle collarbone cutout, and extra-long flared cuffs.',
    quoteEs:
      'Pensado para mañanas serenas de otoño: punto grueso de cachemir verde musgo con cuello embudo asimétrico amplio, sutil abertura en la clavícula y mangas largas acampanadas.',
    quoteZh:
      '想做一件秋天清晨在木屋里喝咖啡穿的松烟苔绿色粗针羊绒毛衣，超大不对称漏斗翻领，锁骨处留一点克制的斜向镂空，袖子要长到手背并微微散开。',
  },
  'ft-010-silver-origami-puffer': {
    titleEn: 'Silver-Mist Origami Architectural Puffer Cape',
    titleEs: 'Capa Plumífera Origami Gris Niebla',
    titleZh: '云端银雾 · 建筑折纸短羽绒斗篷',
    quoteEn:
      'What if a minimalist architect designed winter outerwear? Matte silver-mist technical nylon sculpted into geometric origami down baffles, cropped cape proportion, and a high wind-shielding stand collar.',
    quoteEs:
      '¿Y si un arquitecto minimalista diseñara una prenda de invierno? Nailon técnico gris niebla esculpido en paneles geométricos de origami, silueta capa corta y cuello alto protector.',
    quoteZh:
      '如果让极简建筑师来做一件冬季羽绒服会是什么样？银雾灰色哑光科技尼龙，像折纸一样的菱格立体充绒结构，短款大斗篷比例，高耸立领能挡住雪地寒风。',
  },
};

export function getLocalizedTitle(design: FashionDesign, locale: Locale): string {
  const curated = design.slug ? CURATED_LOOK_TRANSLATIONS[design.slug] : undefined;
  // If user actively mutated the design beyond its original curated quote, trust the live generated title
  const isUnmodifiedCurated =
    Boolean(curated) &&
    (design.versions.length <= 1 || design.voiceQuote === curated?.quoteZh);

  if (isUnmodifiedCurated && curated) {
    if (locale === 'zh') return curated.titleZh;
    if (locale === 'es') return curated.titleEs;
    return curated.titleEn;
  }
  return locale === 'zh' ? design.title : design.titleEn || design.title;
}

export function getLocalizedVoiceQuote(design: FashionDesign, locale: Locale): string {
  const curated = design.slug ? CURATED_LOOK_TRANSLATIONS[design.slug] : undefined;
  const isUnmodifiedCurated =
    Boolean(curated) &&
    (design.versions.length <= 1 || design.voiceQuote === curated?.quoteZh);

  if (isUnmodifiedCurated && curated) {
    if (locale === 'zh') return curated.quoteZh;
    if (locale === 'es') return curated.quoteEs;
    return curated.quoteEn;
  }
  return design.voiceQuote;
}

const DEFAULT_BOILERPLATE_EN = 'Independent voice-first fashion creator on Fashion Talk.';
const DEFAULT_BOILERPLATE_ES = 'Creador independiente de moda por voz en Fashion Talk.';
const DEFAULT_BOILERPLATE_ZH = 'Fashion Talk 独立语音时尚创作者。';

export function getLocalizedDesignerBio(profile: DesignerProfile, locale: Locale): string {
  const baseBio = (profile.bio || '').trim();
  const hasCustomPrimaryBio = Boolean(baseBio) && baseBio !== DEFAULT_BOILERPLATE_EN;

  if (locale === 'es' && profile.bioEs) {
    const es = profile.bioEs.trim();
    if (es && !(hasCustomPrimaryBio && es === DEFAULT_BOILERPLATE_ES)) {
      return es;
    }
  }
  if (locale === 'zh' && profile.bioZh) {
    const zh = profile.bioZh.trim();
    if (zh && !(hasCustomPrimaryBio && zh === DEFAULT_BOILERPLATE_ZH)) {
      return zh;
    }
  }
  return baseBio || DEFAULT_BOILERPLATE_EN;
}

export function buildReadableBioTemplates(
  params: { displayName: string; specialty: string; location: string },
  locale: Locale,
): Array<{ id: string; label: string; text: string }> {
  const name = params.displayName.trim() || 'Our Atelier';
  const spec = params.specialty.trim() || 'Contemporary Tailoring';
  const loc = params.location.trim() || 'Global Atelier';

  if (locale === 'zh') {
    return [
      {
        id: 'craft',
        label: '工艺与身形理念',
        text: `${name} 立足于 ${loc}，专注于${spec}与小批量天然面料研发。\n每一件版型均针对 155–182cm 不同骨架做真实衣长落点测算，支持下单前定制改短与专属袖长微调。`,
      },
      {
        id: 'bespoke',
        label: '定制与防退货承诺',
        text: `我们坚持「先看清每一处剪裁与克重，再按真实身高定做」的慢时尚原则。\n基于 ${loc} 独立样衣房，${name} 提供${spec}单件改款与 15 件同身形小单拼制，减少尺码不合带来的退换浪费。`,
      },
      {
        id: 'minimal',
        label: '极简买手名片风',
        text: `${loc} 独立时装工作室 · 主打${spec}。\n全系公开面料克重（GSM）与 XS–XL 实测推码表，开放买手选款、联名企划与个人定制预约。`,
      },
    ];
  }

  if (locale === 'es') {
    return [
      {
        id: 'craft',
        label: 'Artesanía y Ajuste',
        text: `${name} es un estudio independiente en ${loc} dedicado a ${spec}.\nCada silueta está calibrada para estaturas de 155 a 182 cm con ajuste de largo a medida antes del envío.`,
      },
      {
        id: 'bespoke',
        label: 'Moda Lenta a Medida',
        text: `Diseñamos cápsulas de bajo mínimo con gramaje GSM transparente y pruebas reales de proporción.\nAbiertos a encargos personalizados y colaboraciones desde ${loc}.`,
      },
      {
        id: 'minimal',
        label: 'Editorial Conciso',
        text: `Atelier independiente en ${loc} · ${spec}.\nFichas técnicas abiertas XS–XL, verificación de altura en vivo y ajustes a medida.`,
      },
    ];
  }

  return [
    {
      id: 'craft',
      label: 'Craft & Fit Philosophy',
      text: `${name} is an independent atelier based in ${loc}, specializing in ${spec}.\nEvery silhouette is proportion-tested across 155–182 cm frames, with custom hem and sleeve alterations available before dispatch.`,
    },
    {
      id: 'bespoke',
      label: 'Slow-Fashion & Zero-Waste',
      text: `We believe garments should fit your real height on the first arrival — not after two returns.\nWorking in small batches out of ${loc}, ${name} pairs transparent fabric GSM specs with made-to-measure length adjustments.`,
    },
    {
      id: 'minimal',
      label: 'Clean Buyer Monograph',
      text: `Independent fashion studio in ${loc} · ${spec}.\nOpen Garment DNA specs, 150–190 cm height-fit verification, and bespoke commissions.`,
    },
  ];
}
