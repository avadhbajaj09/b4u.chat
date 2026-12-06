<?php
/**
 * WordPress template library and submission form.
 *
 * @package B4UConnect
 */

namespace B4U\WooCommerce;

defined( 'ABSPATH' ) || exit;

/**
 * Build the URL of a B4U administration tab.
 *
 * @param string $tab Tab identifier.
 * @param array  $args Additional query parameters.
 * @return string
 */
function tab_url( string $tab, array $args = array() ): string {
	return add_query_arg(
		array(
			'page' => 'b4u-chat',
			'tab'  => $tab,
		) + $args,
		admin_url( 'admin.php' )
	);
}

/**
 * Render creation and review status for the current workspace.
 *
 * @param array $health Cached connection information.
 */
function render_templates( array $health ): void {
	$actions = $health['actions'] ?? array();
	if ( ! is_connected() ) {
		?>
		<section class="b4u-card">
			<h2><?php esc_html_e( 'Connect a workspace to manage templates', 'b4u-chat-woocommerce' ); ?></h2>
			<a class="button button-primary" href="<?php echo esc_url( tab_url( 'overview' ) ); ?>"><?php esc_html_e( 'Open connection settings', 'b4u-chat-woocommerce' ); ?></a>
		</section>
		<?php
		return;
	}

	$statuses = array(
		'APPROVED'         => __( 'Approved', 'b4u-chat-woocommerce' ),
		'PENDING'          => __( 'Pending', 'b4u-chat-woocommerce' ),
		'REJECTED'         => __( 'Rejected', 'b4u-chat-woocommerce' ),
		'DRAFT'            => __( 'Draft', 'b4u-chat-woocommerce' ),
		'PAUSED'           => __( 'Paused', 'b4u-chat-woocommerce' ),
		'DISABLED'         => __( 'Disabled', 'b4u-chat-woocommerce' ),
		'IN_APPEAL'        => __( 'In appeal', 'b4u-chat-woocommerce' ),
		'PENDING_DELETION' => __( 'Pending deletion', 'b4u-chat-woocommerce' ),
	);
	// phpcs:disable WordPress.Security.NonceVerification.Recommended -- Read-only catalog filters.
	$search = substr( sanitize_text_field( wp_unslash( $_GET['template_search'] ?? '' ) ), 0, 80 );
	$search = preg_replace( '/[^a-zA-Z0-9_]/', '', $search );
	$status = strtoupper( sanitize_key( wp_unslash( $_GET['template_status'] ?? '' ) ) );
	$page   = max( 1, min( 1000, absint( wp_unslash( $_GET['template_page'] ?? '1' ) ) ) );
	// phpcs:enable WordPress.Security.NonceVerification.Recommended
	$filters = array(
		'mode'      => 'template_catalog',
		'search'    => $search,
		'page'      => $page,
		'page_size' => 36,
	);
	if ( isset( $statuses[ $status ] ) ) {
		$filters['status'] = $status;
	}
	$catalog    = store_request( $filters );
	$can_create = (bool) ( $catalog['can_create'] ?? $actions['template_creation_allowed'] ?? false );

	?>
	<section class="b4u-card b4u-toolbar">
		<div>
			<h2><?php esc_html_e( 'WhatsApp templates', 'b4u-chat-woocommerce' ); ?></h2>
			<p><?php esc_html_e( 'Create a message, submit it to Meta, then use the approved template in Automations.', 'b4u-chat-woocommerce' ); ?></p>
		</div>
		<?php options_form( 'template_refresh' ); ?>
		<button class="button" type="submit"><?php esc_html_e( 'Refresh status', 'b4u-chat-woocommerce' ); ?></button>
		</form>
	</section>
	<?php
	if ( 200 !== ( $catalog['http'] ?? 0 ) ) {
		?>
		<section class="b4u-card">
			<p><?php esc_html_e( 'The template library is unavailable. Refresh status to reconnect or check the B4U Cloud dashboard.', 'b4u-chat-woocommerce' ); ?></p>
			<a href="<?php echo esc_url( CLOUD . '/connect/woocommerce#templates' ); ?>"><?php esc_html_e( 'Open cloud templates', 'b4u-chat-woocommerce' ); ?></a>
		</section>
		<?php
		return;
	}
	?>
	<section class="b4u-card">
		<div class="b4u-toolbar">
			<h2><?php esc_html_e( 'Template library', 'b4u-chat-woocommerce' ); ?></h2>
			<?php if ( $can_create ) : ?>
				<a class="button button-primary" href="#b4u-template-editor"><?php esc_html_e( 'Create a template', 'b4u-chat-woocommerce' ); ?></a>
			<?php endif; ?>
		</div>
		<p>
		<?php
		/* translators: %s: Number of templates matching the current filters. */
		printf( esc_html( _n( '%s template', '%s templates', (int) $catalog['count'], 'b4u-chat-woocommerce' ) ), esc_html( number_format_i18n( (int) $catalog['count'] ) ) );
		?>
		</p>
		<form class="b4u-filter" method="get" action="<?php echo esc_url( admin_url( 'admin.php' ) ); ?>">
			<input type="hidden" name="page" value="b4u-chat">
			<input type="hidden" name="tab" value="templates">
			<label><?php esc_html_e( 'Template name', 'b4u-chat-woocommerce' ); ?>
				<input type="search" name="template_search" value="<?php echo esc_attr( $search ); ?>"></label>
			<div class="b4u-filter-field">
				<label for="b4u-catalog-status"><?php esc_html_e( 'Status', 'b4u-chat-woocommerce' ); ?></label>
				<select id="b4u-catalog-status" name="template_status">
					<option value=""><?php esc_html_e( 'All statuses', 'b4u-chat-woocommerce' ); ?></option>
					<?php foreach ( $statuses as $key => $label ) : ?>
						<option value="<?php echo esc_attr( $key ); ?>" <?php selected( $status, $key ); ?>><?php echo esc_html( $label ); ?></option>
					<?php endforeach; ?>
				</select>
			</div>
			<button type="submit" class="button"><?php esc_html_e( 'Filter', 'b4u-chat-woocommerce' ); ?></button>
		</form>
		<div class="b4u-library">
			<?php foreach ( $catalog['templates'] ?? array() as $row ) : ?>
				<article class="b4u-template">
					<div class="b4u-toolbar">
						<h3><?php echo esc_html( $row['name'] ); ?></h3>
						<span class="b4u-tag" data-status="<?php echo esc_attr( strtolower( $row['status'] ) ); ?>"><?php echo esc_html( $statuses[ $row['status'] ] ?? $row['status'] ); ?></span>
					</div>
					<p class="b4u-muted"><?php echo esc_html( $row['category'] . ' · ' . $row['language'] ); ?></p>
					<?php if ( ! empty( $row['body_text'] ) ) : ?>
						<details><summary><?php esc_html_e( 'Message preview', 'b4u-chat-woocommerce' ); ?></summary>
							<p class="b4u-message"><?php echo esc_html( $row['body_text'] ); ?></p>
						</details>
					<?php endif; ?>
					<?php if ( 'APPROVED' === $row['status'] ) : ?>
						<a href="<?php echo esc_url( tab_url( 'automation' ) ); ?>"><?php esc_html_e( 'Use in an automation', 'b4u-chat-woocommerce' ); ?></a>
					<?php endif; ?>
				</article>
			<?php endforeach; ?>
		</div>
		<?php if ( empty( $catalog['templates'] ) ) : ?>
			<p><?php esc_html_e( 'No templates match these filters.', 'b4u-chat-woocommerce' ); ?></p>
		<?php endif; ?>
		<?php
		$filters   = array(
			'template_search' => $search,
			'template_status' => $status,
		);
		$page_size = max( 1, (int) ( $catalog['page_size'] ?? 12 ) );
		if ( $page > 1 ) :
			?>
			<a class="button" href="<?php echo esc_url( tab_url( 'templates', $filters + array( 'template_page' => $page - 1 ) ) ); ?>"><?php esc_html_e( 'Previous page', 'b4u-chat-woocommerce' ); ?></a>
		<?php endif; ?>
		<?php if ( $page < 1000 && $page * $page_size < (int) ( $catalog['count'] ?? 0 ) ) : ?>
			<a class="button" href="<?php echo esc_url( tab_url( 'templates', $filters + array( 'template_page' => $page + 1 ) ) ); ?>"><?php esc_html_e( 'Next page', 'b4u-chat-woocommerce' ); ?></a>
		<?php endif; ?>
	</section>
	<?php
	if ( $can_create ) {
		render_template_editor( $actions['presets'] ?? array() );
	} else {
		$grant_url = CLOUD . '/connect/woocommerce#store-' . rawurlencode( connection()['id'] );
		?>
		<section class="b4u-card">
			<h2><?php esc_html_e( 'Enable template creation and previews', 'b4u-chat-woocommerce' ); ?></h2>
			<p><?php esc_html_e( 'A workspace administrator can grant this site permission to preview and submit templates. Return here and use Refresh status.', 'b4u-chat-woocommerce' ); ?></p>
			<a class="button button-primary" href="<?php echo esc_url( $grant_url ); ?>"><?php esc_html_e( 'Open B4U Cloud permissions', 'b4u-chat-woocommerce' ); ?></a>
		</section>
		<?php
	}
}

