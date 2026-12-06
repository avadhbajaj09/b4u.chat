# B4U Connect for WordPress and WooCommerce

This is an in-place upgrade of the original 0.1.0 plugin. Keep the directory name `b4u-chat-woocommerce` and main file when installing over an earlier version. The WordPress plugin can run without WooCommerce or a B4U connection when only the WhatsApp button is needed.

## Deploying the cloud backend

Apply the original WooCommerce migration if those tables have not been installed. Then apply the B4U Connect upgrade migration before deploying the Next.js backend. The cloud endpoint remains /api/woocommerce and the workspace connection page remains /connect/woocommerce. An earlier 0.1.0 install can continue to use the same pairing and existing approved templates.

## Development

Use PHP 8.1 or newer, Composer and WordPress 6.5 or newer. Run `composer install` and use the locked dependency versions. Build an upgrade ZIP with `./build-release.sh /tmp/b4u-release b4u-chat-woocommerce`. This package retains the legacy WordPress plugin entry. Build a WordPress.org candidate for fresh installations with `./build-release.sh /tmp/b4u-release b4u-connect`. Its directory title and slug omit restricted trademarks. Install one package per site. The ZIPs contain the plugin files and Composer production dependencies only; the build uses Composer, Python 3, rsync and zip. Keep the libphonenumber and Composer dependency notices. Tests and PHP coding tools are for development.

The current WooCommerce minimum is 8.9 for the checkout opt-in API. The plugin reads and writes WooCommerce order metadata through WooCommerce CRUD.

## Delivery and attribution

The WordPress queue stores durable site events and rechecks order or cart eligibility immediately before forwarding a delayed event. WordPress cron or a host-managed WP-CLI runner must be operating. B4U Cloud checks opt-outs, template compatibility and stable event IDs before delivery. Requests with an uncertain Meta result are shown for manual review and are not automatically sent twice. Delivery statuses come from the Meta webhook.

Checkout recovery needs a separate opt-in. The signed link can restore standard products and variations into an empty cart. Recovery reporting counts paid online orders after a signed recovery click and only when a matching live reminder was accepted by WhatsApp. Results use the order total and currency and report gross attributed revenue. No revenue is counted for preview messages, unpaid orders, or the old unsigned recovery links.

## Integrations and limits

Form integrations require a field mapping and an explicit opt-in checkbox. Check each version and field mapping in staging before allowing sends. Paid form, booking and subscription add-ons may require the relevant license and installation. Plugins listed as detected with no active adapter do not transmit any data.

WordPress never holds WhatsApp or payment-provider tokens and offers no local billing or wallet. B4U Cloud owns WhatsApp delivery and billing. Its WordPress MCP tools provide reporting and eligible automation switches. A site administrator can separately enable remote catalog and order summaries, draft product creation, and inventory adjustments. Existing B4U Cloud campaigns, Google Sheets integration and Stripe billing remain managed from B4U Cloud. Appointment management and connections for Razorpay or Google Calendar are not included in this build.

See [readme.txt](readme.txt) for installation, privacy and retention details.

## Day-to-day management in WordPress

Open **B4U Connect → Templates** to browse the workspace template catalog. The catalog shows template name, category, language and approval status. A B4U workspace administrator can select **Allow WordPress management** on the connected store in B4U Cloud once. This gives the WordPress site permission to preview template bodies, submit existing starter designs or new text templates to Meta, and control live sending for that store. The administrator can revoke either permission in B4U Cloud.

Choose an approved template under **Automations** and send a preview from the same tab. Turn live sending on or off in **Overview**. **Activity** shows WordPress queue states and the cloud WhatsApp delivery outcomes. B4U Cloud receives Meta approval and delivery callbacks.

The feature uses the existing WooCommerce schema and cloud connection. Update the cloud backend before installing the new plugin version.
