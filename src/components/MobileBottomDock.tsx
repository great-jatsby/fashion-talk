import React from 'react';
import { Plus } from 'lucide-react';
import { pick } from '../data/i18n';
import { Locale } from '../types/fashion';
import { CoatHangerIcon, LookbookGridIcon, WovenLabelIcon } from './AtelierIcons';
import type { PrimaryView } from './MinimalHeader';

interface MobileBottomDockProps {
  view: PrimaryView;
  isInStudio: boolean;
  myCount: number;
  locale: Locale;
  onSelectExplore: () => void;
  onQuickCreate: () => void;
  onSelectStudios: () => void;
  onSelectSaved: () => void;
}

/**
 * Ergonomic Thumb-Zone Floating Bottom Dock (`md:hidden`, < 768px):
 * Synchronized 1:1 with `MinimalHeader`'s `hidden md:flex` desktop tab bar so viewports
 * between 640px and 767px never attempt to cram desktop tabs into a narrow bar.
 * Uses bespoke 1.5px-stroke fashion atelier vector icons (Lookbook, Woven Label, Coat Hanger).
 */
export const MobileBottomDock: React.FC<MobileBottomDockProps> = ({
  view,
  isInStudio,
  myCount,
  locale,
  onSelectExplore,
  onQuickCreate,
  onSelectStudios,
  onSelectSaved,
}) => {
  const exploreActive = view === 'stage' || view === 'protocol';
  const studiosActive = view === 'designers' || view === 'designer-card';
  const savedActive = view === 'closet';

  return (
    <nav
      aria-label="Mobile navigation dock"
      className="md:hidden ft-mobile-dock-layer fixed inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[420px] bottom-2.5 z-40 rounded-2xl floating-island px-2 py-1.5 flex items-center justify-around gap-1"
      style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <button
        type="button"
        aria-current={exploreActive ? 'page' : undefined}
        onClick={onSelectExplore}
        className={`relative flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] cursor-pointer transition-all duration-200 ${
          exploreActive
            ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold shadow-sm'
            : 'ft-secondary font-medium'
        }`}
      >
        {exploreActive && (
          <span className="absolute top-1 right-2 w-1.5 h-1.5 rounded-full bg-[#E06D58]" />
        )}
        <LookbookGridIcon className="w-4 h-4" />
        <span>
          {view === 'stage' && isInStudio
            ? pick(locale, { en: 'Atelier', es: 'Taller', zh: '改款台' })
            : pick(locale, { en: 'Explore', es: 'Explorar', zh: '探索' })}
        </span>
      </button>

      <button
        type="button"
        onClick={onQuickCreate}
        className="px-3.5 py-2 rounded-xl bg-[var(--surface-wash)] text-[var(--ink)] ring-1 ring-[var(--whisper-line)] flex items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer shrink-0 ft-press"
      >
        <Plus className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
        <span>{pick(locale, { en: 'Create', es: 'Crear', zh: '新建' })}</span>
      </button>

      <button
        type="button"
        aria-current={studiosActive ? 'page' : undefined}
        onClick={onSelectStudios}
        className={`relative flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] cursor-pointer transition-all duration-200 ${
          studiosActive
            ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold shadow-sm'
            : 'ft-secondary font-medium'
        }`}
      >
        {studiosActive && (
          <span className="absolute top-1 right-2 w-1.5 h-1.5 rounded-full bg-[#E06D58]" />
        )}
        <WovenLabelIcon className="w-4 h-4" />
        <span>{pick(locale, { en: 'Studios', es: 'Estudios', zh: '工作室' })}</span>
      </button>

      <button
        type="button"
        aria-current={savedActive ? 'page' : undefined}
        onClick={onSelectSaved}
        className={`relative flex-1 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] cursor-pointer transition-all duration-200 ${
          savedActive
            ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] font-semibold shadow-sm'
            : 'ft-secondary font-medium'
        }`}
      >
        {savedActive && (
          <span className="absolute top-1 right-2 w-1.5 h-1.5 rounded-full bg-[#E06D58]" />
        )}
        <div className="relative">
          <CoatHangerIcon className="w-4 h-4" />
          {myCount > 0 && (
            <span className="absolute -top-1 -right-2.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[var(--signal-vermilion)] text-white text-[9px] font-mono-tech flex items-center justify-center leading-none">
              {myCount > 9 ? '9+' : myCount}
            </span>
          )}
        </div>
        <span>{pick(locale, { en: 'Saved', es: 'Míos', zh: '我的' })}</span>
      </button>
    </nav>
  );
};
