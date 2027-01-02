export type Locale = 'en' | 'es' | 'zh';

export type StudioBackdrop = 'stone' | 'darkroom' | 'paper';

export type GarmentCategory =
  | 'trench'
  | 'blazer'
  | 'jacket'
  | 'dress'
  | 'coat'
  | 'shirt'
  | 'hoodie'
  | 'vest';

export type SilhouetteFit =
  | 'oversized'
  | 'tailored'
  | 'architectural'
  | 'draped'
  | 'cropped';

export type CollarStyle =
  | 'mandarin'
  | 'lapel'
  | 'funnel'
  | 'asymmetric'
  | 'hooded'
  | 'v-neck'
  | 'crew';

export type SleeveStyle =
  | 'wide'
  | 'structured'
  | 'raglan'
  | 'bell'
  | 'fitted'
  | 'sleeveless';

export type GarmentLength = 'cropped' | 'hip' | 'midi' | 'maxi';

export type FabricTexture =
  | 'silk'
  | 'wool'
  | 'denim'
  | 'organza'
  | 'techwear'
  | 'leather'
  | 'linen'
  | 'knit';

export type CraftDetail =
  | 'frog-buttons'
  | 'zipper'
  | 'belt'
  | 'pleats'
  | 'cargo-pockets'
  | 'asymmetric-hem'
  | 'layered-panel'
  | 'embroidery'
  | 'cutout'
  | 'raw-edge';

export type BackdropMood = 'paper' | 'concrete' | 'midnight';

export interface ColorSwatch {
  name: string;
  nameEn: string;
  hex: string;
  role: 'primary' | 'secondary' | 'accent';
}

export interface FabricSpec {
  name: string;
  nameEn: string;
  percentage: number;
  texture: FabricTexture;
  weightGsm: number;
}

export interface GarmentDNA {
  category: GarmentCategory;
  silhouette: SilhouetteFit;
  collar: CollarStyle;
  sleeves: SleeveStyle;
  length: GarmentLength;
  primaryTexture: FabricTexture;
  palette: ColorSwatch[];
  fabrics: FabricSpec[];
  details: CraftDetail[];
  styleTags: string[];
  season: string;
  occasion: string;
  constructionNotes: string[];
  stylingNotes: string;
  imagePrompt: string;
}

export interface VoiceTurn {
  id: string;
  role: 'user' | 'director';
  text: string;
  timestamp: string;
  diffSummary?: string[];
  engineUsed?: 'local' | 'gemini' | 'openai-compatible' | 'custom-agent';
}

export interface DesignVersion {
  version: number;
  label: string;
  title?: string;
  titleEn?: string;
  whisperNote?: string;
  promptQuote: string;
  dna: GarmentDNA;
  createdAt: string;
}

export interface FashionDesign {
  id: string;
  slug?: string;
  issueCode: string;
  title: string;
  titleEn: string;
  voiceQuote: string;
  authorHandle: string;
  moodNote?: string;
  backdropMood?: BackdropMood;
  remixedFrom?: {
    id: string;
    slug?: string;
    title: string;
    authorHandle: string;
  };
  dna: GarmentDNA;
  turns: VoiceTurn[];
  versions: DesignVersion[];
  customImageUrl?: string;
  backImageUrl?: string;
  detailImageUrl?: string;
  editorialIssue?: string;
  cutoutApplied?: boolean;
  likes: number;
  remixes: number;
  createdAt: string;
  isCommunitySeed?: boolean;
  published?: boolean;
  isCloudSynced?: boolean;
}

export interface RemixChildSummary {
  slug: string;
  title: string;
  titleEn: string;
  authorHandle: string;
  issueCode: string;
  primaryHex: string;
}

export interface InspirationComment {
  id: string;
  designSlug: string;
  authorHandle: string;
  body: string;
  createdAt: number;
}

export type CallingCardTheme = 'ivory' | 'noir' | 'linen' | 'sakura' | 'emerald';

export type CallingCardMotif = 'ribbon' | 'shears' | 'sparkle' | 'monogram';

export interface DesignerProfile {
  id: string;
  email?: string;
  handle: string;
  displayName: string;
  bio: string;
  bioEs?: string;
  bioZh?: string;
  location: string;
  specialty: string;
  avatarHex: string;
  avatarImageUrl?: string;
  cardTheme?: CallingCardTheme;
  cardMotif?: CallingCardMotif;
  offerings?: string[];
  whatsapp?: string;
  website?: string;
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  xHandle?: string;
  xiaohongshu?: string;
  availableForWork: boolean;
  mcpConnected: boolean;
  plan: 'free' | 'pro';
  isFoundingPatron?: boolean;
  hasStripePortal?: boolean;
  stripeBillingInterval?: 'month' | 'year';
  stripeCancelAtPeriodEnd?: boolean;
  stripeCurrentPeriodEnd?: number;
  handleChangeCount?: number;
  lastHandleChangedAt?: number;
}

