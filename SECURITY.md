# Security Policy

## Architecture & Zero-Secret Client Model

Fashion Talk is engineered as a public-good, Bring-Your-Own-Agent (BYOA) fashion design and fit-verification platform:

- **Zero Platform AI API Keys**: The web client and edge Worker store zero platform LLM/image API keys. Users bring their own local AI keys (stored strictly in their own browser `localStorage`, never transmitted to Fashion Talk servers) or connect via authenticated Open MCP (`ft_live_...` SHA-256 hashed tokens).
- **Hashed Passwordless 2FA & Sessions**: Email OTP codes (`codeHash + salt`), bearer sessions (`tokenHash`), and Open MCP tokens (`tokenHash`) are stored exclusively as SHA-256 digests at rest in Convex.
- **HMAC-Verified Stripe Webhooks**: Checkout links on the client are zero-secret public `https://buy.stripe.com/*` Payment Links. Entitlement mutations occur exclusively via Web Crypto HMAC-SHA256 verified webhooks (`STRIPE_WEBHOOK_SECRET` stored only in Convex environment variables) bound to server-issued `ftchk_<32hex>` ownership tokens.
- **Owner-Scoped Buyer PII**: Bespoke alteration inquiries (`studioInquiries`) require verified studio owner session authentication (`resolveSession`) before any buyer contact fields can be read.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report suspected vulnerabilities privately via GitHub Private Vulnerability Reporting on `great-jatsby/fashion-talk` or email `security@fashiontalk.app` with reproduction steps. We aim to acknowledge reports within 48 hours and ship verified fixes promptly.
