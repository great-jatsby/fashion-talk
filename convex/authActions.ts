import { v } from 'convex/values';
import { action } from './_generated/server';
import { internal } from './_generated/api';
import { generateSixDigitOtp, isValidEmail, normalizeEmail } from './authCrypto';

type EmailLocale = 'en' | 'es' | 'zh';

const RESERVED_DUMMY_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'invalid',
  'localhost',
]);

function isBlockedDummyEmailDomain(email: string): boolean {
  const domain = (email.split('@')[1] || '').toLowerCase().trim();
  if (!domain) return true;
  if (RESERVED_DUMMY_EMAIL_DOMAINS.has(domain)) return true;
  return domain.endsWith('.invalid') || domain.endsWith('.localhost') || domain.endsWith('.example');
}

function buildOtpEmailHtml(code: string, locale: EmailLocale): { subject: string; html: string } {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  const fontStack =
    "-apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', 'Helvetica Neue', 'PingFang SC', 'Noto Sans SC', sans-serif";

  if (locale === 'es') {
    return {
      subject: `${spaced} es tu código de acceso · Fashion Talk`,
      html: `
        <div style="font-family: ${fontStack}; background: #FCFBFA; color: #111111; padding: 40px 20px;">
          <div style="max-width: 460px; margin: 0 auto; background: #FFFFFF; border: 1px solid #EAE6DE; border-radius: 24px; padding: 36px 32px;">
            <p style="font-size: 11px; font-weight: 600; letter-spacing: 0.22em; color: #8A867E; text-transform: uppercase; margin: 0 0 14px;">FASHION TALK</p>
            <h1 style="font-size: 24px; font-weight: 600; letter-spacing: -0.02em; margin: 0 0 10px; color: #111111;">Tu código de acceso</h1>
            <p style="font-size: 14px; color: #5C5954; line-height: 1.65; margin: 0 0 24px;">
              Introduce este código de 6 dígitos para entrar en tu estudio, guardar tus iteraciones de diseño y personalizar tu tarjeta digital. Caduca en 10 minutos.
            </p>
            <div style="background: #F3F1ED; border-radius: 16px; padding: 22px; text-align: center; font-size: 32px; letter-spacing: 0.24em; font-weight: 700; color: #111111;">
              ${spaced}
            </div>
            <p style="font-size: 12px; color: #8A867E; margin: 24px 0 0; line-height: 1.6;">
              Si no solicitaste este código, puedes ignorar este mensaje con total tranquilidad.
            </p>
          </div>
        </div>
      `,
    };
  }

  if (locale === 'zh') {
    return {
      subject: `${spaced} 是你的登录验证码 · Fashion Talk`,
      html: `
        <div style="font-family: ${fontStack}; background: #FCFBFA; color: #111111; padding: 40px 20px;">
          <div style="max-width: 460px; margin: 0 auto; background: #FFFFFF; border: 1px solid #EAE6DE; border-radius: 24px; padding: 36px 32px;">
            <p style="font-size: 11px; font-weight: 600; letter-spacing: 0.22em; color: #8A867E; text-transform: uppercase; margin: 0 0 14px;">FASHION TALK</p>
            <h1 style="font-size: 24px; font-weight: 600; letter-spacing: -0.02em; margin: 0 0 10px; color: #111111;">你的登录验证码</h1>
            <p style="font-size: 14px; color: #5C5954; line-height: 1.65; margin: 0 0 24px;">
              请输入下方一次性 6 位验证码安全登录 Fashion Talk，保存你的设计改款历史并自定义你的独立工作室数字名片。验证码 10 分钟内有效。
            </p>
            <div style="background: #F3F1ED; border-radius: 16px; padding: 22px; text-align: center; font-size: 32px; letter-spacing: 0.24em; font-weight: 700; color: #111111;">
              ${spaced}
            </div>
            <p style="font-size: 12px; color: #8A867E; margin: 24px 0 0; line-height: 1.6;">
              如果这不是你本人的操作，请直接忽略此邮件。切勿将验证码分享给他人。
            </p>
          </div>
        </div>
      `,
    };
  }

  return {
    subject: `${spaced} is your sign-in code · Fashion Talk`,
    html: `
      <div style="font-family: ${fontStack}; background: #FCFBFA; color: #111111; padding: 40px 20px;">
        <div style="max-width: 460px; margin: 0 auto; background: #FFFFFF; border: 1px solid #EAE6DE; border-radius: 24px; padding: 36px 32px;">
          <p style="font-size: 11px; font-weight: 600; letter-spacing: 0.22em; color: #8A867E; text-transform: uppercase; margin: 0 0 14px;">FASHION TALK</p>
          <h1 style="font-size: 24px; font-weight: 600; letter-spacing: -0.02em; margin: 0 0 10px; color: #111111;">Your sign-in code</h1>
          <p style="font-size: 14px; color: #5C5954; line-height: 1.65; margin: 0 0 24px;">
            Enter this one-time 6-digit code to sign in to Fashion Talk, save your garment iterations, and customize your studio calling card. Expires in 10 minutes.
          </p>
          <div style="background: #F3F1ED; border-radius: 16px; padding: 22px; text-align: center; font-size: 32px; letter-spacing: 0.24em; font-weight: 700; color: #111111;">
            ${spaced}
          </div>
          <p style="font-size: 12px; color: #8A867E; margin: 24px 0 0; line-height: 1.6;">
            If you didn't request this sign-in, you can safely ignore this email. Never share this code with anyone.
          </p>
        </div>
      </div>
    `,
  };
}

