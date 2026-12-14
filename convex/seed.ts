import { internalMutation } from './_generated/server';

const INITIAL_LOOKS = [
  {
    slug: 'ft-001-rain-night-trench',
    issueCode: 'FT-001',
    title: '雨夜墨青 · 宋领解构风衣',
    titleEn: 'Rain-Night Ink-Teal Song Collar Trench',
    voiceQuote:
      '我想要一件雨夜去东京便利店也能穿出高定感的半透明风衣，墨青色重磅真丝拼接轻纱，带一点宋代立领和不对称盘扣，腰带要长到可以随风飘。',
    authorHandle: '@lin_atelier',
    backdropMood: 'paper',
    customImageUrl: '/looks/look-01-rain-trench.jpg',
    likes: 148,
    remixes: 29,
    featured: true,
    dna: {
      category: 'trench',
      silhouette: 'oversized',
      collar: 'mandarin',
      sleeves: 'wide',
      length: 'maxi',
      primaryTexture: 'silk',
      palette: [
        { name: '雨夜墨青', nameEn: 'Rain Ink Teal', hex: '#1F3A3D', role: 'primary' as const },
        { name: '雾银灰纱', nameEn: 'Mist Organza', hex: '#A5B2B5', role: 'secondary' as const },
        { name: '旧铜暗金', nameEn: 'Aged Brass', hex: '#A87D4B', role: 'accent' as const },
      ],
      fabrics: [
        { name: '重磅哑光桑蚕丝', nameEn: 'Heavy Matte Mulberry Silk', percentage: 68, texture: 'silk', weightGsm: 240 },
        { name: '半透明真丝欧根纱', nameEn: 'Sheer Silk Organza', percentage: 32, texture: 'organza', weightGsm: 65 },
      ],
      details: ['frog-buttons', 'belt', 'asymmetric-hem', 'layered-panel'],
      styleTags: ['新中式', '雨夜都市', '解构主义', '飘逸高定'],
      season: 'AW / 春秋雨季',
      occasion: '夜间漫步 · 展览开幕 · 都市先锋穿搭',
      constructionNotes: [
        '4.5cm 宋代微弧硬挺立领，内置轻质真丝衬维持领座立体度',
        '右前片采用三组手工斜向细绳盘扣，左侧保留解构暗门襟',
        '下摆外层覆半透明墨雾欧根纱，行走时产生双层水墨流动感',
        '加长 220cm 垂坠腰带，可自由系结或自然垂落',
      ],
      stylingNotes: '内搭极简象牙白罗纹高领针织与垂感黑阔腿裤，配厚底方头皮靴，突出风衣的东方建筑感。',
      imagePrompt:
        'Editorial fashion photography, full-length lookbook shot of an avant-garde Neo-Chinese deconstructed maxi trench coat in deep ink-teal heavy matte silk layered with misty translucent organza hem, crisp Song-dynasty mandarin stand collar, asymmetric handmade knotted frog buttons, extra-long flowing waist belt --ar 3:4',
    },
  },
  {
    slug: 'ft-002-sculpted-oat-blazer',
    issueCode: 'FT-002',
    title: '雕塑燕麦 · 建筑收腰西装',
    titleEn: 'Sculpted Oat Architectural Blazer',
    voiceQuote:
      '帮我设计一件像建筑一样利落的燕麦色羊毛西装，肩线微宽带一点力量感，但腰部要自然捏褶收进去，不要扣子，用一根隐形搭扣和微斜不对称门襟。',
    authorHandle: '@mira_studio',
    backdropMood: 'paper',
    customImageUrl: '/looks/look-02-oat-blazer.jpg',
    likes: 112,
    remixes: 19,
    featured: true,
    dna: {
      category: 'blazer',
      silhouette: 'architectural',
      collar: 'asymmetric',
      sleeves: 'structured',
      length: 'hip',
      primaryTexture: 'wool',
      palette: [
        { name: '暖燕麦白', nameEn: 'Warm Oat', hex: '#D8CEBE', role: 'primary' as const },
        { name: '深浓缩棕', nameEn: 'Espresso Ink', hex: '#3B2F28', role: 'secondary' as const },
        { name: '香槟哑银', nameEn: 'Muted Silver', hex: '#B9B5AE', role: 'accent' as const },
      ],
      fabrics: [
        { name: '高支美利奴精纺羊毛', nameEn: 'Super 140s Merino Wool', percentage: 88, texture: 'wool', weightGsm: 310 },
        { name: '铜氨丝高级里布', nameEn: 'Cupro Bemberg Lining', percentage: 12, texture: 'silk', weightGsm: 95 },
      ],
      details: ['pleats', 'asymmetric-hem', 'layered-panel'],
      styleTags: ['静奢风', '建筑廓形', '极简职场', '高支羊毛'],
      season: 'AW / 四季通勤',
      occasion: '画廊沙龙 · 重要提案 · 日常静奢',
      constructionNotes: [
        '微延展 1.8cm 雕塑肩垫，打造柔和的建筑直线肩部轮廓',
        '腰部采用双向手缝立体省道与隐藏式暗钩闭合，视觉无多余五金',
        '前门襟 12 度斜裁不对称重叠，呈现高级雕塑折纸感',
      ],
      stylingNotes: '搭配同色系阔腿西裤或深棕丝绸吊带长裙，颈间留白即可拥有极强存在感。',
      imagePrompt:
        'High-fashion minimal studio editorial of a sculpted warm oat-beige architectural wool blazer, slightly extended structured shoulders, cinched pleated waist with hidden closure, crisp asymmetric wrap lapel --ar 3:4',
    },
  },
  {
    slug: 'ft-003-alpine-mist-shell',
    issueCode: 'FT-003',
    title: '山雾机能 · 解构冲锋短夹克',
    titleEn: 'Alpine Mist Deconstructed Shell Jacket',
    voiceQuote:
      '来一件可以穿去美术馆也能去徒步的机能短夹克，灰岩色拼接一点高饱和朱砂红拉链压胶，高漏斗领能护住下巴，胸前有两个立体工装风琴袋，袖子要有弯刀弧度。',
    authorHandle: '@kuro_tech',
    backdropMood: 'concrete',
    customImageUrl: '/looks/look-03-alpine-shell.jpg',
    likes: 94,
    remixes: 24,
    featured: true,
    dna: {
      category: 'jacket',
      silhouette: 'cropped',
      collar: 'funnel',
      sleeves: 'raglan',
      length: 'cropped',
      primaryTexture: 'techwear',
      palette: [
        { name: '高山灰岩', nameEn: 'Alpine Slate', hex: '#4B5257', role: 'primary' as const },
        { name: '石墨炭黑', nameEn: 'Graphite Black', hex: '#1C1E20', role: 'secondary' as const },
        { name: '信号朱砂', nameEn: 'Signal Vermilion', hex: '#D6452E', role: 'accent' as const },
      ],
      fabrics: [
        { name: '3L 防风防水微格尼龙', nameEn: '3L Ripstop Technical Shell', percentage: 82, texture: 'techwear', weightGsm: 185 },
        { name: '耐磨弹力考杜拉拼接', nameEn: 'Stretch Cordura Panel', percentage: 18, texture: 'techwear', weightGsm: 260 },
      ],
      details: ['zipper', 'cargo-pockets', 'layered-panel'],
      styleTags: ['都市机能', 'Gorpcore', '短款比例', '红黑撞色'],
      season: 'AW / 户外多变气候',
      occasion: '轻户外 · 都市骑行 · 先锋街头',
      constructionNotes: [
        '前中与腋下均配置朱砂红压胶防水双头拉链，兼顾透气与视觉冲击',
        '3D 人体工学弯刀袖省道设计，抬臂无束缚并形成硬朗轮廓',
        '9cm 可调节立式漏斗护领，内置抽绳隐形收纳仓',
      ],
      stylingNotes: '下装搭配降落伞尼龙长裤或解构丹宁裙，通过短款衣长拉高腰线。',
      imagePrompt:
        'Contemporary gorpcore fashion editorial of a cropped architectural technical shell jacket in alpine slate grey and graphite black with razor-sharp vermilion red waterproof taped zippers --ar 3:4',
    },
  },
  {
    slug: 'ft-004-refracted-crimson-dress',
    issueCode: 'FT-004',
    title: '折光绯红 · 雕塑压褶长裙',
    titleEn: 'Refracted Crimson Origami Pleat Dress',
    voiceQuote:
      '想象一条像建筑折纸一样的暗绯红长裙，无袖挂脖不对称肩线，全身是细密的立体压褶，腰侧有一处克制的几何镂空，走动时裙摆像水波一样散开。',
    authorHandle: '@sora_folds',
    backdropMood: 'midnight',
    customImageUrl: '/looks/look-04-crimson-dress.jpg',
    likes: 176,
    remixes: 37,
    featured: true,
    dna: {
      category: 'dress',
      silhouette: 'draped',
      collar: 'asymmetric',
      sleeves: 'sleeveless',
      length: 'maxi',
      primaryTexture: 'organza',
      palette: [
        { name: '深绯釉红', nameEn: 'Glazed Crimson', hex: '#8F2429', role: 'primary' as const },
        { name: '勃艮第影', nameEn: 'Burgundy Shadow', hex: '#4A1217', role: 'secondary' as const },
        { name: '珍珠微光', nameEn: 'Pearl Sheen', hex: '#EDE4DA', role: 'accent' as const },
      ],
      fabrics: [
        { name: '高温定型金属感压褶丝', nameEn: 'Heat-Set Micro-Pleated Silk Blend', percentage: 75, texture: 'organza', weightGsm: 120 },
        { name: '弹力真丝双绉内衬', nameEn: 'Stretch Silk Crepe Lining', percentage: 25, texture: 'silk', weightGsm: 110 },
      ],
      details: ['pleats', 'cutout', 'asymmetric-hem'],
      styleTags: ['雕塑压褶', '礼服美学', '东方釉色', '流动轮廓'],
      season: 'SS / 晚宴与秀场',
      occasion: '晚宴派对 · 艺术展演 · 个人大片',
      constructionNotes: [
        '采用 3mm 渐进式风琴压褶工艺，从肩部自然向裙摆放射展开',
        '右侧高腰处保留 7cm 几何三角镂空，用真丝包边工艺防变形',
        '单侧斜肩垂坠飘带可绕颈或自然滑落肩背',
      ],
      stylingNotes: '只需一对极简银质耳骨夹与细带凉鞋，让绯红褶皱的光影变化成为全身焦点。',
      imagePrompt:
        'High-fashion runway lookbook of a sculptural glazed crimson maxi dress with architectural micro origami pleats radiating from an asymmetric sleeveless neckline, subtle geometric side waist cutout --ar 3:4',
    },
  },
  {
    slug: 'ft-005-upcycled-indigo-coat',
    issueCode: 'FT-005',
    title: '靛蓝拼贴 · 再造原牛毛边大衣',
    titleEn: 'Upcycled Raw Indigo Patchwork Coat',
    voiceQuote:
      '想把旧牛仔裤改造成一件超有态度的大廓形长风衣，深浅不同的靛蓝手工拼接，保留自然的做旧毛边和明线车缝，再加一点银线抽象刺绣在后背和袖口。',
    authorHandle: '@denim_reborn',
    backdropMood: 'paper',
    customImageUrl: '/looks/look-05-indigo-coat.jpg',
    likes: 89,
    remixes: 15,
    featured: false,
    dna: {
      category: 'coat',
      silhouette: 'oversized',
      collar: 'lapel',
      sleeves: 'wide',
      length: 'midi',
      primaryTexture: 'denim',
      palette: [
        { name: '赤耳原靛', nameEn: 'Raw Selvedge Indigo', hex: '#233554', role: 'primary' as const },
        { name: '水洗云蓝', nameEn: 'Washed Cloud Blue', hex: '#6C85A6', role: 'secondary' as const },
        { name: '赤铜明线', nameEn: 'Copper Topstitch', hex: '#C67B48', role: 'accent' as const },
      ],
      fabrics: [
        { name: '13oz 回收赤耳单宁', nameEn: '13oz Upcycled Selvedge Denim', percentage: 92, texture: 'denim', weightGsm: 440 },
        { name: '粗纺有机棉斜纹衬', nameEn: 'Organic Cotton Twill', percentage: 8, texture: 'linen', weightGsm: 210 },
      ],
      details: ['raw-edge', 'layered-panel', 'embroidery', 'cargo-pockets'],
      styleTags: ['可持续再造', '手工丹宁', '街头高定', '毛边解构'],
      season: 'AW / 跨季外套',
      occasion: '音乐节 · 创意市集 · 街头街拍',
      constructionNotes: [
        '使用三种深浅水洗度回收单宁片，以错位几何拼贴构建建筑肌理',
        '所有接缝处采用外露毛边 + 双针赤铜明线加固，越穿越具复古层次',
        '袖口与衣身下段手工绣制抽象星轨银线刺绣',
      ],
      stylingNotes: '内搭白色粗针背心或黑色皮裙，脚踩做旧德比鞋，尽显可持续工坊态度。',
      imagePrompt:
        'Editorial street-couture lookbook of an oversized upcycled raw indigo denim patchwork midi coat, alternating dark selvedge and washed pale blue denim panels, frayed raw seams --ar 3:4',
    },
  },
  {
    slug: 'ft-006-moonlight-linen-shirt',
    issueCode: 'FT-006',
    title: '月白浮云 · 宽松喇叭袖亚麻衬衫',
    titleEn: 'Moonlight Cloud Bell-Sleeve Linen Shirt',
    voiceQuote:
      '给我一件像夏天海风一样的月白色宽松衬衫，水洗亚麻混纺真丝，袖子做成微微散开的喇叭袖，V 领口不要太深，带一点手工抽褶和贝壳纽扣，穿上去完全没束缚感。',
    authorHandle: '@yuebai_daily',
    backdropMood: 'paper',
    customImageUrl: '/looks/look-06-linen-shirt.jpg',
    likes: 121,
    remixes: 22,
    featured: false,
    dna: {
      category: 'shirt',
      silhouette: 'draped',
      collar: 'v-neck',
      sleeves: 'bell',
      length: 'hip',
      primaryTexture: 'linen',
      palette: [
        { name: '月光米白', nameEn: 'Moonlight Ivory', hex: '#EAE5DA', role: 'primary' as const },
        { name: '海盐淡沙', nameEn: 'Sea Salt Sand', hex: '#C9BFA9', role: 'secondary' as const },
        { name: '天然母贝', nameEn: 'Mother of Pearl', hex: '#8E887B', role: 'accent' as const },
      ],
      fabrics: [
        { name: '比利时水洗长纤亚麻', nameEn: 'Belgian Washed Long-Staple Linen', percentage: 70, texture: 'linen', weightGsm: 155 },
        { name: '桑蚕丝混纺纱', nameEn: 'Mulberry Silk Blend', percentage: 30, texture: 'silk', weightGsm: 110 },
      ],
      details: ['pleats', 'asymmetric-hem'],
      styleTags: ['松弛度假', '天然亚麻', '东方留白', '轻盈日常'],
      season: 'SS / 春夏透气',
      occasion: '海边度假 · 咖啡馆阅读 · 周末散步',
      constructionNotes: [
        '前领口采用无领座 V 型自然开襟，辅以细腻手工缩褶增加垂感',
        '肘部以下自然舒展的微喇叭袖，配开衩袖口与天然母贝扣',
        '前短后长弧形下摆，塞入腰间或自然垂放皆具空气感',
      ],
      stylingNotes: '随意配一条卡其亚麻阔腿裤或水洗浅灰牛仔裤，赤足凉拖即成 effortless chic。',
      imagePrompt:
        'Soft sunlit editorial lookbook of a relaxed moonlight-ivory washed linen-silk blend shirt with gently flared bell sleeves, shallow gathered V-neck --ar 3:4',
    },
  },
  {
    slug: 'ft-007-obsidian-leather-coat',
    issueCode: 'FT-007',
    title: '暗廊曜石 · 宝塔肩斜拉链皮大衣',
    titleEn: 'Obsidian Pagoda-Shoulder Zip Leather Coat',
    voiceQuote:
      '我想做一件像暗黑建筑走廊一样冷峻的做旧小羊皮长风衣，肩线要有锐利的宝塔肩结构，胸前一道斜切氧化银拉链，腰间配宽皮带，下摆露出不对称哑光羊毛叠层。',
    authorHandle: '@noir_form',
    backdropMood: 'midnight',
    customImageUrl: '/looks/look-07-obsidian-leather.jpg',
    likes: 163,
    remixes: 31,
    featured: true,
    dna: {
      category: 'coat',
      silhouette: 'architectural',
      collar: 'funnel',
      sleeves: 'structured',
      length: 'maxi',
      primaryTexture: 'leather',
      palette: [
        { name: '曜石炭黑', nameEn: 'Obsidian Noir', hex: '#191A1C', role: 'primary' as const },
        { name: '冷灰岩影', nameEn: 'Slate Shadow', hex: '#4B4E53', role: 'secondary' as const },
        { name: '氧化冷银', nameEn: 'Oxidized Silver', hex: '#B4B8BE', role: 'accent' as const },
      ],
      fabrics: [
        { name: '植鞣做旧小羊皮', nameEn: 'Vegetable-Tanned Lambskin', percentage: 82, texture: 'leather', weightGsm: 520 },
        { name: '精纺哑光黑羊毛拼接', nameEn: 'Matte Black Worsted Wool', percentage: 18, texture: 'wool', weightGsm: 320 },
      ],
      details: ['zipper', 'belt', 'layered-panel', 'asymmetric-hem'],
      styleTags: ['暗黑先锋', '建筑肩线', '植鞣皮革', '冷峻廓形'],
      season: 'AW / 冬季先锋',
      occasion: '夜场看秀 · 当代画廊 · 极简街头',
      constructionNotes: [
        '微上翘建筑宝塔肩垫配合高护颈立领，塑造极强纵向气场',
        '斜向 8 号氧化银工业金属拉链贯穿前片，兼顾穿脱与锋利分割',
        '下摆内接不对称哑光羊毛飘片，弱化纯皮衣的沉重感',
      ],
      stylingNotes: '全黑同色系叠加短靴，让皮革肌理与建筑阴影自己说话。',
      imagePrompt:
        'Avant-garde runway editorial portrait of an obsidian black distressed lambskin long coat with sharp pagoda shoulders, diagonal oxidized silver zipper, wide waist belt, layered wool hem --ar 3:4',
    },
  },
  {
    slug: 'ft-008-smoked-plum-organza',
    issueCode: 'FT-008',
    title: '暮雾梅紫 · 欧根纱浮影斗篷裙',
    titleEn: 'Smoked Plum Layered Organza Cape Dress',
    voiceQuote:
      '帮我做一条像黄昏玻璃温室一样的烟雾梅紫色连衣裙，里面是合体哑光真丝立领长裙，外面罩一层轻到像雾气一样的半透明欧根纱斗篷，袖口带一点极简银线几何刺绣。',
    authorHandle: '@mist_couture',
    backdropMood: 'midnight',
    customImageUrl: '/looks/look-08-plum-organza.jpg',
    likes: 134,
    remixes: 26,
    featured: true,
    dna: {
      category: 'dress',
      silhouette: 'draped',
      collar: 'mandarin',
      sleeves: 'wide',
      length: 'midi',
      primaryTexture: 'organza',
      palette: [
        { name: '烟雾梅紫', nameEn: 'Smoked Plum', hex: '#563D57', role: 'primary' as const },
        { name: '灰调丁香', nameEn: 'Ash Lilac', hex: '#A999AD', role: 'secondary' as const },
        { name: '银雾细线', nameEn: 'Silver Mist', hex: '#D4D6DC', role: 'accent' as const },
      ],
      fabrics: [
        { name: '半透明桑蚕丝欧根纱', nameEn: 'Translucent Silk Organza', percentage: 60, texture: 'organza', weightGsm: 62 },
        { name: '哑光重磅真丝素绉缎', nameEn: 'Heavy Matte Silk Satin', percentage: 40, texture: 'silk', weightGsm: 215 },
      ],
      details: ['layered-panel', 'embroidery', 'asymmetric-hem'],
      styleTags: ['空灵叠穿', '欧根纱', '诗意高定', '暮色美学'],
      season: 'SS / 春秋晚场',
      occasion: '艺术首映 · 音乐会 · 诗意度假',
      constructionNotes: [
        '外层整片弧裁欧根纱斗篷从立领处自然悬垂，无多余接缝破坏通透感',
        '内层合体素绉缎勾勒清晰骨架，形成虚实叠影层次',
        '袖口手工绣制 3cm 银线几何折线暗纹',
      ],
      stylingNotes: '赤足或搭配极细金属感凉鞋，让多层轻纱在自然光下折射暮紫色光晕。',
      imagePrompt:
        'Dreamlike couture editorial portrait of a smoked-plum and ash-lilac layered silk organza midi cape-dress, ethereal sheer floating cape over structured matte silk bodice, silver cuff embroidery --ar 3:4',
    },
  },
  {
    slug: 'ft-009-moss-ribbed-knit',
    issueCode: 'FT-009',
    title: '松烟苔绿 · 不对称镂空粗针毛衣',
    titleEn: 'Moss-Olive Asymmetric Ribbed Cashmere Knit',
    voiceQuote:
      '想做一件秋天清晨在木屋里喝咖啡穿的松烟苔绿色粗针羊绒毛衣，超大不对称漏斗翻领，锁骨处留一点克制的斜向镂空，袖子要长到手背并微微散开。',
    authorHandle: '@kigi_knit',
    backdropMood: 'paper',
    customImageUrl: '/looks/look-09-moss-knit.jpg',
    likes: 158,
    remixes: 27,
    featured: true,
    dna: {
      category: 'hoodie',
      silhouette: 'draped',
      collar: 'funnel',
      sleeves: 'bell',
      length: 'hip',
      primaryTexture: 'knit',
      palette: [
        { name: '松烟苔绿', nameEn: 'Moss Olive', hex: '#555E4A', role: 'primary' as const },
        { name: '烟熏鼠尾草', nameEn: 'Smoked Sage', hex: '#9CA690', role: 'secondary' as const },
        { name: '深炭羊毛灰', nameEn: 'Charcoal Wool', hex: '#2F3230', role: 'accent' as const },
      ],
      fabrics: [
        { name: '立体坑条精梳羊绒针织', nameEn: 'Sculpted Ribbed Cashmere Knit', percentage: 85, texture: 'knit', weightGsm: 365 },
        { name: '桑蚕丝混纺加固纱', nameEn: 'Mulberry Silk Core Yarn', percentage: 15, texture: 'silk', weightGsm: 120 },
      ],
      details: ['cutout', 'asymmetric-hem', 'pleats'],
      styleTags: ['松弛针织', '日系静谧', '不对称领口', '秋冬高定'],
      season: 'AW / 秋冬日常',
      occasion: '周末咖啡馆 · 画廊散步 · 居家美学',
      constructionNotes: [
        '3 针重磅立体元宝针编织，营造饱满建筑感竖向罗纹阴影',
        '领部双层罗纹斜披搭肩设计，自然形成锁骨三角呼吸镂空',
        '加长微喇叭袖口自然覆盖手背，下摆前斜裁方便半塞高腰裤',
      ],
      stylingNotes: '搭配深炭灰双褶垂感羊毛西裤与极简圆头皮鞋，呈现毫不费力的静谧高级感。',
      imagePrompt:
        'Minimalist Japanese editorial portrait of a sculpted moss-olive chunky ribbed cashmere knit sweater with oversized asymmetric draped funnel collar, subtle collarbone cutout, extra-long flared ribbed sleeves, warm sunlit cedar atelier --ar 3:4',
    },
  },
  {
    slug: 'ft-010-silver-origami-puffer',
    issueCode: 'FT-010',
    title: '云端银雾 · 建筑折纸短羽绒斗篷',
    titleEn: 'Silver-Mist Origami Architectural Puffer Cape',
    voiceQuote:
      '如果让极简建筑师来做一件冬季羽绒服会是什么样？银雾灰色哑光科技尼龙，像折纸一样的菱格立体充绒结构，短款大斗篷比例，高耸立领能挡住雪地寒风。',
    authorHandle: '@arch_winter',
    backdropMood: 'concrete',
    customImageUrl: '/looks/look-10-silver-puffer.jpg',
    likes: 184,
    remixes: 41,
    featured: true,
    dna: {
      category: 'jacket',
      silhouette: 'architectural',
      collar: 'funnel',
      sleeves: 'wide',
      length: 'cropped',
      primaryTexture: 'techwear',
      palette: [
        { name: '云端银雾', nameEn: 'Silver Mist', hex: '#B8BEC4', role: 'primary' as const },
        { name: '冷混凝土灰', nameEn: 'Brutalist Concrete', hex: '#7A8086', role: 'secondary' as const },
        { name: '曜石黑织带', nameEn: 'Obsidian Strap', hex: '#171819', role: 'accent' as const },
      ],
      fabrics: [
        { name: '高密度防风哑光微格尼龙', nameEn: 'High-Density Matte Technical Nylon', percentage: 90, texture: 'techwear', weightGsm: 210 },
        { name: '900 蓬松度溯源白鹅绒', nameEn: '900-Fill Responsible Goose Down', percentage: 10, texture: 'techwear', weightGsm: 320 },
      ],
      details: ['layered-panel', 'pleats', 'belt'],
      styleTags: ['建筑羽绒', '冬季先锋', '折纸廓形', '极简银灰'],
      season: 'AW / 严冬防风',
      occasion: '雪日都市 · 当代美术馆 · 冬日街拍',
      constructionNotes: [
        '3D 建筑折纸菱形立体充绒隔舱，彻底告别传统横条羽绒服臃肿感',
        '11cm 高耸雕塑充绒立领，内置隐形磁吸扣抗风护颈',
        '前短侧宽斗篷剪裁搭配内藏式哑光黑织带垂落，拉长下身比例',
      ],
      stylingNotes: '下装用极简哑光黑阔腿裤与厚底靴收束，把视觉重心完全托举在上半身的银色折纸雕塑上。',
      imagePrompt:
        'Avant-garde winter fashion editorial of a cropped architectural silver-mist origami quilted puffer cape jacket with geometric baffle panels, tall sculptural standing collar, matte obsidian inner belt strap, snow-dusted concrete museum courtyard --ar 3:4',
    },
  },
];