/**
 * Render the text template editor with a sample message preview.
 *
 * @param array $presets Cloud starter template definitions.
 */
function render_template_editor( array $presets ): void {
	$flash_key = 'b4u_template_' . get_current_user_id();
	$flash     = get_transient( $flash_key );
	delete_transient( $flash_key );
	$draft = $flash['draft'] ?? array();
	?>
	<div id="b4u-template-editor" class="b4u-editor-layout">
		<section class="b4u-card">
			<h2><?php esc_html_e( 'Create a template', 'b4u-chat-woocommerce' ); ?></h2>
			<?php if ( ! empty( $flash['detail'] ) ) : ?>
				<p role="alert" class="b4u-warning"><?php echo esc_html( $flash['detail'] ); ?></p>
			<?php endif; ?>
			<?php options_form( 'template_create' ); ?>
			<div class="b4u-fields b4u-editor" data-template-editor>
				<label><?php esc_html_e( 'Template name', 'b4u-chat-woocommerce' ); ?>
					<input required name="template_name" maxlength="80" pattern="[a-z0-9_]+" placeholder="order_update_custom" value="<?php echo esc_attr( $draft['name'] ?? '' ); ?>"></label>
				<div class="b4u-form-row">
					<label><?php esc_html_e( 'Category', 'b4u-chat-woocommerce' ); ?>
						<select name="template_category">
							<option value="Utility" <?php selected( $draft['category'] ?? '', 'Utility' ); ?>><?php esc_html_e( 'Utility', 'b4u-chat-woocommerce' ); ?></option>
							<option value="Marketing" <?php selected( $draft['category'] ?? '', 'Marketing' ); ?>><?php esc_html_e( 'Marketing', 'b4u-chat-woocommerce' ); ?></option>
						</select></label>
					<label><?php esc_html_e( 'Language', 'b4u-chat-woocommerce' ); ?>
						<select name="template_language">
						<?php foreach ( template_languages() as $code => $label ) : ?>
							<option value="<?php echo esc_attr( $code ); ?>" <?php selected( $draft['language'] ?? 'en_US', $code ); ?>><?php echo esc_html( $label ); ?></option>
						<?php endforeach; ?>
						</select></label>
				</div>
				<label><?php esc_html_e( 'Message', 'b4u-chat-woocommerce' ); ?>
					<textarea required name="template_body" maxlength="1024" rows="4" placeholder="<?php esc_attr_e( 'Thanks! We received order {{1}} and will send an update when it ships.', 'b4u-chat-woocommerce' ); ?>"><?php echo esc_textarea( $draft['body_text'] ?? '' ); ?></textarea></label>
				<label><?php esc_html_e( 'Sample values', 'b4u-chat-woocommerce' ); ?>
					<textarea name="template_samples" rows="3" aria-describedby="b4u-sample-help"><?php echo esc_textarea( $draft['samples_text'] ?? '' ); ?></textarea></label>
				<p id="b4u-sample-help" class="description"><?php esc_html_e( 'Use {{1}}, {{2}} and so on in the message. Enter one fictional sample per line, in the same order.', 'b4u-chat-woocommerce' ); ?></p>
				<div class="b4u-preview">
					<strong><?php esc_html_e( 'Message preview', 'b4u-chat-woocommerce' ); ?></strong>
					<p class="b4u-message" data-template-preview><?php esc_html_e( 'Your message will appear here.', 'b4u-chat-woocommerce' ); ?></p>
				</div>
				<label><input type="checkbox" name="confirm_submission" value="1" required> <?php esc_html_e( 'Submit this template to Meta for review', 'b4u-chat-woocommerce' ); ?></label>
			</div>
			<?php submit_button( __( 'Submit for approval', 'b4u-chat-woocommerce' ) ); ?>
			</form>
		</section>
		<section class="b4u-card">
			<h2><?php esc_html_e( 'Start with an example', 'b4u-chat-woocommerce' ); ?></h2>
			<p><?php esc_html_e( 'Choose one starter template to submit for a specific automation.', 'b4u-chat-woocommerce' ); ?></p>
			<?php options_form( 'template_starter' ); ?>
			<div class="b4u-fields">
				<label><?php esc_html_e( 'Starter template', 'b4u-chat-woocommerce' ); ?>
					<select name="template_event" required>
						<?php foreach ( $presets as $key => $preset ) : ?>
							<option value="<?php echo esc_attr( $key ); ?>"><?php echo esc_html( $preset['name'] ); ?></option>
						<?php endforeach; ?>
					</select></label>
				<label><input type="checkbox" name="confirm_submission" value="1" required> <?php esc_html_e( 'Submit this template to Meta for review', 'b4u-chat-woocommerce' ); ?></label>
			</div>
			<?php submit_button( __( 'Submit starter template', 'b4u-chat-woocommerce' ), 'secondary' ); ?>
			</form>
		</section>
	</div>
	<?php
}

