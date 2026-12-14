import { Locale } from '../types/fashion';

export function pick<T>(locale: Locale, map: { en: T; es: T; zh: T }): T {
  return map[locale] ?? map.en;
}

export const COPY = {
  en: {
    remixBtn: 'Remix by Voice',
    posterBtn: 'Poster',
    shareLinkBtn: 'Copy Share Link',
    linkCopied: 'Link copied — anyone can open and voice-remix it.',
    copied: 'Copied',
    agentTitle: 'OPEN MCP & PERSONAL AI',
    agentSub:
      'Zero platform token fees. Connect Claude Desktop, Cursor, ChatGPT, or your own API key so your AI publishes directly to your Fashion Talk atelier.',
    privacyBadge: 'Client-side BYOK keys stay in localStorage · MCP tokens are SHA-256 hashed',
    saveConfig: 'Save Settings',
    testConnection: 'Test Connection',
    testing: 'Testing…',
    posterTitle: 'EDITORIAL POSTER STUDIO',
    posterSub: 'Gallery-grade 3:4, 9:16, and 16:9 exports ready for Instagram, X, and Xiaohongshu.',
    downloadPng: 'Download High-Res PNG',
    designerHandleLabel: 'Designer Credit',
    issueLabelText: 'Issue Stamp',
    showWatermarkLabel: 'Include subtle Fashion Talk studio attribution',
    remixedFromLabel: 'Remixed from',
  },
  es: {
    remixBtn: 'Reinterpretar por Voz',
    posterBtn: 'Póster',
    shareLinkBtn: 'Copiar Enlace',
    linkCopied: 'Enlace copiado: cualquiera puede abrirlo y reinterpretarlo con su voz.',
    copied: 'Copiado',
    agentTitle: 'OPEN MCP E IA PROPIA',
    agentSub:
      'Cero coste de tokens en la plataforma. Conecta Claude Desktop, Cursor, ChatGPT o tu propia API para publicar directamente en tu atelier.',
    privacyBadge: 'Tus claves BYOK se quedan en tu navegador · Los tokens MCP usan hash SHA-256',
    saveConfig: 'Guardar Ajustes',
    testConnection: 'Probar Conexión',
    testing: 'Probando…',
    posterTitle: 'ESTUDIO DE PÓSTER EDITORIAL',
    posterSub: 'Composiciones de revista 3:4, 9:16 y 16:9 listas para Instagram, X y Pinterest.',
    downloadPng: 'Descargar PNG en Alta',
    designerHandleLabel: 'Firma del Diseñador',
    issueLabelText: 'Sello de Edición',
    showWatermarkLabel: 'Mantener atribución sutil de Fashion Talk',
    remixedFromLabel: 'Reinterpretado de',
  },
  zh: {
    remixBtn: '用嘴接力改款',
    posterBtn: '杂志海报',
    shareLinkBtn: '复制分享链接',
    linkCopied: '链接已复制！好友点开即可浏览并用嘴接力改款。',
    copied: '已复制',
    agentTitle: 'OPEN MCP 与个人 AI 接入',
    agentSub:
      '零平台 Token 费用。通过标准 Open MCP 协议连接你的 Claude / Cursor / ChatGPT，或直连个人 API Key，让你的 AI 直接向你的设计师主页发片。',
    privacyBadge: 'BYOK 密钥仅存在本地浏览器 · MCP 令牌服务端 SHA-256 哈希存储',
    saveConfig: '保存配置',
    testConnection: '测试连接',
    testing: '测试中…',
    posterTitle: '杂志宣发海报工坊',
    posterSub: '编辑部级 3:4、9:16、16:9 排版，一键导出高清 PNG 分享至 TikTok、Instagram 与 X。',
    downloadPng: '下载高清 PNG 海报',
    designerHandleLabel: '创作者署名',
    issueLabelText: '刊号印记',
    showWatermarkLabel: '保留克制的 Fashion Talk 公益回链角标',
    remixedFromLabel: '接力改款自',
  },
} as const;

export function t(locale: Locale) {
  return COPY[locale] ?? COPY.en;
}