const INITIAL_COMMENTS = [
  {
    designSlug: 'ft-001-rain-night-trench',
    authorHandle: '@momo_style',
    body: '墨青重磅真丝配半透明欧根纱下摆绝了，雨夜走在便利店灯光下真的像电影画面！',
  },
  {
    designSlug: 'ft-001-rain-night-trench',
    authorHandle: '@kuro_tech',
    body: '试着用嘴接力改成了短款加做旧金属拉链，也很赛博新中式。',
  },
  {
    designSlug: 'ft-004-refracted-crimson-dress',
    authorHandle: '@yuna_arch',
    body: '腰侧那个极克制的三角镂空太点睛了，动态压褶像雕塑一样。',
  },
  {
    designSlug: 'ft-009-moss-ribbed-knit',
    authorHandle: '@lin_atelier',
    body: '锁骨露肤度和超长喇叭袖的平衡拿捏得太舒服，秋冬想直接找针织厂打样一件！',
  },
  {
    designSlug: 'ft-010-silver-origami-puffer',
    authorHandle: '@sora_folds',
    body: '终于有一件不显臃肿的建筑感羽绒服了，菱格折纸结构配上银雾灰太高级。',
  },
];

const INITIAL_DESIGNERS = [
  {
    handle: 'lin_atelier',
    displayName: 'Lin Shen Atelier',
    bio: 'Neo-Eastern architectural outerwear exploring rain-night silk layering and Song-era tailoring.',
    bioEs: 'Sastrería arquitectónica neo-oriental explorando sedas de lluvia y cuellos Song.',
    bioZh: '探索雨夜真丝叠穿与宋代立领建筑感剪裁的新东方独立工作室。',
    location: 'Tokyo / Shanghai',
    specialty: 'Architectural Outerwear',
    avatarHex: '#1F3A3D',
    avatarImageUrl: '/looks/look-01-rain-trench.jpg',
    instagram: 'https://instagram.com/lin_atelier',
    xHandle: '@lin_atelier',
    availableForWork: true,
    mcpConnected: true,
    plan: 'pro' as const,
  },
  {
    handle: 'mira_studio',
    displayName: 'Mira Vance Studio',
    bio: 'Quiet-luxury merino tailoring sculpted with concealed closures and origami darts.',
    bioEs: 'Sastrería de lujo silencioso en lana merino con pinzas escultóricas y cierres ocultos.',
    bioZh: '以精纺美利奴羊毛、暗钩闭合与立体省道构建静奢雕塑西装。',
    location: 'Madrid',
    specialty: 'Sculpted Tailoring',
    avatarHex: '#D8CEBE',
    avatarImageUrl: '/looks/look-02-oat-blazer.jpg',
    instagram: 'https://instagram.com/mira_studio',
    website: 'https://fashiontalk.app/@mira_studio',
    availableForWork: true,
    mcpConnected: true,
    plan: 'pro' as const,
  },
  {
    handle: 'sora_folds',
    displayName: 'Sora Folds',
    bio: 'Heat-set micro-pleat evening silhouettes inspired by ceramic glazes and kinetic sculpture.',
    bioEs: 'Siluetas de noche en microplisado térmico inspiradas en esmaltes cerámicos.',
    bioZh: '以东方釉色与动态雕塑为灵感的高温立体微压褶礼服实验室。',
    location: 'Seoul',
    specialty: 'Origami Pleat Couture',
    avatarHex: '#8F2429',
    avatarImageUrl: '/looks/look-04-crimson-dress.jpg',
    xHandle: '@sora_folds',
    availableForWork: true,
    mcpConnected: true,
    plan: 'pro' as const,
  },
  {
    handle: 'kuro_tech',
    displayName: 'Kuro Technical Lab',
    bio: '3L waterproof ripstop shells balancing mountain utility with museum-grade proportions.',
    bioEs: 'Prendas técnicas impermeables 3L que equilibran montaña y proporciones de galería.',
    bioZh: '将山系 3L 防水微格面料与当代美术馆比例融合的都市机能实验品牌。',
    location: 'Berlin',
    specialty: 'Technical Gorpcore',
    avatarHex: '#4B5257',
    avatarImageUrl: '/looks/look-03-alpine-shell.jpg',
    availableForWork: false,
    mcpConnected: true,
    plan: 'free' as const,
  },
  {
    handle: 'noir_form',
    displayName: 'Noir Form',
    bio: 'Vegetable-tanned lambskin architecture, sharp pagoda shoulders, and brutalist monochrome.',
    bioEs: 'Arquitectura en piel de cordero curtida vegetalmente y monocromo brutalista.',
    bioZh: '专注植鞣皮革、宝塔肩建筑结构与冷峻暗黑单色轮廓。',
    location: 'Milan',
    specialty: 'Avant-Garde Leather',
    avatarHex: '#191A1C',
    avatarImageUrl: '/looks/look-07-obsidian-leather.jpg',
    availableForWork: true,
    mcpConnected: false,
    plan: 'pro' as const,
  },
  {
    handle: 'arch_winter',
    displayName: 'Arch Winter',
    bio: 'Minimalist alpine down volumes engineered with geometric origami baffle construction.',
    bioEs: 'Volúmenes invernales minimalistas diseñados con paneles geométricos de origami.',
    bioZh: '用极简建筑折纸隔舱重构冬季羽绒廓形的先锋设计单位。',
    location: 'Zurich',
    specialty: 'Winter Sculpture',
    avatarHex: '#B8BEC4',
    avatarImageUrl: '/looks/look-10-silver-puffer.jpg',
    availableForWork: true,
    mcpConnected: true,
    plan: 'pro' as const,
  },
  {
    handle: 'denim_reborn',
    displayName: 'Denim Reborn Workshop',
    bio: 'Upcycled Japanese selvedge indigo patchwork outerwear with raw frayed edges and hand-stitched silver thread.',
    bioEs: 'Abrigos patchwork de mezclilla índigo japonesa reciclada con costuras vistas y bordado artesanal.',
    bioZh: '专注日本赤耳原牛回收再造、毛边拼贴与手工银线刺绣的可持续丹宁工坊。',
    location: 'Osaka',
    specialty: 'Upcycled Selvedge Denim',
    avatarHex: '#233554',
    avatarImageUrl: '/looks/look-05-indigo-coat.jpg',
    availableForWork: true,
    mcpConnected: false,
    plan: 'pro' as const,
  },
  {
    handle: 'yuebai_daily',
    displayName: 'Yuebai Daily Linen',
    bio: 'Breezy coastal shirts and relaxed silhouettes woven from Belgian washed linen and mulberry silk.',
    bioEs: 'Camisas costeras y siluetas relajadas tejidas en lino belga lavado y seda morera.',
    bioZh: '以比利时水洗长纤亚麻与桑蚕丝混纺打造松弛海岸日常单品。',
    location: 'Kyoto / Xiamen',
    specialty: 'Washed Linen & Silk',
    avatarHex: '#EAE5DA',
    avatarImageUrl: '/looks/look-06-linen-shirt.jpg',
    availableForWork: true,
    mcpConnected: true,
    plan: 'pro' as const,
  },
  {
    handle: 'mist_couture',
    displayName: 'Mist Conservatory Couture',
    bio: 'Weightless translucent silk organza capes layered over structured matte satin column silhouettes.',
    bioEs: 'Capas etéreas de organza de seda translúcida sobre siluetas estructuradas en satén mate.',
    bioZh: '在雕塑感哑光素绉缎礼服之上叠罩轻若薄雾的半透明桑蚕丝欧根纱。',
    location: 'Paris',
    specialty: 'Sheer Organza Couture',
    avatarHex: '#563D57',
    avatarImageUrl: '/looks/look-08-plum-organza.jpg',
    availableForWork: true,
    mcpConnected: true,
    plan: 'pro' as const,
  },
  {
    handle: 'kigi_knit',
    displayName: 'Kigi Cashmere Lab',
    bio: 'Chunky architectural ribbed cashmere knits with asymmetric funnel collars and serene forest palettes.',
    bioEs: 'Punto arquitectónico de cachemira acanalada con cuellos asimétricos y tonos bosque.',
    bioZh: '专注重磅立体元宝针羊绒、不对称漏斗领与静谧山林色系的针织实验室。',
    location: 'Copenhagen / Nagano',
    specialty: 'Architectural Knitwear',
    avatarHex: '#555E4A',
    avatarImageUrl: '/looks/look-09-moss-knit.jpg',
    availableForWork: true,
    mcpConnected: false,
    plan: 'pro' as const,
  },
];