export const requestEmailOtp = action({
  args: {
    email: v.string(),
    locale: v.optional(v.union(v.literal('en'), v.literal('es'), v.literal('zh'))),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    ok: boolean;
    challengeId?: string;
    expiresAt?: number;
    deliveryMode?: 'resend' | 'staging-preview';
    devOtpCode?: string;
    cooldownSeconds?: number;
    error?: string;
  }> => {
    const email = normalizeEmail(args.email);
    if (!isValidEmail(email) || isBlockedDummyEmailDomain(email)) {
      return { ok: false, error: 'INVALID_EMAIL' };
    }

    const locale: EmailLocale = args.locale ?? 'en';
    const code = generateSixDigitOtp();

    let challenge: { challengeId: string; expiresAt: number };
    try {
      challenge = await ctx.runMutation(internal.auth.createOtpChallenge, {
        email,
        code,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('RATE_LIMIT_COOLDOWN:')) {
        const sec = Number(msg.split('RATE_LIMIT_COOLDOWN:')[1]?.trim() || '45');
        return { ok: false, error: 'RATE_LIMIT_COOLDOWN', cooldownSeconds: sec };
      }
      if (msg.includes('RATE_LIMIT_HOURLY')) {
        return { ok: false, error: 'RATE_LIMIT_HOURLY' };
      }
      return { ok: false, error: 'CHALLENGE_FAILED' };
    }

    const resendKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'Fashion Talk <auth@fashiontalk.app>';
    const isProdEnv = process.env.FASHION_TALK_ENV === 'production';

    if (resendKey) {
      const { subject, html } = buildOtpEmailHtml(code, locale);
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [email],
          subject,
          html,
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        console.error('Resend API error:', res.status, text);
        return { ok: false, error: 'RESEND_DELIVERY_FAILED' };
      }

      return {
        ok: true,
        challengeId: challenge.challengeId,
        expiresAt: challenge.expiresAt,
        deliveryMode: 'resend',
        cooldownSeconds: 45,
      };
    }

    // Fail-closed in production if RESEND_API_KEY is missing
    if (isProdEnv) {
      return { ok: false, error: 'RESEND_NOT_CONFIGURED' };
    }

    // Safe Staging Sandbox preview mode until RESEND_API_KEY is configured via `npx convex env set`
    return {
      ok: true,
      challengeId: challenge.challengeId,
      expiresAt: challenge.expiresAt,
      deliveryMode: 'staging-preview',
      devOtpCode: code,
      cooldownSeconds: 45,
    };
  },
});
