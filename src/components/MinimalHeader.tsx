import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Edit3, FolderHeart, IdCard, LogOut, Settings } from 'lucide-react';
import { IS_STAGING } from '../config/creator';
import { pick } from '../data/i18n';
import { AuthSessionState, BYOKConfig, Locale, StudioBackdrop } from '../types/fashion';
import { BrandMark } from './BrandMark';

export type PrimaryView = 'stage' | 'protocol' | 'designers' | 'closet' | 'designer-card';

interface MinimalHeaderProps {
  view: PrimaryView;
  onChangeView: (view: Exclude<PrimaryView, 'designer-card'>) => void;
  locale: Locale;
  backdrop: StudioBackdrop;
  onOpenPreferencesModal: () => void;
  config: BYOKConfig;
  authSession: AuthSessionState | null;
  myCount: number;
  pwaInstalled: boolean;
  onTriggerPwaInstall: () => void;
  onOpenAgentDrawer: () => void;
  onOpenAuthModal: () => void;
  onOpenMyCard?: (editMode?: boolean) => void;
  onQuickSignOut?: () => void;
  onOpenManifesto: () => void;
}

const LOCALE_SHORT: Record<Locale, string> = {
  en: 'EN',
  es: 'ES',
  zh: '中',
};

const BACKDROP_SWATCH: Record<StudioBackdrop, string> = {
  stone: '#E6E4DE',
  darkroom: '#1D1D22',
  paper: '#FAF8F4',
};

/**
 * V1.1 Ultra-Calm Luxury Fashion Masthead:
 * Bespoke silk shawl-collar emblem, 3 unmistakable human destinations (Explore · Studios · Saved),
 * language toggle, and Sign In / Signed-In Quick Calling Card Menu.
 */