export const seedInitialShowcase = internalMutation({
  args: {},
  handler: async (ctx) => {
    let insertedLooks = 0;
    let updatedLooks = 0;
    let insertedComments = 0;
    let insertedDesigners = 0;
    const now = Date.now();

    for (let i = 0; i < INITIAL_DESIGNERS.length; i++) {
      const d = INITIAL_DESIGNERS[i];
      const existingDesigner = await ctx.db
        .query('users')
        .withIndex('by_handle', (q) => q.eq('handle', d.handle))
        .first();
      if (!existingDesigner) {
        await ctx.db.insert('users', {
          ...d,
          isCuratedSeed: true,
          createdAt: now - (INITIAL_DESIGNERS.length - i) * 86400 * 1000,
        });
        insertedDesigners++;
      }
    }

    for (let i = 0; i < INITIAL_LOOKS.length; i++) {
      const item = INITIAL_LOOKS[i];
      const existing = await ctx.db
        .query('designs')
        .withIndex('by_slug', (q) => q.eq('slug', item.slug))
        .first();

      if (existing) {
        if (!existing.customImageUrl && item.customImageUrl) {
          await ctx.db.patch(existing._id, {
            customImageUrl: item.customImageUrl,
            backdropMood: item.backdropMood,
          });
          updatedLooks++;
        }
      } else {
        await ctx.db.insert('designs', {
          ...item,
          createdAt: now - (INITIAL_LOOKS.length - i) * 3600 * 1000 * 6,
        });
        insertedLooks++;
      }
    }

    const existingComments = await ctx.db.query('comments').take(1);
    if (existingComments.length === 0) {
      for (let i = 0; i < INITIAL_COMMENTS.length; i++) {
        const c = INITIAL_COMMENTS[i];
        await ctx.db.insert('comments', {
          ...c,
          createdAt: now - (INITIAL_COMMENTS.length - i) * 1800 * 1000,
        });
        insertedComments++;
      }
    }

    const existingTheme = await ctx.db.query('runwayThemes').take(1);
    if (existingTheme.length === 0) {
      await ctx.db.insert('runwayThemes', {
        issueCode: 'ISSUE 01',
        titleZh: '雨夜都市 × 东方解构',
        titleEn: 'RAINY METROPOLIS × NEO-DECONSTRUCTION',
        promptHintZh: '试着说出：一件适合雨夜散步的半透明墨青色立领解构风衣…',
        promptHintEn: 'Try speaking: a translucent rain-night ink-teal trench with Song collar…',
        active: true,
        createdAt: Date.now(),
      });
    }

    return { insertedLooks, updatedLooks, insertedComments, insertedDesigners };
  },
});
