# B4u.chat Meta Social and Ads

## Release

1. Apply `202612300001_meta_omnichannel_ads.sql` and `202612300002_meta_production_controls.sql` to the Supabase project used by the production app. These migrations add Meta tables, isolate credentials from browser roles, and record automation and lead jobs before acknowledging delivery.
2. Deploy the release through the existing B4u.chat hosting project, using its current production environment. The integration uses the existing Supabase service role configuration and `ENCRYPTION_KEY`. If the Meta app is different from the primary WhatsApp app, set `META_SOCIAL_APP_ID` and `META_SOCIAL_APP_SECRET` together. Otherwise the app uses `META_APP_ID` or `NEXT_PUBLIC_META_APP_ID`, plus the first `META_APP_SECRET`.
3. Set `META_WEBHOOK_VERIFY_TOKEN` and use the same value in Meta. If it is unset, the app uses `WHATSAPP_VERIFY_TOKEN`. Configure the Page and Instagram objects to use `https://b4u.chat/api/meta/webhook`. In Page subscribe to `messages`, `feed`, and `leadgen`. In Instagram subscribe to `messages` and `comments`.
4. Confirm `https://b4u.chat/api/meta/oauth/callback` is allowed in the Meta app’s Facebook Login settings. A workspace administrator signs in from Social, explicitly selects a Page and optional ad account, and then selects **Subscribe Page webhooks**. The professional Instagram account must be linked to the selected Facebook Page. For leads, confirm the app has Leads Access for the selected Page.
5. The existing `/api/automations/cron` schedule recovers queued Meta jobs. If a message send reaches Meta but the response is ambiguous, the event stays visible in the activity or lead log for operator review. Retries do not automatically send a second message.

## Reviewer walkthrough

- **Social → Inbox** shows Messenger and Instagram conversations belonging to the connected Page. Send a reply in a conversation started by a test recipient.
- **Social → Automation** configures keyword or exact-match rules for Messenger DMs, Facebook Page comments, and Instagram DMs, comments, and Story replies. New rules start disabled. Enable a test rule and check the reply and event log.
- **Social → Facebook Page** lists the Page’s posts, top-level comments, and Page insights. Meta controls whether a particular comment may be hidden, unhidden, or deleted.
- **Social → Instagram publishing** prepares a photo, Reel, or Story from a public HTTPS media URL. Publish after Meta has finished processing the media. Stories require an eligible business account.
- **Meta Ads → Ads management** shows spend, CPL, CTR, and purchase ROAS when Meta reports it. Create a paused ad from an existing ad set and creative in the connected account. Status changes are available for campaigns, ad sets, and ads. The budget controls edit existing daily or lifetime budgets on campaigns or ad sets.
- **Meta Ads → Lead routing** connects an active Instant Form to the CRM and an optional WhatsApp follow-up. The follow-up requires the connected sender, an approved template without dynamic fields or media, the form’s affirmative WhatsApp opt-in checkbox, and an international phone number with a leading plus sign. Leads remain visible when no follow-up is sent. Test with an authorized test asset and test recipient.
- Request Meta Advanced Access before onboarding external clients. Use a dedicated reviewer workspace and test assets for the App Review recordings.
