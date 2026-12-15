import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  Clock,
  Cpu,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { pick } from '../data/i18n';
import { StudioCardPreviewDraft } from '../engine/cardPreviewCodec';
import {
  logoutSessionInConvex,
  requestEmailOtpInConvex,
  revokeAllSessionsInConvex,
  verifyOtpInConvex,
} from '../engine/convexBridge';
import { AuthSessionState, Locale } from '../types/fashion';

interface AuthModalProps {
  open: boolean;
  locale: Locale;
  authSession: AuthSessionState | null;
  sessionToken: string | null;
  claimDraft?: StudioCardPreviewDraft | null;
  onAuthenticated: (token: string, sessionState: AuthSessionState) => void;
  onSignedOut: () => void;
  onOpenMyCard: (handle: string) => void;
  onOpenMcpHub: () => void;
  onClose: () => void;
}

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  const os = /Mac OS X/i.test(ua)
    ? 'macOS'
    : /iPhone|iPad/i.test(ua)
      ? 'iOS'
      : /Android/i.test(ua)
        ? 'Android'
        : /Windows/i.test(ua)
          ? 'Windows'
          : 'Linux';
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
      ? 'Chrome'
      : /Safari\//i.test(ua)
        ? 'Safari'
        : /Firefox\//i.test(ua)
          ? 'Firefox'
          : 'Browser';
  return `${browser} · ${os}`;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  locale,
  authSession,
  sessionToken,
  claimDraft,
  onAuthenticated,
  onSignedOut,
  onOpenMyCard,
  onOpenMcpHub,
  onClose,
}) => {
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [email, setEmail] = useState('');
  const [rememberDays, setRememberDays] = useState<14 | 30>(14);
  const [challengeId, setChallengeId] = useState('');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<'resend' | 'staging-preview' | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (!open) return null;

  const formatError = (code?: string, waitSec?: number): string => {
    switch (code) {
      case 'INVALID_EMAIL':
        return pick(locale, {
          en: 'Please enter a valid email address.',
          es: 'Introduce una dirección de correo válida.',
          zh: '请输入有效的邮箱地址。',
        });
      case 'RATE_LIMIT_COOLDOWN':
        return pick(locale, {
          en: `Please wait ${waitSec ?? 45}s before requesting another code.`,
          es: `Espera ${waitSec ?? 45}s antes de pedir otro código.`,
          zh: `发送过于频繁，请 ${waitSec ?? 45} 秒后再试。`,
        });
      case 'RATE_LIMIT_HOURLY':
        return pick(locale, {
          en: 'Hourly limit reached. Please try again later.',
          es: 'Límite por hora alcanzado. Inténtalo más tarde.',
          zh: '本小时发送次数已达上限，请稍后再试。',
        });
      case 'INVALID_CODE':
        return pick(locale, {
          en: 'Incorrect 6-digit code. Please double-check and try again.',
          es: 'Código de 6 dígitos incorrecto. Revísalo e inténtalo de nuevo.',
          zh: '6 位验证码不正确，请核对后重试。',
        });
      case 'CODE_EXPIRED':
        return pick(locale, {
          en: 'This verification code has expired. Request a new one.',
          es: 'Este código ha caducado. Solicita uno nuevo.',
          zh: '验证码已过期，请重新发送。',
        });
      case 'TOO_MANY_ATTEMPTS':
        return pick(locale, {
          en: 'Too many failed attempts. Please request a fresh verification code.',
          es: 'Demasiados intentos fallidos. Solicita un código nuevo.',
          zh: '错误次数过多，请重新获取验证码。',
        });
      case 'RESEND_NOT_CONFIGURED':
        return pick(locale, {
          en: 'Email delivery is being configured (RESEND_API_KEY pending).',
          es: 'El envío de correo se está configurando (RESEND_API_KEY pendiente).',
          zh: '邮件服务尚未配置 RESEND_API_KEY。',
        });
      default:
        return pick(locale, {
          en: 'Verification could not be completed. Please try again.',
          es: 'No se pudo completar la verificación. Inténtalo de nuevo.',
          zh: '验证暂未完成，请稍后重试。',
        });
    }
  };

  const handleRequestCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await requestEmailOtpInConvex(email.trim(), locale);
      if (!res.ok || !res.challengeId) {
        setErrorMsg(formatError(res.error, res.cooldownSeconds));
        if (res.cooldownSeconds) setCooldown(res.cooldownSeconds);
        return;
      }
      setChallengeId(res.challengeId);
      setDeliveryMode(res.deliveryMode ?? null);
      setDevOtpPreview(res.devOtpCode ?? null);
      setCooldown(res.cooldownSeconds ?? 45);
      setDigits(['', '', '', '', '', '']);
      setStep('otp');
      window.setTimeout(() => inputRefs.current[0]?.focus(), 80);
    } catch {
      setErrorMsg(formatError('UNKNOWN'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (codeOverride?: string) => {
    const code = (codeOverride ?? digits.join('')).replace(/\D/g, '');
    if (code.length !== 6) {
      setErrorMsg(
        pick(locale, {
          en: 'Enter all 6 digits from your verification email.',
          es: 'Introduce los 6 dígitos del correo de verificación.',
          zh: '请输入完整的 6 位邮箱验证码。',
        }),
      );
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await verifyOtpInConvex({
        challengeId,
        email: email.trim(),
        code,
        rememberDays,
        deviceLabel: detectDeviceLabel(),
        claimDraft: claimDraft
          ? {
              handle: claimDraft.handle,
              displayName: claimDraft.displayName,
              bio: claimDraft.bio,
              specialty: claimDraft.specialty,
              location: claimDraft.location,
              cardTheme: claimDraft.cardTheme,
              avatarHex: claimDraft.avatarHex,
              instagram: claimDraft.instagram,
              website: claimDraft.website,
            }
          : undefined,
      });
      if (!res.ok) {
        setErrorMsg(formatError(res.error));
        return;
      }
      onAuthenticated(res.sessionToken, {
        session: res.session,
        activeSessions: [{ ...res.session, isCurrent: true }],
        agentTokens: [],
        user: res.user,
      });
      setStep('email');
      setDigits(['', '', '', '', '', '']);
      setDevOtpPreview(null);
    } catch {
      setErrorMsg(formatError('UNKNOWN'));
    } finally {
      setLoading(false);
    }
  };

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (clean.length > 1) {
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < 6 && i < clean.length; i++) next[i] = clean[i];
      setDigits(next);
      const focusIdx = Math.min(5, clean.length);
      inputRefs.current[focusIdx]?.focus();
      if (clean.length === 6) {
        void handleVerifyCode(clean);
      }
      return;
    }
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'Enter') {
      void handleVerifyCode();
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      if (sessionToken) await logoutSessionInConvex(sessionToken);
      onSignedOut();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeAll = async () => {
    setLoading(true);
    try {
      if (sessionToken) await revokeAllSessionsInConvex(sessionToken);
      onSignedOut();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const daysRemaining = authSession
    ? Math.max(1, Math.ceil((authSession.session.expiresAt - Date.now()) / (24 * 60 * 60 * 1000)))
    : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[75] bg-[#111110]/40 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Fashion Talk Authentication"
        onClick={(e) => e.stopPropagation()}
        className="gallery-modal w-full max-w-md overflow-hidden animate-modal-pop"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#EFECE5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#C83E2B]" />
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-[#6E6A62]">
              {authSession
                ? pick(locale, {
                    en: 'ATELIER IDENTITY & SESSIONS',
                    es: 'IDENTIDAD Y SESIONES',
                    zh: '账号安全与会话管理',
                  })
                : pick(locale, {
                    en: 'PASSWORDLESS 2FA EMAIL ACCESS',
                    es: 'ACCESO 2FA SIN CONTRASEÑA',
                    zh: '无密码两步邮箱验证码登录',
                  })}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#141312]/[0.05] hover:bg-[#141312]/[0.1] text-[#141312] flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Close authentication modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SIGNED IN VIEW: Account + Session Lifecycle Governance */}
        {authSession ? (
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[#F7F5F0] border border-[#E6E1D6]">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-editorial text-xl font-semibold shrink-0"
                style={{ backgroundColor: authSession.user.avatarHex }}
              >
                {authSession.user.displayName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-editorial text-xl font-semibold text-[#111110] truncate">
                  {authSession.user.displayName}
                </p>
                <p className="font-mono-tech text-[11px] text-[#6E6A62] truncate">
                  {authSession.user.handle}.fashiontalk.app
                </p>
                <p className="text-[11px] text-[#8A857C] truncate mt-0.5">
                  {authSession.user.email}
                </p>
              </div>
            </div>

            {/* Session Expiry & Security Telemetry */}
            <div className="p-4 rounded-2xl border border-[#E6E1D6] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#111110]">
                  <Clock className="w-3.5 h-3.5 text-[#C83E2B]" />
                  {pick(locale, {
                    en: 'Active Session Policy',
                    es: 'Vigencia de Sesión',
                    zh: '当前会话有效期',
                  })}
                </span>
                <span className="font-mono-tech text-[10.5px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {pick(locale, {
                    en: `${daysRemaining}d remaining`,
                    es: `${daysRemaining}d restantes`,
                    zh: `剩余 ${daysRemaining} 天`,
                  })}
                </span>
              </div>
              <p className="text-[11.5px] text-[#6E6A62] leading-relaxed">
                {pick(locale, {
                  en: `Signed in on ${authSession.session.deviceLabel}. Expires ${new Date(authSession.session.expiresAt).toLocaleDateString()} — fresh Email 2FA code required automatically after expiry.`,
                  es: `Sesión en ${authSession.session.deviceLabel}. Caduca el ${new Date(authSession.session.expiresAt).toLocaleDateString()} — tras caducar se solicitará un nuevo código por correo.`,
                  zh: `当前设备：${authSession.session.deviceLabel}。会话将于 ${new Date(authSession.session.expiresAt).toLocaleDateString()} 过期，到期后需重新验证邮箱 2FA 验证码。`,
                })}
              </p>
              <div className="flex items-center justify-between text-[11px] font-mono-tech text-[#8A857C] pt-1 border-t border-[#F1EDE4]">
                <span>
                  {pick(locale, {
                    en: `Active devices: ${authSession.activeSessions.length}`,
                    es: `Dispositivos activos: ${authSession.activeSessions.length}`,
                    zh: `活跃设备数：${authSession.activeSessions.length}`,
                  })}
                </span>
                <span>
                  {pick(locale, {
                    en: `Studio AI keys: ${authSession.agentTokens.length}`,
                    es: `Claves de IA: ${authSession.agentTokens.length}`,
                    zh: `个人 AI 密钥：${authSession.agentTokens.length}`,
                  })}
                </span>
              </div>
            </div>

            {/* Primary Navigation Shortcuts */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  onClose();
                  onOpenMyCard(authSession.user.handle);
                }}
                className="py-2.5 px-3 rounded-full bg-[#141312] hover:bg-[#B83324] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>
                  {pick(locale, {
                    en: 'My Studio Card',
                    es: 'Mi Tarjeta',
                    zh: '我的工作室名片',
                  })}
                </span>
              </button>
              <button
                onClick={() => {
                  onClose();
                  onOpenMcpHub();
                }}
                className="py-2.5 px-3 rounded-full bg-[#F6F4EF] hover:bg-[#EDEAE2] text-[#141312] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5 text-[#B83324]" />
                <span>
                  {pick(locale, { en: 'Connect My AI', es: 'Conectar Mi IA', zh: '连接我的 AI' })}
                </span>
              </button>
            </div>

            {/* Sign Out Controls */}
            <div className="flex items-center justify-between pt-3 border-t border-[#EFECE5] text-xs">
              <button
                onClick={handleLogout}
                disabled={loading}
                className="inline-flex items-center gap-1.5 text-[#6E6A62] hover:text-[#111110] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{pick(locale, { en: 'Sign out', es: 'Cerrar sesión', zh: '退出当前设备' })}</span>
              </button>
              <button
                onClick={handleRevokeAll}
                disabled={loading}
                className="text-[#C83E2B] hover:underline cursor-pointer"
              >
                {pick(locale, {
                  en: 'Sign out all devices',
                  es: 'Cerrar en todos los dispositivos',
                  zh: '注销所有设备会话',
                })}
              </button>
            </div>
          </div>
        ) : step === 'email' ? (
          /* STEP 1: ENTER EMAIL + SESSION TTL */
          <form onSubmit={handleRequestCode} className="p-6 space-y-5">
            <div className="space-y-1.5">
              {claimDraft && (
                <div className="p-3 mb-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-0.5">
                  <p className="font-mono-tech text-[10px] uppercase tracking-wider text-emerald-700 font-semibold">
                    {pick(locale, {
                      en: `CLAIMING PREVIEW CARD · @${claimDraft.handle}`,
                      es: `RECLAMANDO TARJETA · @${claimDraft.handle}`,
                      zh: `即将免费锁定预览名片 · @${claimDraft.handle}`,
                    })}
                  </p>
                  <p className="text-[11.5px] leading-snug">
                    {pick(locale, {
                      en: `Verify your email to lock ${claimDraft.handle}.fashiontalk.app for “${claimDraft.displayName}” with your custom bio & finish.`,
                      es: `Verifica tu correo para guardar ${claimDraft.handle}.fashiontalk.app («${claimDraft.displayName}») con tu bio personalizada.`,
                      zh: `验证邮箱后将直接为你开通「${claimDraft.displayName}」(${claimDraft.handle}.fashiontalk.app)，并自动保留你刚才定制的简介与材质。`,
                    })}
                  </p>
                </div>
              )}
              <h2 className="font-editorial text-3xl font-medium text-[#111110] leading-tight">
                {pick(locale, {
                  en: 'Claim your studio calling card.',
                  es: 'Reclama tu tarjeta de estudio.',
                  zh: '开启你的工作室数字名片。',
                })}
              </h2>
              <p className="text-xs text-[#6E6A62] leading-relaxed">
                {pick(locale, {
                  en: 'Zero passwords stored. We email a single-use 6-digit 2FA code via Resend to verify your identity and unlock your editable <handle>.fashiontalk.app calling card.',
                  es: 'Sin contraseñas vulnerables. Enviamos un código 2FA de un solo uso por correo vía Resend para verificar tu identidad y activar tu tarjeta <handle>.fashiontalk.app.',
                  zh: '无密码架构更安全：通过 Resend 发送一次性 6 位 2FA 邮箱验证码，验证即拥有可自由编辑的 <handle>.fashiontalk.app 专属名片与个人 AI 连接密钥。',
                })}
              </p>
            </div>

            <div className="space-y-2">
              <label className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#6E6A62]">
                {pick(locale, {
                  en: 'EMAIL ADDRESS',
                  es: 'CORREO ELECTRÓNICO',
                  zh: '电子邮箱',
                })}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8A857C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="designer@atelier.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#E6E1D6] focus:border-[#111110] focus:bg-white text-sm text-[#111110] placeholder:text-[#9E998E] focus:outline-none transition-colors"
                />
              </div>
            </div>

            {/* Session Expiry Preference */}
            <div className="space-y-2">
              <label className="block font-mono-tech text-[10px] uppercase tracking-wider text-[#6E6A62]">
                {pick(locale, {
                  en: 'SESSION EXPIRATION (AUTO RE-VERIFY AFTER)',
                  es: 'DURACIÓN DE SESIÓN (RE-VERIFICAR DESPUÉS)',
                  zh: '登录有效期（到期自动重新校验邮箱）',
                })}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {([14, 30] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setRememberDays(days)}
                    className={`py-2 px-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                      rememberDays === days
                        ? 'bg-[#111110] text-white border-[#111110]'
                        : 'bg-[#F7F5F0] text-[#524F49] border-[#E6E1D6] hover:border-[#111110]'
                    }`}
                  >
                    {days === 14
                      ? pick(locale, {
                          en: '14 Days · Standard',
                          es: '14 Días · Estándar',
                          zh: '14 天 · 标准安全',
                        })
                      : pick(locale, {
                          en: '30 Days · Trusted',
                          es: '30 Días · Confianza',
                          zh: '30 天 · 受信任设备',
                        })}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email.trim()}
              className="w-full py-3 bg-[#111110] hover:bg-[#B83324] disabled:opacity-40 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {pick(locale, {
                      en: 'Send 6-Digit Verification Code',
                      es: 'Enviar Código de 6 Dígitos',
                      zh: '发送 6 位邮箱验证码',
                    })}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          /* STEP 2: ENTER 6-DIGIT 2FA OTP CODE */
          <div className="p-6 space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech text-[#C83E2B]">
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {deliveryMode === 'resend'
                    ? pick(locale, {
                        en: 'SENT VIA RESEND',
                        es: 'ENVIADO VÍA RESEND',
                        zh: '已通过 RESEND 发送',
                      })
                    : pick(locale, {
                        en: 'STAGING SANDBOX PREVIEW',
                        es: 'VISTA PREVIA STAGING',
                        zh: 'STAGING 测试环境沙盒预览',
                      })}
                </span>
              </div>
              <h2 className="font-editorial text-2xl font-medium text-[#111110]">
                {pick(locale, {
                  en: 'Enter verification code',
                  es: 'Introduce tu código 2FA',
                  zh: '输入 6 位邮箱验证码',
                })}
              </h2>
              <p className="text-xs text-[#6E6A62]">
                {pick(locale, {
                  en: `Sent to ${email}. Single-use code expires in 10 minutes.`,
                  es: `Enviado a ${email}. Código de un solo uso válido 10 minutos.`,
                  zh: `已发送至 ${email}，一次性验证码 10 分钟内有效。`,
                })}
              </p>
            </div>

            {/* Staging Dev Preview Banner (NEVER shown once RESEND_API_KEY is configured or in production) */}
            {devOtpPreview && (
              <div className="p-3.5 rounded-2xl bg-[#F7F5F0] border border-[#E6E1D6] flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono-tech text-[9.5px] uppercase tracking-wider text-[#6E6A62] flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#C83E2B]" />
                    {pick(locale, {
                      en: 'STAGING OTP (RESEND KEY PENDING)',
                      es: 'OTP STAGING (CLAVE RESEND PENDIENTE)',
                      zh: 'STAGING 沙盒验证码（待接入 Resend Key）',
                    })}
                  </p>
                  <p className="font-mono-tech text-lg font-bold tracking-[0.2em] text-[#111110] mt-0.5">
                    {devOtpPreview.slice(0, 3)} {devOtpPreview.slice(3)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const split = devOtpPreview.split('');
                    setDigits(split);
                    void handleVerifyCode(devOtpPreview);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#111110] hover:bg-[#C83E2B] text-white text-[11px] font-medium cursor-pointer shrink-0 transition-colors"
                >
                  {pick(locale, { en: 'Fill & Verify', es: 'Rellenar', zh: '一键填入验证' })}
                </button>
              </div>
            )}

            {/* 6-Digit Auto-Advancing OTP Boxes */}
            <div className="grid grid-cols-6 gap-2">
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  aria-label={`Verification digit ${idx + 1}`}
                  className="h-12 w-full rounded-xl bg-[#F7F5F0] border border-[#E6E1D6] focus:border-[#111110] focus:bg-white text-center font-mono-tech text-lg font-semibold text-[#111110] focus:outline-none transition-colors"
                />
              ))}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleVerifyCode()}
              disabled={loading || digits.join('').length < 6}
              className="w-full py-3 bg-[#111110] hover:bg-[#B83324] disabled:opacity-40 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>
                    {pick(locale, {
                      en: 'Verify & Sign In',
                      es: 'Verificar y Entrar',
                      zh: '确认验证码并登录',
                    })}
                  </span>
                </>
              )}
            </button>

            <div className="flex items-center justify-between text-xs text-[#6E6A62]">
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setErrorMsg(null);
                }}
                className="hover:text-[#111110] cursor-pointer"
              >
                ← {pick(locale, { en: 'Change email', es: 'Cambiar correo', zh: '更换邮箱' })}
              </button>
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={() => void handleRequestCode()}
                className="disabled:opacity-50 hover:text-[#111110] cursor-pointer"
              >
                {cooldown > 0
                  ? pick(locale, {
                      en: `Resend in ${cooldown}s`,
                      es: `Reenviar en ${cooldown}s`,
                      zh: `${cooldown}s 后重发`,
                    })
                  : pick(locale, { en: 'Resend code', es: 'Reenviar código', zh: '重新发送' })}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};
