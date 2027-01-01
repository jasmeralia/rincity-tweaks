<?php
/**
 * Plugin Name: RinCity Envira Update Path
 * Description: Sets the "plugin" field of Envira update offers to the plugin file, so background auto-updates apply.
 * Version: 1.0.0
 * Author: Morgan Blackthorne
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Envira puts the display name in "plugin", while WordPress matches that field against the
// auto-update list of plugin files and updates the file it names (Odoo #799).
// The priority runs this just before rincity-stale-update-filter moves records to no_update.
add_filter( 'site_transient_update_plugins', 'rincity_set_envira_update_paths', PHP_INT_MAX - 1 );

/**
 * Point each pending Envira update record at its plugin file.
 *
 * @param mixed $transient The update_plugins transient.
 * @return mixed The transient.
 */
function rincity_set_envira_update_paths( $transient ) {
	if ( ! is_object( $transient ) || empty( $transient->response ) || ! is_array( $transient->response ) ) {
		return $transient;
	}

	foreach ( $transient->response as $file => $update ) {
		if ( is_object( $update ) && 0 === strpos( $file, 'envira-' ) ) {
			$update->plugin = $file;
		}
	}

	return $transient;
}
