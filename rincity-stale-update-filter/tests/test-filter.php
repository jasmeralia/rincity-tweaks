<?php

define( 'ABSPATH', __DIR__ . '/' );

$GLOBALS['filters']           = array();
$GLOBALS['installed']         = array(
	'same/same.php'       => array( 'Version' => '5.5.0' ),
	'older/older.php'     => array( 'Version' => '2.0.0' ),
	'newer/newer.php'     => array( 'Version' => '1.9.0' ),
	'array/array.php'     => array( 'Version' => '3.0' ),
	'noversion/nov.php'   => array( 'Version' => '' ),
	'nooffer/nooffer.php' => array( 'Version' => '1.0' ),
);
$GLOBALS['get_plugins_calls'] = 0;

function add_filter( $hook, $callback, $priority = 10, $args = 1 ) {
	$GLOBALS['filters'][ $hook ] = array( $callback, $priority );
}

function get_plugins() {
	++$GLOBALS['get_plugins_calls'];
	return $GLOBALS['installed'];
}

class Fake_Theme {
	private $version;

	public function __construct( $version ) {
		$this->version = $version;
	}

	public function get( $header ) {
		return null === $this->version ? false : $this->version;
	}
}

function wp_get_theme( $stylesheet ) {
	$themes = array(
		'same-theme'  => '3.9',
		'newer-theme' => '3.9',
	);
	return new Fake_Theme( isset( $themes[ $stylesheet ] ) ? $themes[ $stylesheet ] : null );
}

require_once __DIR__ . '/../rincity-stale-update-filter.php';

$failures = 0;

function check( $label, $ok ) {
	global $failures;
	if ( ! $ok ) {
		++$failures;
	}
	printf( "%s: %s\n", $ok ? 'PASS' : 'FAIL', $label );
}

check( 'hooks the update_plugins read filter last', isset( $GLOBALS['filters']['site_transient_update_plugins'] ) && PHP_INT_MAX === $GLOBALS['filters']['site_transient_update_plugins'][1] );

$filter = $GLOBALS['filters']['site_transient_update_plugins'][0];

check( 'passes a missing transient through', false === $filter( false ) );

$empty           = new stdClass();
$empty->response = array();
$filter( $empty );
check( 'does not read plugin headers when nothing is pending', 0 === $GLOBALS['get_plugins_calls'] );

$newer     = (object) array( 'new_version' => '1.10.0' );
$transient = (object) array(
	'response'  => array(
		'same/same.php'       => (object) array( 'new_version' => '5.5.0' ),
		'older/older.php'     => (object) array( 'new_version' => '1.9.9' ),
		'newer/newer.php'     => $newer,
		'array/array.php'     => array( 'new_version' => '3.0' ),
		'noversion/nov.php'   => (object) array( 'new_version' => '1.0' ),
		'nooffer/nooffer.php' => (object) array( 'package' => 'x' ),
		'unknown/unknown.php' => (object) array( 'new_version' => '1.0' ),
	),
	'no_update' => array( 'older/older.php' => 'already there' ),
);

$result = $filter( $transient );

check( 'drops an offer equal to the installed version', ! isset( $result->response['same/same.php'] ) );
check( 'drops an offer older than the installed version', ! isset( $result->response['older/older.php'] ) );
check( 'drops an array-shaped stale offer', ! isset( $result->response['array/array.php'] ) );
check( 'keeps a newer offer unchanged (1.9.0 -> 1.10.0)', isset( $result->response['newer/newer.php'] ) && $newer === $result->response['newer/newer.php'] );
check( 'keeps an offer when the installed version is blank', isset( $result->response['noversion/nov.php'] ) );
check( 'keeps an offer with no new_version', isset( $result->response['nooffer/nooffer.php'] ) );
check( 'keeps an offer for a plugin it cannot find', isset( $result->response['unknown/unknown.php'] ) );
check( 'lists a dropped plugin under no_update so the auto-update toggle stays', isset( $result->no_update['same/same.php'] ) );
check( 'does not overwrite an existing no_update entry', 'already there' === $result->no_update['older/older.php'] );

$bare = $filter( (object) array( 'response' => array( 'same/same.php' => (object) array( 'new_version' => '5.5.0' ) ) ) );
check( 'works when no_update is absent', array() === $bare->response && isset( $bare->no_update['same/same.php'] ) );

check( 'hooks the update_themes read filter last', isset( $GLOBALS['filters']['site_transient_update_themes'] ) && PHP_INT_MAX === $GLOBALS['filters']['site_transient_update_themes'][1] );

if ( isset( $GLOBALS['filters']['site_transient_update_themes'] ) ) {
	$theme_filter = $GLOBALS['filters']['site_transient_update_themes'][0];
	$newer_theme  = array( 'new_version' => '3.10' );
	$themes       = $theme_filter(
		(object) array(
			'response' => array(
				'same-theme'    => array( 'new_version' => '3.9' ),
				'newer-theme'   => $newer_theme,
				'unknown-theme' => array( 'new_version' => '1.0' ),
			),
		)
	);
	check( 'drops a theme offer equal to the installed version', ! isset( $themes->response['same-theme'] ) );
	check( 'keeps the dropped theme under no_update in its original shape', array( 'new_version' => '3.9' ) === $themes->no_update['same-theme'] );
	check( 'keeps a newer theme offer (3.9 -> 3.10)', isset( $themes->response['newer-theme'] ) && $newer_theme === $themes->response['newer-theme'] );
	check( 'keeps an offer for a theme it cannot find', isset( $themes->response['unknown-theme'] ) );
}

exit( $failures ? 1 : 0 );