export const MinimalHeader: React.FC<MinimalHeaderProps> = ({
  view,
  onChangeView,
  locale,
  backdrop,
  onOpenPreferencesModal,
  authSession,
  myCount,
  onOpenAuthModal,
  onOpenMyCard,
  onQuickSignOut,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const navItems: Array<{
    id: Exclude<PrimaryView, 'designer-card'>;
    label: string;
    mobileLabel: string;
    count?: number;
  }> = [
    {
      id: 'stage',
      label: pick(locale, { en: 'Explore', es: 'Explorar', zh: '探索与设计' }),
      mobileLabel: pick(locale, { en: 'Explore', es: 'Explorar', zh: '探索' }),
    },
    {
      id: 'designers',
      label: pick(locale, { en: 'Studios', es: 'Estudios', zh: '工作室' }),
      mobileLabel: pick(locale, { en: 'Studios', es: 'Estudios', zh: '工作室' }),
    },
    {
      id: 'closet',
      label: pick(locale, { en: 'My Designs', es: 'Mis Diseños', zh: '我的迭代' }),
      mobileLabel: pick(locale, { en: 'Saved', es: 'Míos', zh: '我的' }),
      count: myCount > 0 ? myCount : undefined,
    },
  ];

  return (
    <header className="sticky top-0 z-40 ft-header backdrop-blur-xl">
      <div className="max-w-[1380px] mx-auto px-3 sm:px-10 h-16 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Left: Sculptural Silk Shawl-Collar Emblem + Clean Modern Sans Wordmark */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={() => onChangeView('stage')}
            className="flex items-center gap-2 sm:gap-2.5 text-left group cursor-pointer shrink-0 ft-press"
            aria-label="Fashion Talk Home"
          >
            <BrandMark
              variant="bare"
              className={`w-7 h-7 transition-transform duration-300 group-hover:scale-[1.06] ${
                backdrop === 'darkroom' ? 'invert' : ''
              }`}
            />
            <span className="hidden sm:inline-flex items-baseline gap-1.5 tracking-[0.22em] text-[12px] font-semibold uppercase leading-none whitespace-nowrap">
              <span>FASHION</span>
              <span className="ft-muted font-normal">TALK</span>
            </span>
          </button>

          {IS_STAGING && (
            <span
              className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full ft-wash text-[10px] font-medium tracking-wide uppercase ft-muted"
              title="Staging preview environment"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--signal-vermilion)]" />
              Preview
            </span>
          )}
        </div>

        {/* Center: Clean 3-Word Human Navigation (Fits 390px cleanly with zero clipping!) */}
        <nav aria-label="Primary navigation" className="flex items-center gap-1 sm:gap-2">
          {navItems.map((item) => {
            const active =
              view === item.id || (view === 'designer-card' && item.id === 'designers');
            return (
              <button
                key={item.id}
                onMouseEnter={() => {
                  if (item.id === 'designers') void import('./DesignersDirectory');
                  if (item.id === 'closet') void import('./ArchiveView');
                }}
                onClick={() => onChangeView(item.id)}
                className={`px-2.5 sm:px-4 py-1.5 rounded-full inline-flex items-center gap-1.5 text-[11.5px] sm:text-[13px] whitespace-nowrap cursor-pointer ${
                  active ? 'ft-pill-active' : 'ft-pill'
                }`}
              >
                <span className="sm:hidden">{item.mobileLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
                {item.count !== undefined && (
                  <span className="hidden sm:inline text-[11px] ft-muted">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Language & Viewing Backdrop Modal Trigger + Account */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenPreferencesModal}
            className="px-2 sm:px-2.5 h-7 sm:h-8 rounded-full ft-pill text-[10.5px] sm:text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            title={pick(locale, {
              en: 'Language & Viewing Backdrop',
              es: 'Idioma y Fondo del Estudio',
              zh: '切换语言与观片底色',
            })}
            aria-label="Open language and backdrop settings"
          >
            <span
              className="w-2.5 h-2.5 rounded-full ring-1 ring-current/25 shrink-0"
              style={{ backgroundColor: BACKDROP_SWATCH[backdrop] }}
            />
            <span>{LOCALE_SHORT[locale]}</span>
          </button>

          {!authSession ? (
            <button
              onClick={onOpenAuthModal}
              className="px-2.5 sm:px-4 py-1.5 rounded-full ft-btn-primary text-[11.5px] sm:text-[12px] font-medium whitespace-nowrap cursor-pointer"
            >
              {pick(locale, { en: 'Sign In', es: 'Entrar', zh: '登录' })}
            </button>
          ) : (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="px-2.5 sm:px-3.5 py-1.5 rounded-full ft-btn-primary text-[11.5px] sm:text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer max-w-[130px] sm:max-w-[180px]"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: authSession.user.avatarHex || '#E06D58' }}
                />
                <span className="truncate">@{authSession.user.handle}</span>
                <ChevronDown className="w-3 h-3 opacity-75 shrink-0" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl ft-card py-2 z-50 animate-modal-pop"
                >
                  <div className="px-4 py-2 border-b border-[var(--whisper-line)]">
                    <p className="text-xs font-semibold truncate">
                      {authSession.user.displayName}
                    </p>
                    <p className="text-[11px] ft-muted truncate">
                      fashiontalk.app/@{authSession.user.handle}
                    </p>
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenMyCard?.(false);
                      }}
                      className="w-full px-4 py-2 text-left text-xs hover:bg-[var(--surface-wash)] inline-flex items-center gap-2.5 cursor-pointer"
                    >
                      <IdCard className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
                      <span>
                        {pick(locale, {
                          en: 'My Calling Card',
                          es: 'Mi Tarjeta Digital',
                          zh: '查看我的数字名片',
                        })}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenMyCard?.(true);
                      }}
                      className="w-full px-4 py-2 text-left text-xs hover:bg-[var(--surface-wash)] inline-flex items-center gap-2.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 ft-secondary" />
                      <span>
                        {pick(locale, {
                          en: 'Edit Card & Custom Link',
                          es: 'Editar Tarjeta y Enlace',
                          zh: '编辑名片与专属链接',
                        })}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onChangeView('closet');
                      }}
                      className="w-full px-4 py-2 text-left text-xs hover:bg-[var(--surface-wash)] inline-flex items-center gap-2.5 cursor-pointer"
                    >
                      <FolderHeart className="w-3.5 h-3.5 ft-secondary" />
                      <span>
                        {pick(locale, {
                          en: 'My Designs & Saved',
                          es: 'Mis Diseños',
                          zh: '我的改款与收藏',
                        })}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAuthModal();
                      }}
                      className="w-full px-4 py-2 text-left text-xs hover:bg-[var(--surface-wash)] inline-flex items-center gap-2.5 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 ft-secondary" />
                      <span>
                        {pick(locale, {
                          en: 'Account & Sessions',
                          es: 'Cuenta y Sesiones',
                          zh: '账号安全与设备',
                        })}
                      </span>
                    </button>
                  </div>

                  <div className="pt-1 border-t border-[var(--whisper-line)]">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        if (onQuickSignOut) onQuickSignOut();
                        else onOpenAuthModal();
                      }}
                      className="w-full px-4 py-2 text-left text-xs text-[var(--signal-vermilion)] hover:bg-[var(--surface-wash)] inline-flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{pick(locale, { en: 'Sign Out', es: 'Cerrar Sesión', zh: '退出登录' })}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
