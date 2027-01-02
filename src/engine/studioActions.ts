import type { PhotoCreationPayload } from '../components/NewDesignModal';
import { pick } from '../data/i18n';
import {
  BackdropMood,
  BYOKConfig,
  FashionDesign,
  Locale,
} from '../types/fashion';
import { runFashionDirector } from './byokClient';
import { publishDesignToConvex } from './convexBridge';
import { createBlankDNA } from './fashionNlu';
import { buildShareUrl } from './shareCodec';

/**
 * Lazy-Loaded Studio Mutation & Creation Action Pipelines (`$0` First-Paint Bundle Weight)
 *
 * Extracted out of `src/App.tsx` so none of the voice/text remix, photo palette ingestion,
 * version snapshot restoration, or cloud publish state machines sit in the critical `index.js` entry bundle.
 */

export function getNextIssueCode(designs: FashionDesign[]): string {
  let maxNum = 100;
  for (const d of designs) {
    const match = /^FT-(\d+)$/i.exec(d.issueCode || '');
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `FT-${String(maxNum + 1).padStart(3, '0')}`;
}

export function prepareInitialSpeakWorkingDraft(opts: {
  utterance: string;
  baseLook: FashionDesign;
  isFreshBlank: boolean;
  activeDraft: FashionDesign | null;
  userDesigns: FashionDesign[];
  activeHandle: string;
  nowDate: string;
  nowTime: string;
}): {
  working: FashionDesign;
  optimistic: FashionDesign;
  clonedSourceBeforeRemix: FashionDesign | null | undefined;
} {
  const {
    utterance,
    baseLook,
    isFreshBlank,
    activeDraft,
    userDesigns,
    activeHandle,
    nowDate,
    nowTime,
  } = opts;
  const nextCode = getNextIssueCode(userDesigns);
  let working: FashionDesign;
  let clonedSourceBeforeRemix: FashionDesign | null | undefined = undefined;

  if (isFreshBlank) {
    clonedSourceBeforeRemix = null;
    working = {
      id: `voice-${Date.now()}`,
      issueCode: nextCode,
      title: '正在编织灵感…',
      titleEn: 'Weaving Vision…',
      voiceQuote: utterance,
      authorHandle: activeHandle,
      backdropMood: 'paper',
      dna: createBlankDNA(),
      turns: [],
      versions: [],
      likes: 1,
      remixes: 0,
      createdAt: nowDate,
      published: false,
    };
  } else if (!activeDraft) {
    clonedSourceBeforeRemix = structuredClone(baseLook);
    working = {
      ...structuredClone(baseLook),
      id: `remix-${Date.now()}`,
      slug: undefined,
      isCloudSynced: false,
      issueCode: nextCode,
      authorHandle: activeHandle,
      remixedFrom: {
        id: baseLook.id,
        slug: baseLook.slug,
        title: baseLook.title,
        authorHandle: baseLook.authorHandle,
      },
      versions: [
        {
          version: 1,
          label: 'Original',
          title: baseLook.title,
          titleEn: baseLook.titleEn,
          whisperNote: baseLook.voiceQuote,
          promptQuote: baseLook.voiceQuote,
          dna: structuredClone(baseLook.dna),
          createdAt: nowTime,
        },
      ],
      createdAt: nowDate,
      published: false,
    };
  } else {
    working = activeDraft;
  }

  const userTurn = {
    id: `u-${Date.now()}`,
    role: 'user' as const,
    text: utterance,
    timestamp: nowTime,
  };

  const optimistic: FashionDesign = {
    ...working,
    voiceQuote: utterance,
    turns: [...working.turns, userTurn],
  };

  return { working, optimistic, clonedSourceBeforeRemix };
}

export async function finalizeSpeakEditTurn(opts: {
  utterance: string;
  isFreshBlank: boolean;
  working: FashionDesign;
  optimistic: FashionDesign;
  config: BYOKConfig;
  locale: Locale;
  nowTime: string;
}): Promise<{ finalized: FashionDesign; nextVer: number; fallbackNotice?: string }> {
  const { utterance, isFreshBlank, working, optimistic, config, locale, nowTime } = opts;
  const result = await runFashionDirector(
    utterance,
    isFreshBlank ? null : working.dna,
    config,
    locale,
  );
  const nextVer = optimistic.versions.length + 1;
  const directorTurn = {
    id: `d-${Date.now()}`,
    role: 'director' as const,
    text: result.directorReply,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    diffSummary: result.diffSummary,
    engineUsed: result.engineUsed,
  };

  const finalized: FashionDesign = {
    ...optimistic,
    title: result.title,
    titleEn: result.titleEn,
    dna: result.dna,
    customImageUrl:
      result.generatedImageUrl ||
      (optimistic.customImageUrl &&
      (!optimistic.customImageUrl.startsWith('/looks/') ||
        result.dna.category === optimistic.dna.category)
        ? optimistic.customImageUrl
        : undefined),
    turns: [...optimistic.turns, directorTurn],
    versions: [
      ...optimistic.versions,
      {
        version: nextVer,
        label: `v${nextVer}`,
        title: result.title,
        titleEn: result.titleEn,
        whisperNote: result.directorReply,
        promptQuote: utterance,
        dna: result.dna,
        createdAt: nowTime,
      },
    ],
  };

  return { finalized, nextVer, fallbackNotice: result.fallbackNotice };
}

export async function runPhotoCreationPipeline(opts: {
  payload: PhotoCreationPayload;
  userDesigns: FashionDesign[];
  feedLooks: FashionDesign[];
  activeHandle: string;
  config: BYOKConfig;
  locale: Locale;
}): Promise<{ baseSnapshot: FashionDesign; finalized: FashionDesign; toastMsg: string }> {
  const { payload, userDesigns, feedLooks, activeHandle, config, locale } = opts;
  const nowIso = new Date().toISOString();
  const prevIso = new Date(Date.now() - 1000).toISOString();
  const baseDna = createBlankDNA();
  baseDna.category = payload.category;
  if (payload.extractedPalette.length >= 2) {
    baseDna.palette = payload.extractedPalette;
  }
  const primaryColorName =
    locale === 'zh'
      ? baseDna.palette[0]?.name || '定制色'
      : baseDna.palette[0]?.nameEn || 'Studio Tone';
  const baseLook: FashionDesign = {
    id: `photo-${Date.now()}`,
    issueCode: getNextIssueCode([...userDesigns, ...feedLooks]),
    title: `${primaryColorName} · 原图参考款`,
    titleEn: `${baseDna.palette[0]?.nameEn || 'Studio'} Reference Piece`,
    voiceQuote: payload.brief,
    authorHandle: activeHandle,
    backdropMood: 'paper',
    customImageUrl: payload.photoDataUrl,
    cutoutApplied: payload.cutoutApplied,
    dna: baseDna,
    turns: [],
    versions: [
      {
        version: 1,
        label: 'v1',
        title: `${primaryColorName} · 原图参考款`,
        titleEn: `${baseDna.palette[0]?.nameEn || 'Studio'} Reference Piece`,
        whisperNote: 'Original uploaded photo & auto-extracted palette.',
        promptQuote: 'Original uploaded reference photo',
        dna: structuredClone(baseDna),
        createdAt: prevIso,
      },
    ],
    likes: 0,
    remixes: 0,
    createdAt: nowIso,
  };

  const baseSnapshot = structuredClone(baseLook);
  const result = await runFashionDirector(payload.brief, baseLook.dna, config, locale);
  const finalDna = {
    ...result.dna,
    category: payload.category,
    palette:
      result.dna.palette[0]?.hex === baseDna.palette[0]?.hex ? baseDna.palette : result.dna.palette,
  };

  const finalized: FashionDesign = {
    ...baseLook,
    title: result.title,
    titleEn: result.titleEn,
    voiceQuote: payload.brief,
    dna: finalDna,
    versions: [
      baseLook.versions[0],
      {
        version: 2,
        label: 'v2',
        title: result.title,
        titleEn: result.titleEn,
        whisperNote: result.directorReply,
        promptQuote: payload.brief,
        dna: finalDna,
        createdAt: nowIso,
      },
    ],
  };

  return {
    baseSnapshot,
    finalized,
    toastMsg: pick(locale, {
      en: 'Photo loaded & palette extracted — drag Before / After or keep iterating!',
      es: 'Foto cargada y paleta extraída: compara Antes / Después o sigue editando.',
      zh: '照片与真实色卡已载入——可点击「滑动对比」或继续改款！',
    }),
  };
}

export async function runPublishDesignPipeline(opts: {
  publishTarget: FashionDesign;
  authorHandle: string;
  moodNote: string;
  backdropMood: BackdropMood;
  sessionToken: string | null;
  locale: Locale;
}): Promise<{ finalized: FashionDesign; shareUrl: string; issueCode: string; toastMsg?: string }> {
  const { publishTarget, authorHandle, moodNote, backdropMood, sessionToken, locale } = opts;
  const baseUpdated: FashionDesign = {
    ...publishTarget,
    authorHandle,
    moodNote: moodNote || undefined,
    backdropMood,
    published: true,
  };

  try {
    const cloudRes = await publishDesignToConvex(baseUpdated, {
      authorHandle,
      moodNote,
      sessionToken,
    });
    const finalized: FashionDesign = cloudRes
      ? {
          ...baseUpdated,
          slug: cloudRes.slug,
          issueCode: cloudRes.issueCode,
          isCloudSynced: true,
        }
      : baseUpdated;

    return {
      finalized,
      shareUrl: buildShareUrl(finalized),
      issueCode: finalized.issueCode,
      toastMsg: pick(locale, {
        en: `${finalized.issueCode} is now live on the Runway!`,
        es: `${finalized.issueCode} ya está publicado en la Pasarela.`,
        zh: `作品 ${finalized.issueCode} 已正式上线秀场！`,
      }),
    };
  } catch {
    return {
      finalized: baseUpdated,
      shareUrl: buildShareUrl(baseUpdated),
      issueCode: baseUpdated.issueCode,
    };
  }
}
