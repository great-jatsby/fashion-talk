import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { pick } from '../data/i18n';
import { checkHandleAvailabilityInConvex } from '../engine/convexBridge';
import { HandleAvailabilityResult, Locale } from '../types/fashion';

interface HandleAvailabilityBarProps {
  handle: string;
  sessionToken?: string | null;
  locale: Locale;
  isPreviewContext?: boolean;
  onSelectSuggestion?: (suggestedHandle: string) => void;
  onResultChange?: (result: HandleAvailabilityResult | null, checking: boolean) => void;
}

/**
 * Reusable Real-Time Studio Handle Deduplication & 1-Click Available Suggestion Bar:
 * - Debounces `checkHandleAvailabilityInConvex` (260ms)
 * - Clearly distinguishes:
 *   • `available`: free to claim permanently
 *   • `current`: your active claimed link
 *   • `reclaimable`: your own 90-day protected former link (can switch back anytime!)
 *   • `taken` / `protected_alias` / `invalid`: shows owner or reason + 1-click guaranteed-available alternatives!
 */
export const HandleAvailabilityBar: React.FC<HandleAvailabilityBarProps> = ({
  handle,
  sessionToken,
  locale,
  isPreviewContext = false,
  onSelectSuggestion,
  onResultChange,
}) => {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<HandleAvailabilityResult | null>(null);

  useEffect(() => {
    const clean = handle.trim();
    if (!clean) {
      setChecking(false);
      setResult(null);
      onResultChange?.(null, false);
      return;
    }

    let cancelled = false;
    setChecking(true);
    onResultChange?.(null, true);

    const timer = window.setTimeout(() => {
      checkHandleAvailabilityInConvex(clean, sessionToken)
        .then((res) => {
          if (cancelled) return;
          setResult(res);
          onResultChange?.(res, false);
        })
        .catch(() => {
          if (cancelled) return;
          setResult(null);
          onResultChange?.(null, false);
        })
        .finally(() => {
          if (!cancelled) setChecking(false);
        });
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, sessionToken]);

  if (!handle.trim()) return null;

  if (checking) {
    return (
      <div className="flex items-center gap-1.5 text-[11px] ft-muted px-0.5">
        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
        <span>
          {pick(locale, {
            en: 'Checking handle availability…',
            es: 'Verificando disponibilidad…',
            zh: '正在实时查重域名可用性…',
          })}
        </span>
      </div>
    );
  }

  if (!result) return null;

  const suggestions = result.suggestions ?? [];

  if (result.available) {
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#2E6A4F] px-0.5">
        {result.status === 'reclaimable' ? (
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>
          {result.status === 'current'
            ? pick(locale, {
                en: `@${result.normalized} is your active studio link.`,
                es: `@${result.normalized} es tu enlace activo actual.`,
                zh: `@${result.normalized} 是你当前生效的名片链接。`,
              })
            : result.status === 'reclaimable'
              ? pick(locale, {
                  en: `@${result.normalized} is reserved under your 90-day protection — you can switch back anytime.`,
                  es: `@${result.normalized} está protegido para ti (90 días): puedes recuperarlo.`,
                  zh: `@${result.normalized} 处于你的 90 天防抢注保护期内，可随时切回。`,
                })
              : pick(locale, {
                  en: `${result.normalized}.fashiontalk.app is available!`,
                  es: `¡${result.normalized}.fashiontalk.app está disponible!`,
                  zh: `${result.normalized}.fashiontalk.app 未被占用，可免费认领！`,
                })}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-1.5 text-[11px] px-0.5">
      <div className="flex items-start gap-1.5 text-[#B54332]">
        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>
          {result.status === 'taken'
            ? isPreviewContext
              ? pick(locale, {
                  en: `@${result.normalized} is already claimed${
                    result.ownerDisplayName ? ` by ${result.ownerDisplayName}` : ''
                  }. You can preview or pick an available link below:`,
                  es: `@${result.normalized} ya está ocupado${
                    result.ownerDisplayName ? ` por ${result.ownerDisplayName}` : ''
                  }. Prueba uno disponible:`,
                  zh: `@${result.normalized} 已被${
                    result.ownerDisplayName ? `「${result.ownerDisplayName}」` : '其他设计师'
                  }认领；点选下方可用后缀即可一键切换：`,
                })
              : pick(locale, {
                  en: `@${result.normalized} is already claimed${
                    result.ownerDisplayName ? ` by ${result.ownerDisplayName}` : ''
                  }.`,
                  es: `@${result.normalized} ya está ocupado.`,
                  zh: `@${result.normalized} 已被${
                    result.ownerDisplayName ? `「${result.ownerDisplayName}」` : '其他工作室'
                  }占用。`,
                })
            : result.status === 'protected_alias'
              ? pick(locale, {
                  en: `@${result.normalized} is under another studio’s 90-day rename protection.`,
                  es: `@${result.normalized} está en protección de cambio de 90 días.`,
                  zh: `@${result.normalized} 正处于其他工作室 90 天更名保护期内。`,
                })
              : result.reason ||
                pick(locale, {
                  en: 'Use 3–24 lowercase letters, numbers, hyphens, or underscores.',
                  es: 'Usa 3–24 letras minúsculas, números o guiones.',
                  zh: '请使用 3–24 位小写字母、数字或下划线（避开系统保留词）。',
                })}
        </span>
      </div>

      {onSelectSuggestion && suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] ft-muted">
            <Sparkles className="w-3 h-3 text-[var(--signal-sage)]" />
            <span>
              {pick(locale, {
                en: '1-click available:',
                es: 'Disponibles 1-clic:',
                zh: '一键切换可用域名：',
              })}
            </span>
          </span>
          {suggestions.map((sug) => (
            <button
              key={sug}
              type="button"
              onClick={() => onSelectSuggestion(sug)}
              className="px-2.5 py-0.5 rounded-full bg-[#3E634D]/12 hover:bg-[#3E634D]/22 text-[#2E6A4F] font-mono-tech text-[10.5px] font-medium transition-colors cursor-pointer"
            >
              @{sug}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