export interface CommerceReadinessStatus {
  env: 'staging' | 'production';
  livemode: boolean;
  webhookConfigured: boolean;
  portalConfigured: boolean;
  studioProMonthlyUsd: number;
  studioProYearlyUsd: number;
  annualSavingsUsd: number;
  issueSponsorUsd: number;
}

export interface HandleAliasSummary {
  handle: string;
  expiresAt: number;
}

export interface HandleAvailabilityResult {
  available: boolean;
  status: 'available' | 'current' | 'reclaimable' | 'taken' | 'protected_alias' | 'invalid';
  normalized: string;
  reason?: string;
  expiresAt?: number;
  ownerDisplayName?: string;
  suggestions?: string[];
}

export interface DesignerDirectoryEntry extends DesignerProfile {
  lookCount: number;
  totalLikes: number;
  previews: Array<{
    slug: string;
    title: string;
    titleEn: string;
    issueCode: string;
    imageUrl: string | null;
    primaryHex: string;
  }>;
}

export interface AuthSessionSummary {
  id: string;
  deviceLabel: string;
  rememberDays: number;
  createdAt: number;
  expiresAt: number;
  isCurrent?: boolean;
}

export interface AgentTokenSummary {
  id: string;
  label: string;
  tokenPrefix: string;
  scopes: string[];
  createdAt: number;
  lastUsedAt?: number;
}

export interface AuthSessionState {
  session: AuthSessionSummary;
  activeSessions: AuthSessionSummary[];
  agentTokens: AgentTokenSummary[];
  user: DesignerProfile;
}

export type ProviderType = 'local' | 'gemini' | 'openai-compatible' | 'custom-agent';

export interface BYOKConfig {
  provider: ProviderType;
  apiKey: string;
  baseUrl: string;
  chatModel: string;
  imageModel: string;
  enableImageGen: boolean;
  customAgentUrl: string;
  customAgentHeaders: string;
  authorHandle: string;
}

export type PosterFormat = 'xhs-3x4' | 'story-9x16' | 'cover-16x9';

export type PosterTheme = 'vogue-ivory' | 'dazed-noir' | 'atelier-archive';

export type BodyBuild = 'petite' | 'balanced' | 'broad' | 'curvy' | 'tall';
export type FitPreference = 'tailored' | 'relaxed' | 'oversized';
export type HeightUnit = 'cm' | 'ft';

export interface UserFitProfile {
  heightCm: number;
  unit: HeightUnit;
  build: BodyBuild;
  fitPref: FitPreference;
  usualSize?: 'XS' | 'S' | 'M' | 'L' | 'XL';
}

export interface StudioBespokeInquiry {
  id: string;
  studioHandle: string;
  designSlug: string;
  designTitle: string;
  buyerEmail?: string;
  buyerName: string;
  heightCm: number;
  build: BodyBuild;
  recommendedSize: string;
  alterationSummary: string;
  fitScoreBefore: number;
  createdAt: number;
}

export interface StudioFitRoiSummary {
  studioHandle: string;
  widgetViews: number;
  fitChecks: number;
  highRiskIntercepted: number;
  bespokeConversions: number;
  estimatedReturnsPrevented: number;
  estimatedSavingsUsd: number;
  lastEventAt?: number;
}

export type HemBlockCode = 'petite_-6cm' | 'standard_0cm' | 'tall_+6cm';

export interface MicroBatchPledge {
  id: string;
  dropSlug: string;
  designSlug: string;
  backerHandle: string;
  heightCm: number;
  build: BodyBuild;
  recommendedSize: 'XS' | 'S' | 'M' | 'L' | 'XL';
  hemBlock: HemBlockCode;
  note?: string;
  createdAt: number;
}

export interface MicroBatchDrop {
  dropSlug: string;
  designSlug: string;
  studioHandle: string;
  titleEn: string;
  titleZh: string;
  storyNoteEn: string;
  storyNoteZh: string;
  targetPledges: number;
  pledgedCount: number;
  unitPriceUsd: number;
  bespokeSoloPriceUsd: number;
  sampleRoomId: string;
  status: 'open' | 'funded' | 'cutting' | 'closed';
  closesAt: number;
}
