# B4U.chat — 6-Account WhatsApp Connection Comparison

> **Data Honesty Notice:** Production Supabase and Meta Graph API tokens are not present in local workspace `.env.local`. Below combines **directly observed evidence** (user screenshots, Hostinger logs, Meta WhatsApp Manager screenshots) and marks live DB / Graph API fields requiring read-only inspection as `[Pending SQL / Graph API Check]`.

## Comparison Matrix

| Dimension | Account 1: Nashatra Hotel *(Working)* | Account 2: Gokuldas Public School *(Working)* | Account 3: Account C *(Working)* | Account 4: Maruti Cab (`avadhbajaj02@gmail.com`) *(Affected)* | Account 5: Shikha Bajaj (`9406633778`) *(Affected)* | Account 6: Account F *(Affected)* |
|---|---|---|---|---|---|---|
| **Login Email** | `nakshatraweddings@gmail.com` (partial visible) | `gsskhargone@gmail.com` | `[Pending SQL]` | `avadhbajaj02@gmail.com` | `[Pending SQL]` | `[Pending SQL]` |
| **Display Name / Phone** | Nashatra Hotel / `+91 94797 93778` *(from Meta screenshot)* | Gokuldas Public school / `+91 99931 97533` | `[Pending SQL]` | Maruti Cab / `+91 72823 16090` | Web Designing & Development / `+91 94066 33778` | `[Pending SQL]` |
| **Business Portfolio / Owner** | Owned by `Nakshatra Hotel & Resort` | Owned by `Gokuldas Public school` | `[Pending Meta Check]` | Owned by `b4u.chat` (`1242971548900533`), `0 partners` | Owned by `Web Designing & Development` | `[Pending Meta Check]` |
| **WABA ID** | `[Pending SQL]` | `4280523502212475` | `[Pending SQL]` | `2200919450474685` | `1052003787502020` | `[Pending SQL]` |
| **Phone Number ID** | `[Pending SQL]` | `1357191894147263` | `[Pending SQL]` | `1379464058575093` | `1116585918214621` | `[Pending SQL]` |
| **Account / Phone Status** | Working | `Connected` / working | `[Pending SQL]` | `Connected` / `High` quality (`Register` at `10:13` & `13:54`) | **`Pending`** (2FA PIN not registered on Cloud API) | `[Pending SQL]` |
| **Outgoing Templates** | Working | Working (`100+` live status webhooks `12:02–13:01`) | Working | Working (`122 sent / 122 delivered`, `Last Outbound: 2026-12-10T03:11:24Z`) | Working today (`Last Outbound: 2026-12-10T07:06:35Z`) | Working *(reported)* |
| **Incoming Messages (Meta → UI)** | Working | Working (`m=1` live webhooks observed in `12:02–13:01` logs) | Working *(reported)* | **`account_update` arrived (`12:55:00`), ZERO `messages` webhooks in Hostinger logs; `Last Inbound: 2026-11-17T11:13:02Z` (stale)** | **Stopped after `2026-12-06T09:40:23Z`** (`Last Inbound` observed via `Run Diagnostics`) | **Not receiving** |
| **WABA `subscribed_apps`** | Includes `b4u.chat` (`1543169234022851`) | Verified working on `1543169234022851` | `[Pending Graph API]` | `b4u.chat (1543169234022851)` + `Business Agent (1143680903703881)` *(Meta Business Agent OFF; Conversation routing empty)* | **`Maruti Digital (3481180492050720)`, `SandeshAI (958071032833170)` — `1543169234022851` MISSING** | `[Pending Graph API]` |
| **WABA `override_callback_uri`** | None / `b4u.chat` | None / `b4u.chat` | `[Pending Graph API]` | Previously `https://www.b4u.chat/api/whatsapp/webhook` (non-canonical; cleared by repaired `Repair Subscription`) | None *(App subscription itself missing for `1543169234022851`)* | `[Pending Graph API]` |
| **Phone `webhook_configuration`** | `[Pending Graph API]` | `[Pending Graph API]` | `[Pending Graph API]` | **`None`** (verified via `Run Diagnostics`) | **`None`** (verified via `Run Diagnostics`) | `[Pending Graph API]` |
| **Token App ID (`/debug_token`)** | `[Pending Graph API]` | Valid on `1543169234022851` | `[Pending Graph API]` | **`b4u.chat (1543169234022851)`** | **`Unknown (?)`** (old token not issued by `1543169234022851`) | `[Pending Graph API]` |
| **Root Cause Status** | Operational | Operational | Operational | **False-healthy stale `2026-11-17` inbound + non-canonical `www.b4u.chat` WABA override + Meta drops `messages` despite `account_update` delivery** | **Confirmed: Token not from `1543169234022851`; WABA subscribed only to `Maruti Digital` / `SandeshAI` + Phone `Pending`** | `[Pending SQL + Run Diagnostics]` |
