import { Locale } from '../types/fashion';

export function pick<T>(locale: Locale, map: { en: T; es: T; zh: T }): T {
  return map[locale] ?? map.en;
}

export const COPY = {
  en: {
    linkCopied: 'Link copied — anyone can open and voice-remix it.',
    copied: 'Copied',
    posterTitle: 'EDITORIAL POSTER STUDIO',
    posterSub: 'Gallery-grade 3:4, 9:16, and 16:9 exports ready for Instagram, X, and Xiaohongshu.',
    downloadPng: 'Download High-Res PNG',
    designerHandleLabel: 'Designer Credit',
    issueLabelText: 'Issue Stamp',
    showWatermarkLabel: 'Include subtle Fashion Talk studio attribution',
  },
  es: {
    linkCopied: 'Enlace copiado: cualquiera puede abrirlo y reinterpretarlo con su voz.',
    copied: 'Copiado',
    posterTitle: 'ESTUDIO DE PÓSTER EDITORIAL',
    posterSub: 'Composiciones de revista 3:4, 9:16 y 16:9 listas para Instagram, X y Pinterest.',
    downloadPng: 'Descargar PNG en Alta',
    designerHandleLabel: 'Firma del Diseñador',
    issueLabelText: 'Sello de Edición',
    showWatermarkLabel: 'Mantener atribución sutil de Fashion Talk',
  },
  zh: {
    linkCopied: '链接已复制！好友点开即可浏览并用嘴接力改款。',
    copied: '已复制',
    posterTitle: '杂志宣发海报工坊',
    posterSub: '编辑部级 3:4、9:16、16:9 排版，一键导出高清 PNG 分享至 TikTok、Instagram 与 X。',
    downloadPng: '下载高清 PNG 海报',
    designerHandleLabel: '创作者署名',
    issueLabelText: '刊号印记',
    showWatermarkLabel: '保留克制的 Fashion Talk 公益回链角标',
  },
} as const;

export function t(locale: Locale) {
  return COPY[locale] ?? COPY.en;
}
