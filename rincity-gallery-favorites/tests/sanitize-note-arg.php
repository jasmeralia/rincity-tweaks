<?php

define( 'ABSPATH', __DIR__ );
define( 'RINCGF_NOTE_MAX', 2000 );

function wp_unslash( $value ) {
	return stripslashes( $value );
}

function sanitize_textarea_field( $value ) {
	return $value;
}

function mb_substr( $value, $start, $length = null ) {
	return substr( $value, $start, $length );
}

require_once __DIR__ . '/../includes/class-rest-controller.php';

$controller = ( new ReflectionClass( 'RinCity_Gallery_Favorites_Rest_Controller' ) )->newInstanceWithoutConstructor();
$input      = 'a\\b';
$actual     = $controller->sanitize_note_arg( $input );

if ( $actual !== $input ) {
	fprintf( STDERR, "FAIL: expected %s, got %s\n", $input, $actual );
	exit( 1 );
}

printf( "PASS: preserved backslash in %s\n", $actual );
