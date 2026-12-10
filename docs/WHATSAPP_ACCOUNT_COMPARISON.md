# B4U.chat — 6-Account WhatsApp Connection Comparison

> **Data Honesty Notice:** Production Supabase and Meta Graph API tokens are not present in local workspace `.env.local`. Below combines **directly observed evidence** (user screenshots, Hostinger logs, Meta WhatsApp Manager screenshots) and marks live DB / Graph API fields requiring read-only inspection as `[Pending SQL / Graph API Check]`.

## Comparison Matrix

| Dimension | Account 1: Nashatra Hotel *(Working)* | Account 2: Gokuldas Public School *(Working)* | Account 3: Account C *(Working)* | Account 4: Maruti Cab (`avadhbajaj02@gmail.com`) *(Affected)* | Account 5: Shikha Bajaj (`9406633778`) *(Affected)* | Account 6: Account F *(Affected)* |
|---|---|---|---|---|---|---|
| **Login Email** | `nakshatraweddings@gmail.com` (partial visible) | `gsskhargone@gmail.com` | `[Pending SQL]` | `avadhbajaj02@gmail.com` | `[Pending SQL]` | `[Pending SQL]` |
| **Display Name / Phone** | Nashatra Hotel / `+91 94250 88389` *(from inbox text)* | Gokuldas Public school / `+91 99931 97533` | `[Pending SQL]` | Maruti Cab / `+91 72823 16090` | shikha bajaj / `9406633778` | `[Pending SQL]` |
| **Business Portfolio / Owner** | `[Pending Meta Check]` | Owned by `Gokuldas Public school` | `[Pending Meta Check]` | Owned by `b4u.chat` (`1242971548900533`), `0 partners` | `[Pending Meta Check]` | `[Pending Meta Check]` |
| **WABA ID** | `[Pending SQL]` | `4280523502212475` | `[Pending SQL]` | `2200919450474685` *(previously wrong `1760242028347854`)* | `[Pending SQL]` | `[Pending SQL]` |
| **Phone Number ID** | `[Pending SQL]` | `1357191894147263` | `[Pending SQL]` | `1379464058575093` | `[Pending SQL]` | `[Pending SQL]` |
| **Outgoing Templates** | Working | Working (`155 Utility`, `2 Marketing`, `169 delivered`) | Working | Working (`6 Utility`, `122 sent / 122 delivered`) | Worked Saturday before `shikhabajaj.online` shift | Working *(reported)* |
| **Incoming Messages (Meta → UI)** | Working (`Hey` at Dec 9 `13:16` in Inbox) | Working (`12` service msgs delivered, live check passed Dec 10) | Working *(reported)* | **Failing in B4U.chat** (`Messages received` rose `50 → 62` in Meta, `0` reached `b4u.chat`) | **Stopped ~2 days ago** (coincides with `shikhabajaj.online` shift returning `404`) | **Not receiving** |
| **WABA `subscribed_apps` (`1543169234022851`)** | Confirmed indirectly by delivery | Verified live via `/api/gss/provision` | `[Pending Graph API]` | `[Click Verify with Meta after 9429838]` *(prior UI hid mismatch)* | `[Pending Graph API]` | `[Pending Graph API]` |
| **WABA `override_callback_uri`** | None / `b4u.chat` | None / `b4u.chat` | `[Pending Graph API]` | `[Pending Graph API — inspect for shikhabajaj.online]` | `[Pending Graph API]` | `[Pending Graph API]` |
| **Phone `webhook_configuration`** | `[Pending Graph API]` | `[Pending Graph API]` | `[Pending Graph API]` | `[Pending Graph API — highest precedence]` | `[Pending Graph API]` | `[Pending Graph API]` |
| **Token App ID (`/debug_token`)** | `[Pending Graph API]` | Valid on `b4u.chat` | `[Pending Graph API]` | `[Click Verify with Meta after 9429838]` | `[Pending Graph API]` | `[Pending Graph API]` |
| **Root Cause Status** | Operational | Operational | Operational | **Meta routing / subscription or override mismatch masking behind false-green UI** | **Migrated from `shikhabajaj.online` (now `404`), WABA/Token/Override still bound to legacy App** | `[Pending SQL + Verify with Meta]` |
