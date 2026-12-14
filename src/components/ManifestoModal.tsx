import React from 'react';
import { ArrowUpRight, Globe, HeartHandshake, Ruler, ShieldCheck, Wand2, X } from 'lucide-react';
import { CREATOR_CONFIG } from '../config/creator';
import { pick } from '../data/i18n';
import { Locale } from '../types/fashion';
import { BrandMark } from './BrandMark';

interface ManifestoModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
}

/**
 * V9 Kinfolk / A24 Colophon Thesis & Creator Modal:
 * Soft borderless warm paper, clear point of view, zero-burn economics,
 * and Jayson Zhou (@jayson_de_mars) global channels (TikTok, X, Instagram, Facebook, GitHub).
 */
export const ManifestoModal: React.FC<ManifestoModalProps> = ({ open, locale, onClose }) => {
  if (!open) return null;

  const pillars = [
    {
      icon: <HeartHandshake className="w-4 h-4 text-[#B83324]" />,
      title: pick(locale, {
        en: 'Clothing Begins as a Conversation, Not a SKU',
        es: 'La Moda Empieza Como Conversación, No Como SKU',
        zh: '服装始于一段对话与感受，而不是冷冰冰的货号',
      }),
      body: pick(locale, {
        en: 'Social feeds reduce fashion to passive scrolling; e-commerce turns garments into sterile grids. Fashion Talk gives every independent piece a living voice note, tactile fabric honesty, and a direct dialogue with the studio that made it.',
        es: 'Las redes sociales reducen la moda a scroll pasivo y el comercio electrónico a rejillas frías. Fashion Talk devuelve la voz, la textura y el diálogo directo con el estudio.',
        zh: '短视频把时尚变成划走即忘的消费，电商又把衣服压缩成冰冷的货架。Fashion Talk 让每件独立作品带着设计师的原声、面料实感与可对话的剪裁逻辑，重新连接创作者与穿衣者。',
      }),
    },
    {
      icon: <Ruler className="w-4 h-4 text-[#B83324]" />,
      title: pick(locale, {
        en: 'Quiet Atelier Fit Truth — Even for Other Stores',
        es: 'Verdad de Ajuste de Atelier — Incluso en Otras Tiendas',
        zh: '静奢工坊级身形实测，且支持测全网任意店铺衣长',
      }),
      body: pick(locale, {
        en: 'Instead of loud sizing calculators, our gliding Atelier Stylist whispers honest hem-drop, proportion, and drape notes on your real frame — working on our curated studios AND any Zara/COS/boutique measurement at $0 token cost.',
        es: 'Nuestro Estilista de Atelier evalúa caída, proporciones y riesgo de devolución en nuestra pasarela y con medidas de cualquier tienda a $0.',
        zh: '把繁琐尺码表单收进丝滑侧滑的工坊顾问中，既能为独立工作室大幅降低 25–40% 退货率，也支持随时测算 Zara / COS / 任意网店的标注衣长。',
      }),
    },
    {
      icon: <Globe className="w-4 h-4 text-[#B83324]" />,
      title: pick(locale, {
        en: 'Editable Studio Calling Cards + Bring Your Own AI',
        es: 'Tarjetas de Estudio Editables + Trae tu Propia IA',
        zh: '可改名防抢注的工作室名片 + 无门槛连接个人 AI',
      }),
      body: pick(locale, {
        en: 'Indie studios receive a living <handle>.fashiontalk.app portfolio (with live duplicate checks & 90-day rename protection), 1-line Shopify fit embeds, and 1-click AI connection packets with zero technical jargon.',
        es: 'Cada estudio recibe su portafolio <handle>.fashiontalk.app con protección de 90 días al renombrar, widget de 1 línea para Shopify y conexión en 1 clic con tu propia IA.',
        zh: '独立工作室免费拥有可随时改名查重（旧链 90 天防抢注跳转）的数字名片、一行代码 Shopify 嵌入组件，以及一键复制发给 Claude / ChatGPT 即可对接的无术语接入包。',
      }),
    },
    {
      icon: <ShieldCheck className="w-4 h-4 text-[#2E5A44]" />,
      title: pick(locale, {
        en: 'Zero-Burn Public-Good Economics (Anti-Abuse Guardrails)',
        es: 'Economía Sostenible de Bien Público ($0 Quema de Tokens)',
        zh: '可持续零烧钱公益架构（严格防滥用成本护栏）',
      }),
      body: pick(locale, {
        en: '$0 AI token burn + PWA edge caching + fair-use quotas (12 free looks/studio, rate-limited tickets & OTPs, no raw video hosting) keep infrastructure under ~$5–$50/mo even at 10k–50k MAU — covered completely by a handful of optional $9/mo Pro Studios.',
        es: '$0 en tokens + caché PWA + cuotas justas mantienen los costes en $5–$50/mes hasta 50k usuarios, cubiertos por pocos estudios Pro opcionales.',
        zh: '零 AI 算力支出 + PWA 边缘缓存 + 公平配额（免费工作室上限 12 款、工单与验证码限流、不托管重视频），即使达到 1 万–5 万月活，月度基础设施总成本也能控制在 $5–$50。',
      }),
    },
  ];

  const creatorBio = pick(locale, {
    en: CREATOR_CONFIG.creatorBioEn,
    es: CREATOR_CONFIG.creatorBioEs,
    zh: CREATOR_CONFIG.creatorBioZh,
  });

  return (
    <div
      className="fixed inset-0 z-[74] bg-[#141312]/35 backdrop-blur-[6px] flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Fashion Talk Product Thesis and Creator"
        className="gallery-modal w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 sm:px-8 pt-6 pb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark variant="badge" className="w-7 h-7" />
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-[#5C5850]">
              FASHION TALK · EDITORIAL THESIS
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#141312]/[0.05] hover:bg-[#141312]/[0.1] text-[#141312] flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close thesis"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 sm:px-8 pb-8 space-y-6">
          <div className="space-y-2.5">
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#141312] leading-[1.08]">
              {pick(locale, {
                en: 'A living fashion publication & open atelier for the AI era.',
                es: 'Una publicación viva de moda y atelier abierto para la era de la IA.',
                zh: '写给 AI 时代的活画册与开放独立工坊。',
              })}
            </h2>
            <p className="text-xs sm:text-[13.5px] text-[#5C5850] leading-relaxed">{creatorBio}</p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {pillars.map((p, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-white shadow-[0_6px_22px_-16px_rgba(20,19,18,0.08)] flex gap-3.5">
                <div className="mt-0.5 shrink-0">{p.icon}</div>
                <div>
                  <h3 className="text-sm font-semibold text-[#141312]">{p.title}</h3>
                  <p className="text-xs text-[#5C5850] mt-1 leading-relaxed">{p.body}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Built with Web Coding — Jayson Zhou (@jayson_de_mars) */}
          <div className="rounded-2xl bg-[#141312] text-[#FAF9F6] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#F4A092] flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>BUILT WITH WEB CODING</span>
                </p>
                <p className="font-editorial text-2xl font-medium mt-1">
                  {CREATOR_CONFIG.creatorName}{' '}
                  <span className="font-mono-tech text-xs text-[#B5AFA4] font-normal">
                    {CREATOR_CONFIG.creatorHandle}
                  </span>
                </p>
              </div>
              <span className="font-mono-tech text-[10px] text-[#9E998E]">fashiontalk.app</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CREATOR_CONFIG.links.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`px-4 py-2.5 rounded-full flex items-center justify-between gap-2 text-xs transition-colors ${
                    link.accent
                      ? 'bg-[#B83324] text-white hover:bg-[#99271A]'
                      : link.id === 'github'
                        ? 'sm:col-span-2 bg-white/10 text-[#FAF9F6] hover:bg-white/20'
                        : 'bg-white/[0.07] text-[#FAF9F6] hover:bg-white/[0.15]'
                  }`}
                >
                  <span className="truncate">
                    {pick(locale, { en: link.labelEn, es: link.labelEs, zh: link.label })}
                    <span className="ml-1.5 font-mono-tech text-[10.5px] opacity-75">
                      {link.handle}
                    </span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
