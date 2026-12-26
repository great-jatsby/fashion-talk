import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Edit3,
  LogOut,
  Settings,
  X,
} from 'lucide-react';
import { IS_STAGING } from '../config/creator';
import { pick } from '../data/i18n';
import { prefetchChunk } from '../engine/instantPrefetch';
import { AuthSessionState, Locale, StudioBackdrop } from '../types/fashion';
import { CoatHangerIcon, WovenLabelIcon } from './AtelierIcons';
import { BrandMark } from './BrandMark';
import type { SupportModalFocus } from './SupportProjectModal';

export type PrimaryView = 'stage' | 'protocol' | 'designers' | 'closet' | 'designer-card';

export interface ActiveSubSpaceIndicator {
  parentTab: 'stage' | 'designers';
  badge: string;
  onExit: () => void;
}

interface MinimalHeaderProps {
  view: PrimaryView;
  activeSubSpace?: ActiveSubSpaceIndicator | null;
  onChangeView: (view: Exclude<PrimaryView, 'designer-card'>) => void;
  locale: Locale;
  backdrop: StudioBackdrop;
  onOpenPreferencesModal: () => void;
  onOpenSupportModal?: (focus?: SupportModalFocus) => void;
  onOpenQuickLaunch?: () => void;
  authSession: AuthSessionState | null;
  myCount: number;
  onOpenAuthModal: () => void;
  onOpenMyCard?: (editMode?: boolean) => void;
  onQuickSignOut?: () => void;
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
 * Zero-Overlap Spatial Wayfinding Fashion Masthead (Formally Bounded via `layoutBudget.ts`, Invariant I-26):
 * - All 3 horizontal zones (`Left Brand`, `Center Gliding Tabs`, `Right Actions`) are `shrink-0` so
 *   `whitespace-nowrap` text can NEVER bleed beneath sibling capsules at intermediate widths (768–1080px).
 * - Desktop tab bar activates at `md` (>= 768px) while `MobileBottomDock` (`md:hidden`) serves < 768px.
 * - Typography-led luxury restraint: clean sculpted Stockman dress-form emblem + understated jewel dots
 *   instead of cluttered SaaS clipart icons.
 */
export const MinimalHeader: React.FC<MinimalHeaderProps> = ({
  view,
  activeSubSpace = null,
  onChangeView,
  locale,
  backdrop,
  onOpenPreferencesModal,
  onOpenSupportModal,
  onOpenQuickLaunch,
  authSession,
  myCount,
  onOpenAuthModal,
  onOpenMyCard,
  onQuickSignOut,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [beamKey, setBeamKey] = useState(0);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const navTrackRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [gliderBox, setGliderBox] = useState<{ left: number; width: number; ready: boolean }>({
    left: 4,
    width: 88,
    ready: false,
  });

  useEffect(() => {
    const onSpatial = () => {
      setBeamKey((k) => k + 1);
    };
    window.addEventListener('ft:spatial-transition', onSpatial);
    return () => window.removeEventListener('ft:spatial-transition', onSpatial);
  }, []);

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
    id: 'stage' | 'designers' | 'closet';
    label: string;
    compactLabel: string;
    count?: number;
  }> = [
    {
      id: 'stage',
      label: pick(locale, { en: 'Explore', es: 'Explorar', zh: '探索' }),
      compactLabel: pick(locale, { en: 'Explore', es: 'Explorar', zh: '探索' }),
    },
    {
      id: 'designers',
      label: pick(locale, { en: 'Studios', es: 'Estudios', zh: '工作室' }),
      compactLabel: pick(locale, { en: 'Studios', es: 'Estudios', zh: '工作室' }),
    },
    {
      id: 'closet',
      label: pick(locale, { en: 'My Designs', es: 'Mis Diseños', zh: '我的设计' }),
      compactLabel: pick(locale, { en: 'Saved', es: 'Míos', zh: '我的' }),
      count: myCount > 0 ? myCount : undefined,
    },
  ];

  const activePrimaryId: 'stage' | 'designers' | 'closet' =
    view === 'designers' || view === 'designer-card'
      ? 'designers'
      : view === 'closet'
        ? 'closet'
        : 'stage';

  const activeIndex = navItems.findIndex((item) => item.id === activePrimaryId);
  const activeMobileLabel =
    activeSubSpace?.badge ??
    navItems.find((item) => item.id === activePrimaryId)?.compactLabel ??
    'Explore';

  useLayoutEffect(() => {
    const measure = () => {
      const btn = tabRefs.current[activePrimaryId];
      if (!btn) return;
      setGliderBox({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: true,
      });
    };
    measure();
    if (typeof ResizeObserver === 'undefined' || !navTrackRef.current) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(navTrackRef.current);
    return () => ro.disconnect();
  }, [activePrimaryId, locale, myCount]);

  const isPro = authSession?.user.plan === 'pro';

  return (
    <header className="sticky top-0 z-40 ft-header ft-masthead-layer backdrop-blur-xl relative">
      <div className="max-w-[1380px] mx-auto px-3 sm:px-5 md:px-4 lg:px-8 xl:px-10 h-14 md:h-16 flex items-center justify-between gap-2 md:gap-3">
        {/* Zone 1 (Left, shrink-0): Couture Dress-Form Emblem + Wordmark + Mobile Sub-Space Chip */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onChangeView('stage')}
            className="flex items-center gap-1.5 sm:gap-2 text-left group cursor-pointer shrink-0 ft-press"
            aria-label="Fashion Talk Home"
          >
            <BrandMark
              variant="bare"
              className="w-[22px] h-[22px] sm:w-[25px] sm:h-[25px] transition-transform duration-300 group-hover:scale-[1.06]"
            />
            <span
              className={`${
                activeSubSpace ? 'hidden min-[480px]:inline-flex' : 'inline-flex'
              } items-baseline gap-1 sm:gap-1.5 tracking-[0.14em] lg:tracking-[0.21em] text-[10.5px] sm:text-[11.5px] lg:text-[12px] font-semibold uppercase leading-none whitespace-nowrap`}
            >
              <span>FASHION</span>
              <span
                className={`ft-muted font-normal ${
                  activeSubSpace ? 'hidden sm:inline md:hidden lg:inline' : ''
                }`}
              >
                TALK
              </span>
            </span>
          </button>

          {/* Mobile/Small-Tablet Location Indicator (< 768px) */}
          {activeSubSpace ? (
            <button
              type="button"
              onClick={activeSubSpace.onExit}
              className="md:hidden ft-subspace-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] text-[10px] font-semibold max-w-[92px] sm:max-w-[140px] cursor-pointer shrink-0"
              title={pick(locale, {
                en: 'Return to parent view',
                es: 'Volver a la vista anterior',
                zh: '点击返回上一级',
              })}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#E06D58] shrink-0" />
              <span className="truncate">{activeMobileLabel}</span>
              <X className="w-2.5 h-2.5 opacity-80 shrink-0" />
            </button>
          ) : (
            <span className="hidden min-[430px]:inline-flex md:hidden items-center gap-1 px-2 py-0.5 rounded-full ft-wash text-[10px] font-semibold max-w-[80px] truncate shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--signal-vermilion)] shrink-0" />
              <span className="truncate">{activeMobileLabel}</span>
            </span>
          )}

          {IS_STAGING && (
            <span
              className="hidden 2xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full ft-wash text-[10px] font-medium tracking-wide uppercase ft-muted shrink-0"
              title="Staging preview environment"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--signal-vermilion)]" />
              <span>Staging</span>
            </span>
          )}
        </div>

