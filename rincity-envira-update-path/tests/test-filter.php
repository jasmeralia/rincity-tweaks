<?php

define( 'ABSPATH', __DIR__ . '/' );

$GLOBALS['filters'] = array();

function add_filter( $hook, $callback, $priority = 10, $args = 1 ) {
	$GLOBALS['filters'][ $hook ][ $priority ][] = $callback;
}

function apply_test_filters( $hook, $value ) {
	$by_priority = $GLOBALS['filters'][ $hook ];
	ksort( $by_priority );
	foreach ( $by_priority as $callbacks ) {
		foreach ( $callbacks as $callback ) {
			$value = call_user_func( $callback, $value );
		}
	}
	return $value;
}

// For the run alongside rincity-stale-update-filter.
function get_plugins() {
	return array(
		'envira-gallery/envira-gallery.php' => array( 'Version' => '1.20.2' ),
		'envira-tags/envira-tags.php'       => array( 'Version' => '1.10.12' ),
	);
}

require_once __DIR__ . '/../rincity-envira-update-path.php';

$failures = 0;

function check( $label, $ok ) {
	global $failures;
	if ( ! $ok ) {
		++$failures;
	}
	printf( "%s: %s\n", $ok ? 'PASS' : 'FAIL', $label );
}

$hooks = isset( $GLOBALS['filters']['site_transient_update_plugins'] ) ? $GLOBALS['filters']['site_transient_update_plugins'] : array();
check( 'hooks the update_plugins read filter just before the stale-update filter', array( PHP_INT_MAX - 1 ) === array_keys( $hooks ) );
check( 'hooks nothing else', array( 'site_transient_update_plugins' ) === array_keys( $GLOBALS['filters'] ) );

$filter = $hooks[ PHP_INT_MAX - 1 ][0];

check( 'passes a missing transient through', false === $filter( false ) );
$bare = new stdClass();
check( 'passes a transient with no pending updates through', $bare === $filter( $bare ) && ! isset( $bare->response ) );

$other  = (object) array( 'plugin' => 'Some Display Name', 'new_version' => '2.0' );
$custom = (object) array( 'plugin' => 'RinCity Envira Zoom', 'new_version' => '2.0' );
$result = $filter(
	(object) array(
		'response'  => array(
			'envira-gallery/envira-gallery.php'           => (object) array(
				'plugin'      => 'Envira Gallery',
				'new_version' => '1.20.3',
				'package'     => 'https://example.invalid/x.zip',
			),
			'envira-tags/envira-tags.php'                 => (object) array( 'new_version' => '1.10.14' ),
			'envira-videos/envira-videos.php'             => (object) array( 'plugin' => 'envira-videos/envira-videos.php' ),
			'envira-albums/envira-albums.php'             => array( 'plugin' => 'Envira Albums' ),
			'akismet/akismet.php'                         => $other,
			'rincity-envira-zoom/rincity-envira-zoom.php' => $custom,
		),
		'no_update' => array( 'envira-exif/envira-exif.php' => (object) array( 'plugin' => 'Envira EXIF' ) ),
	)
);

$gallery = $result->response['envira-gallery/envira-gallery.php'];
check( 'replaces a display name with the file path', 'envira-gallery/envira-gallery.php' === $gallery->plugin );
check( 'leaves the other fields alone', '1.20.3' === $gallery->new_version && 'https://example.invalid/x.zip' === $gallery->package );
check( 'matches the auto-update list, as WordPress does', in_array( $gallery->plugin, array( 'envira-gallery/envira-gallery.php' ), true ) );
check( 'sets the path when the field is missing', 'envira-tags/envira-tags.php' === $result->response['envira-tags/envira-tags.php']->plugin );
check( 'keeps a record that already has the path', 'envira-videos/envira-videos.php' === $result->response['envira-videos/envira-videos.php']->plugin );
check( 'leaves a record that is not an object alone', array( 'plugin' => 'Envira Albums' ) === $result->response['envira-albums/envira-albums.php'] );
check( 'leaves other plugins alone', 'Some Display Name' === $other->plugin );
check( 'leaves plugins that only contain "envira" alone', 'RinCity Envira Zoom' === $custom->plugin );
check( 'leaves no_update alone', 'Envira EXIF' === $result->no_update['envira-exif/envira-exif.php']->plugin );

require_once __DIR__ . '/../../rincity-stale-update-filter/rincity-stale-update-filter.php';

$together = apply_test_filters(
	'site_transient_update_plugins',
	(object) array(
		'response' => array(
			'envira-gallery/envira-gallery.php' => (object) array( 'plugin' => 'Envira Gallery', 'new_version' => '1.20.2' ),
			'envira-tags/envira-tags.php'       => (object) array( 'plugin' => 'Envira Tags', 'new_version' => '1.10.13' ),
		),
	)
);

check( 'with the stale filter: a finished update is still dropped', ! isset( $together->response['envira-gallery/envira-gallery.php'] ) );
check( 'with the stale filter: the dropped record carries the path', 'envira-gallery/envira-gallery.php' === $together->no_update['envira-gallery/envira-gallery.php']->plugin );
check( 'with the stale filter: a real update is kept and carries the path', 'envira-tags/envira-tags.php' === $together->response['envira-tags/envira-tags.php']->plugin );

exit( $failures ? 1 : 0 );