/**
 * Return the commonly used WhatsApp template languages in the WordPress editor.
 *
 * @return array
 */
function template_languages(): array {
	return array(
		'en_US' => __( 'English (US)', 'b4u-chat-woocommerce' ),
		'en_GB' => __( 'English (UK)', 'b4u-chat-woocommerce' ),
		'hi'    => __( 'Hindi', 'b4u-chat-woocommerce' ),
		'gu'    => __( 'Gujarati', 'b4u-chat-woocommerce' ),
		'mr'    => __( 'Marathi', 'b4u-chat-woocommerce' ),
		'fr'    => __( 'French', 'b4u-chat-woocommerce' ),
		'de'    => __( 'German', 'b4u-chat-woocommerce' ),
		'es'    => __( 'Spanish', 'b4u-chat-woocommerce' ),
		'it'    => __( 'Italian', 'b4u-chat-woocommerce' ),
		'ar'    => __( 'Arabic', 'b4u-chat-woocommerce' ),
	);
}

/**
 * Submit a confirmed form or request a refreshed catalog.
 *
 * @param string $section Form operation.
 * @return string
 */
function save_template_action( string $section ): string {
	check_admin_referer( 'b4u_connect_options' );
	if ( 'template_refresh' === $section ) {
		$result = refresh_connection();
		return 'connected' === ( $result['state'] ?? '' ) ? 'templates_refreshed' : 'cloud_unavailable';
	}
	if ( '1' !== sanitize_key( wp_unslash( $_POST['confirm_submission'] ?? '' ) ) ) {
		return 'template_confirmation_required';
	}

	$draft = array();
	if ( 'template_starter' === $section ) {
		$result = store_request(
			array(
				'mode'  => 'template_starter',
				'event' => sanitize_key( wp_unslash( $_POST['template_event'] ?? '' ) ),
			)
		);
	} else {
		$draft   = array(
			'name'         => sanitize_text_field( wp_unslash( $_POST['template_name'] ?? '' ) ),
			'category'     => sanitize_text_field( wp_unslash( $_POST['template_category'] ?? '' ) ),
			'language'     => sanitize_text_field( wp_unslash( $_POST['template_language'] ?? '' ) ),
			'body_text'    => sanitize_textarea_field( wp_unslash( $_POST['template_body'] ?? '' ) ),
			'samples_text' => sanitize_textarea_field( wp_unslash( $_POST['template_samples'] ?? '' ) ),
		);
		$payload = $draft;
		unset( $payload['samples_text'] );
		$payload['samples'] = array_values( array_filter( array_map( 'trim', explode( "\n", $draft['samples_text'] ) ), 'strlen' ) );
		$result             = store_request( array( 'mode' => 'template_create' ) + $payload );
	}

	$http = $result['http'] ?? 0;
	if ( 201 === $http ) {
		refresh_connection();
		return 'template_submitted';
	}
	$detail = is_string( $result['detail'] ?? null ) ? sanitize_text_field( $result['detail'] ) : '';
	if ( $draft || $detail ) {
		set_transient(
			'b4u_template_' . get_current_user_id(),
			array(
				'draft'  => $draft,
				'detail' => $detail,
			),
			MINUTE_IN_SECONDS * 15
		);
	}
	return match ( $http ) {
		400 => 'template_invalid',
		401, 403 => 'template_permission_required',
		409 => 'template_exists',
		429 => 'template_rate_limit',
		default => 'template_submission_failed',
	};
}
