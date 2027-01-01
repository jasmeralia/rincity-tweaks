<?php
/**
 * Plugin Name: RinCity Stale Update Filter
 * Description: Drops pending plugin and theme "updates" that are no newer than the installed version.
 * Version: 1.0.0
 * Author: Morgan Blackthorne
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// A plugin's own updater can put a finished update back into the update list after a background
// auto-update, and Wordfence reports every entry without comparing versions (Odoo #680).
add_filter( 'site_transient_update_plugins', 'rincity_drop_stale_plugin_updates', PHP_INT_MAX );
add_filter( 'site_transient_update_themes', 'rincity_drop_stale_theme_updates', PHP_INT_MAX );

/**
 * Filter the update_plugins transient.
 *
 * @param mixed $transient The transient.
 * @return mixed The transient without the stale offers.
 */
function rincity_drop_stale_plugin_updates( $transient ) {
	return rincity_drop_stale_updates( $transient, 'rincity_installed_plugin_version' );
}

/**
 * Filter the update_themes transient.
 *
 * @param mixed $transient The transient.
 * @return mixed The transient without the stale offers.
 */
function rincity_drop_stale_theme_updates( $transient ) {
	return rincity_drop_stale_updates( $transient, 'rincity_installed_theme_version' );
}

/**
 * Version in an installed plugin's header.
 *
 * @param string $file Plugin basename.
 * @return string Version, or '' when unknown.
 */
function rincity_installed_plugin_version( $file ) {
	if ( ! function_exists( 'get_plugins' ) ) {
		require_once ABSPATH . 'wp-admin/includes/plugin.php';
	}
	$plugins = get_plugins();

	return isset( $plugins[ $file ]['Version'] ) ? (string) $plugins[ $file ]['Version'] : '';
}

/**
 * Version in an installed theme's header.
 *
 * @param string $stylesheet Theme directory name.
 * @return string Version, or '' when unknown.
 */
function rincity_installed_theme_version( $stylesheet ) {
	return (string) wp_get_theme( $stylesheet )->get( 'Version' );
}

/**
 * Move offers that are not newer than what is installed from "response" to "no_update".
 *
 * @param mixed    $transient         Update transient.
 * @param callable $installed_version Returns the installed version for a "response" key.
 * @return mixed The transient without the stale offers.
 */
function rincity_drop_stale_updates( $transient, $installed_version ) {
	if ( ! is_object( $transient ) || empty( $transient->response ) || ! is_array( $transient->response ) ) {
		return $transient;
	}

	foreach ( $transient->response as $key => $update ) {
		// Plugin offers are objects and theme offers are arrays.
		$details   = (object) $update;
		$offered   = isset( $details->new_version ) ? (string) $details->new_version : '';
		$installed = call_user_func( $installed_version, $key );

		if ( '' === $installed || '' === $offered || version_compare( $offered, $installed, '>' ) ) {
			continue;
		}

		unset( $transient->response[ $key ] );
		// WordPress only offers the auto-update toggle for items listed in one of the two lists.
		if ( ! isset( $transient->no_update[ $key ] ) ) {
			$transient->no_update         = isset( $transient->no_update ) ? $transient->no_update : array();
			$transient->no_update[ $key ] = $update;
		}
	}

	return $transient;
}