        {/* Zone 2 (Center, >= 768px, shrink-0): High-Contrast Sliding Ink Capsule Navigation */}
        <div className="hidden md:flex items-center gap-2 shrink-0">
          <nav
            ref={navTrackRef}
            aria-label="Primary navigation"
            className="ft-nav-track relative inline-flex items-center p-1 rounded-full shrink-0"
          >
            <span
              aria-hidden="true"
              className="ft-nav-glider pointer-events-none absolute top-1 bottom-1 left-0 rounded-full"
              style={{
                width: `${gliderBox.width}px`,
                transform: `translateX(${gliderBox.left}px)`,
                opacity: gliderBox.ready ? 1 : 0,
              }}
            />
            {navItems.map((item) => {
              const active = activePrimaryId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  ref={(el) => {
                    tabRefs.current[item.id] = el;
                  }}
                  aria-current={active && !activeSubSpace ? 'page' : undefined}
                  onMouseEnter={() => {
                    if (item.id === 'designers') prefetchChunk('studios');
                    if (item.id === 'closet') prefetchChunk('saved');
                  }}
                  onClick={() => onChangeView(item.id)}
                  className={`relative z-10 px-3 xl:px-4 py-1.5 rounded-full inline-flex items-center gap-1.5 text-[12px] xl:text-[12.5px] whitespace-nowrap cursor-pointer transition-colors duration-200 ${
                    active
                      ? 'text-[var(--btn-primary-fg)] font-semibold'
                      : 'ft-secondary hover:text-[var(--ink)] font-medium'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rounded-full bg-[#E06D58] shrink-0"
                    />
                  )}
                  <span className="xl:hidden">{item.compactLabel}</span>
                  <span className="hidden xl:inline">{item.label}</span>
                  {item.count !== undefined && (
                    <span
                      className={`text-[10px] font-mono-tech px-1.5 py-0.2 rounded-full ${
                        active
                          ? 'bg-white/18 text-[var(--btn-primary-fg)]'
                          : 'bg-black/6 ft-muted'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {activeSubSpace && (
            <div className="ft-subspace-chip inline-flex items-center gap-1 shrink-0">
              <ChevronRight className="w-3.5 h-3.5 ft-muted shrink-0" />
              <button
                type="button"
                aria-current="page"
                onClick={activeSubSpace.onExit}
                className="px-2.5 xl:px-3 py-1.5 rounded-full bg-[var(--surface-elevated)] text-[var(--ink)] ring-1.5 ring-[var(--signal-vermilion)]/45 shadow-xs inline-flex items-center gap-1.5 text-[11.5px] xl:text-[12px] font-semibold max-w-[100px] lg:max-w-[132px] xl:max-w-[184px] cursor-pointer hover:bg-[var(--surface-wash)] transition-colors"
                title={pick(locale, {
                  en: 'Active view — click to return',
                  es: 'Vista activa — clic para volver',
                  zh: '当前所在子视图 · 点击返回上一级',
                })}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--signal-vermilion)] shrink-0" />
                <span className="truncate">{activeSubSpace.badge}</span>
                <X className="w-3 h-3 ft-muted hover:text-[var(--ink)] shrink-0" />
              </button>
            </div>
          )}
        </div>

        {/* Zone 3 (Right, shrink-0): Typography-Led Quickstart + Pro + Language/Backdrop + Account */}
        <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
          {onOpenQuickLaunch && (
            <button
              type="button"
              onMouseEnter={() => {
                prefetchChunk('quickstart');
              }}
              onClick={onOpenQuickLaunch}
              className={`${
                activeSubSpace ? 'hidden 2xl:inline-flex' : 'hidden xl:inline-flex'
              } px-3 h-8 rounded-full ft-pill hover:text-[var(--ink)] text-[11.5px] font-medium items-center gap-1.5 cursor-pointer ft-press whitespace-nowrap`}
              title={pick(locale, {
                en: 'Quickstart: Instant Card Preview Link, Fit Test & Deploy',
                es: 'Inicio Rápido: Vista Previa de Tarjeta y Despliegue',
                zh: '快速开始：免登录名片预览、一键测码与部署',
              })}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--signal-vermilion)] shrink-0" />
              <span>
                {pick(locale, {
                  en: 'Quickstart',
                  es: 'Inicio 1-Clic',
                  zh: '快速开始',
                })}
              </span>
            </button>
          )}

          {onOpenSupportModal && (
            <button
              type="button"
              onMouseEnter={() => {
                prefetchChunk('support');
              }}
              onClick={() => onOpenSupportModal(isPro ? 'studio_pro' : 'patron')}
              className={`px-2.5 xl:px-3 h-7 md:h-8 rounded-full text-[10.5px] md:text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer ft-press whitespace-nowrap ${
                isPro
                  ? 'bg-[var(--signal-sage)]/12 text-[var(--signal-sage)]'
                  : 'ft-pill hover:text-[var(--ink)]'
              }`}
              title={pick(locale, {
                en: 'Support Open Fashion or Claim Studio Pro ($5/mo)',
                es: 'Apoyar Proyecto o Activar Studio Pro ($5/mes)',
                zh: '支持开源公益项目或开通 Studio Pro 认证名片',
              })}
            >
              {isPro ? (
                <span>Pro ✓</span>
              ) : (
                <>
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rotate-45 bg-[var(--signal-vermilion)] shrink-0"
                  />
                  <span className="xl:hidden">
                    {pick(locale, { en: 'Pro', es: 'Pro', zh: '支持' })}
                  </span>
                  <span className="hidden xl:inline">
                    {pick(locale, {
                      en: 'Support · Pro',
                      es: 'Apoyar · Pro',
                      zh: '公益支持 · Pro',
                    })}
                  </span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPreferencesModal}
            className="px-2 md:px-2.5 h-7 md:h-8 rounded-full ft-pill text-[10.5px] md:text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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
              type="button"
              onClick={onOpenAuthModal}
              className="px-2.5 md:px-3.5 h-7 md:h-8 rounded-full ft-btn-primary text-[11px] md:text-[12px] font-medium whitespace-nowrap cursor-pointer inline-flex items-center"
            >
              {pick(locale, { en: 'Sign In', es: 'Entrar', zh: '登录' })}
            </button>
          ) : (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="px-2.5 md:px-3 h-7 md:h-8 rounded-full ft-btn-primary text-[11px] md:text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer max-w-[84px] sm:max-w-[120px] md:max-w-[104px] lg:max-w-[124px] xl:max-w-[164px]"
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
                  className="absolute right-0 mt-2 w-60 rounded-2xl ft-card py-2 z-50 animate-modal-pop"
                >
                  <div className="px-4 py-2 border-b border-[var(--whisper-line)]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold truncate">
                        {authSession.user.displayName}
                      </p>
                      {isPro && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--signal-sage)]/12 text-[var(--signal-sage)] text-[10px] font-semibold shrink-0">
                          PRO
                        </span>
                      )}
                    </div>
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
                      <WovenLabelIcon className="w-3.5 h-3.5 text-[var(--signal-vermilion)]" />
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

                    {onOpenQuickLaunch && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenQuickLaunch();
                        }}
                        className="w-full px-4 py-2 text-left text-xs hover:bg-[var(--surface-wash)] inline-flex items-center gap-2.5 cursor-pointer"
                      >
                        <span className="w-3.5 h-3.5 inline-flex items-center justify-center">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--signal-vermilion)]" />
                        </span>
                        <span>
                          {pick(locale, {
                            en: 'Quickstart & Marketing Kit',
                            es: 'Kit Marketing y Despliegue',
                            zh: '名片营销与一键部署',
                          })}
                        </span>
                      </button>
                    )}

                    {onOpenSupportModal && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenSupportModal('studio_pro');
                        }}
                        className="w-full px-4 py-2 text-left text-xs hover:bg-[var(--surface-wash)] inline-flex items-center gap-2.5 cursor-pointer"
                      >
                        <span className="w-3.5 h-3.5 inline-flex items-center justify-center">
                          <span className="w-1.5 h-1.5 rotate-45 bg-[var(--signal-vermilion)]" />
                        </span>
                        <span>
                          {isPro
                            ? pick(locale, {
                                en: 'Studio Pro & Billing ✓',
                                es: 'Studio Pro y Facturación ✓',
                                zh: '管理 Studio Pro 与发票 ✓',
                              })
                            : pick(locale, {
                                en: 'Upgrade to Studio Pro ($5/mo)',
                                es: 'Activar Studio Pro ($5/mes)',
                                zh: '升级 Studio Pro ($5/月 · 年省$11)',
                              })}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onChangeView('closet');
                      }}
                      className="w-full px-4 py-2 text-left text-xs hover:bg-[var(--surface-wash)] inline-flex items-center gap-2.5 cursor-pointer"
                    >
                      <CoatHangerIcon className="w-3.5 h-3.5 ft-secondary" />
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

      {/* Bottom Spatial Zone Hairline & Transition Shimmer Beam */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative h-[2px] w-full overflow-hidden bg-transparent"
      >
        <div
          className="h-full transition-all duration-350 ease-out"
          style={{
            width: '33.333%',
            transform: `translateX(${Math.max(0, activeIndex) * 100}%)`,
            backgroundColor: activeSubSpace ? 'var(--signal-vermilion)' : 'var(--ink)',
            opacity: activeSubSpace ? 0.88 : 0.42,
          }}
        />
        {beamKey > 0 && (
          <div
            key={beamKey}
            className="animate-wayfinding-beam absolute inset-y-0 left-0 w-1/2"
            style={{
              background:
                'linear-gradient(90deg, transparent, var(--signal-vermilion), var(--ink), transparent)',
            }}
          />
        )}
      </div>
    </header>
  );
};
