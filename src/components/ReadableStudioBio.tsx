import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Languages, Volume2, VolumeX } from 'lucide-react';
import { pick } from '../data/i18n';
import { getLocalizedDesignerBio } from '../data/lookLocalization';
import { useVoicePlayback } from '../hooks/useVoicePlayback';
import { DesignerProfile, Locale } from '../types/fashion';

interface ReadableStudioBioProps {
  profile: Pick<DesignerProfile, 'handle' | 'displayName' | 'bio' | 'bioEs' | 'bioZh'>;
  locale: Locale;
  variant?: 'card' | 'directory';
  isDarkSurface?: boolean;
  accentColor?: string;
  showAudioButton?: boolean;
}

/**
 * Editorial-Grade Readable Studio Bio Component ("简介可阅读"):
 * - Preserves multi-paragraph designer stories (`whitespace-pre-line`) with comfortable 62ch measure & 1.78 line-height
 * - Guarantees high WCAG contrast across Ivory, Warm Linen, Noir, Stone, and Darkroom surfaces
 * - Never traps long bios behind un-expandable `...`: provides 1-tap inline Expand / Collapse
 * - Offers 1-tap voice narration ("Listen to Studio Story") + Original/Translated toggle when bilingual bios exist
 */
export const ReadableStudioBio: React.FC<ReadableStudioBioProps> = ({
  profile,
  locale,
  variant = 'card',
  isDarkSurface = false,
  accentColor,
  showAudioButton = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const voice = useVoicePlayback();

  const localizedText = getLocalizedDesignerBio(profile as DesignerProfile, locale).trim();
  const originalText = (profile.bio || '').trim();
  const hasDistinctOriginal =
    Boolean(originalText) &&
    Boolean(localizedText) &&
    originalText !== localizedText;

  const displayBio = showOriginal && hasDistinctOriginal ? originalText : localizedText;
  if (!displayBio) return null;

  const isDirectory = variant === 'directory';
  const collapseThreshold = isDirectory ? 105 : 260;
  const lineCount = displayBio.split('\n').length;
  const isCollapsible =
    displayBio.length > collapseThreshold || lineCount > (isDirectory ? 2 : 4);

  const speechId = `bio-${profile.handle}`;
  const isSpeaking = voice.speakingId === speechId;

  if (isDirectory) {
    return (
      <div className="space-y-1">
        <p
          className={`text-[13px] ft-secondary leading-[1.68] whitespace-pre-line ${
            !expanded && isCollapsible ? 'line-clamp-2' : ''
          }`}
        >
          {displayBio}
        </p>
        {isCollapsible && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className="text-[11px] font-medium text-[var(--signal-vermilion)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            <span>
              {expanded
                ? pick(locale, { en: 'Show less', es: 'Ver menos', zh: '收起简介' })
                : pick(locale, { en: 'Read full bio', es: 'Leer bio completa', zh: '展开完整简介' })}
            </span>
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        )}
      </div>
    );
  }

  const textColor = isDarkSurface ? '#EBE6DC' : '#322F2A';
  const mutedColor = isDarkSurface ? '#B5AFA4' : '#68635B';
  const chipBg = isDarkSurface ? 'rgba(255,255,255,0.09)' : 'rgba(17,17,17,0.055)';

  return (
    <div className="space-y-2.5 max-w-[62ch]">
      <p
        className={`text-[14.5px] sm:text-[15.5px] leading-[1.76] whitespace-pre-line ${
          !expanded && isCollapsible ? 'line-clamp-4' : ''
        }`}
        style={{ color: textColor }}
      >
        {displayBio}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {isCollapsible && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-opacity hover:opacity-85"
            style={{ backgroundColor: chipBg, color: accentColor || textColor }}
          >
            <span>
              {expanded
                ? pick(locale, { en: 'Collapse bio', es: 'Contraer', zh: '收起全文' })
                : pick(locale, {
                    en: 'Read full studio bio',
                    es: 'Leer historia completa',
                    zh: '展开完整工作室简介',
                  })}
            </span>
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        )}

        {showAudioButton && voice.supported && (
          <button
            type="button"
            onClick={() =>
              isSpeaking
                ? voice.stop()
                : voice.speak(speechId, `${profile.displayName}. ${displayBio}`, locale)
            }
            className="px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-opacity hover:opacity-85"
            style={{
              backgroundColor: isSpeaking ? accentColor || '#B54332' : chipBg,
              color: isSpeaking ? '#FFFFFF' : mutedColor,
            }}
          >
            {isSpeaking ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            <span>
              {isSpeaking
                ? pick(locale, { en: 'Stop audio', es: 'Detener', zh: '停止朗读' })
                : pick(locale, { en: 'Listen to bio', es: 'Escuchar bio', zh: '听主理人简介' })}
            </span>
          </button>
        )}

        {hasDistinctOriginal && (
          <button
            type="button"
            onClick={() => setShowOriginal((v) => !v)}
            className="px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-opacity hover:opacity-85"
            style={{ backgroundColor: chipBg, color: mutedColor }}
          >
            <Languages className="w-3 h-3" />
            <span>
              {showOriginal
                ? pick(locale, { en: 'Translated', es: 'Traducido', zh: '查看中文简介' })
                : pick(locale, { en: 'Original bio', es: 'Bio original', zh: '查看原文简介' })}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
