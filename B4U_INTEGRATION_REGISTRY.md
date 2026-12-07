# B4U.chat — Integration Registry

Source of truth in code: `src/lib/registry/integrations.ts` (powers `/marketplace` and `/marketplace/[slug]`).

## Available Now
- **WhatsApp Business Cloud API** (`OAuth 2.0` / Direct Token) — `/settings?tab=whatsapp`
- **Google Sheets** (`OAuth 2.0` + Google Picker) — `/settings?tab=google`
- **Google Forms** (`OAuth 2.0` via linked Google Sheets) — `/settings?tab=google`
- **Stripe** (`Webhook` + Checkout) — `/settings?tab=billing`
- **OpenAI** (`API Key`) — `/agents`
- **Codex, Claude & Claude Code, Cursor, Gemini & Antigravity** (`MCP` via `mcp-server/`) — `/integrations`, `/developers#mcp`
- **Supabase, Vercel, Hostinger** (`SDK` / Hosting infrastructure)

## Beta
- **ChatGPT, Lovable, Bolt, Replit** (`API Key` via `/api/v1/*`)
- **GitHub, Netlify, Cloudflare** (`Webhook` / REST API)

## Coming Soon
- **Shopify** (`OAuth 2.0`)
- **WooCommerce** (`Native Plugin` / REST Webhooks)
- **n8n** (`Webhook` + dedicated community node)

## Planned
- **Website & E-commerce**: Wix, WordPress, Webflow, Magento, Squarespace
- **Payments**: Razorpay, PayPal, PayU, Cashfree, Eupago
- **Google Ecosystem**: Google Calendar, Gmail, Google Drive, Google Docs, Google Analytics, Google Ads, Google Search Console
- **Automation & CRM**: Zapier, Make, HubSpot, Zoho CRM, Salesforce
- **Marketing & Messaging**: Meta Ads (CTWA), Instagram Direct, Facebook Messenger, Mailchimp
