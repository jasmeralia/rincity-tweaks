# rincity-envira-update-path

**Version:** 1.0.0  
**Deploy path:** `wp-content/mu-plugins/rincity-envira-update-path.php`  
**Type:** Must-use plugin (single PHP file, no directory)

## Description

Sets the `plugin` field of each pending Envira update to the plugin file (for example
`envira-tags/envira-tags.php`), so WordPress background auto-updates apply to Envira
Gallery and its add-ons.

## Problem

Envira's updater sets `plugin` to the display name, such as `Envira Tags`. WordPress
looks for that field in the `auto_update_plugins` list, which holds plugin files, and
updates the file it names. Envira plugins with auto-update switched on are therefore
never updated in the background. Manual updates work.

Envira Gallery 1.20.2 fixed two other causes (update checks now run from WP-Cron), but
not this one. Odoo #799.

## Solution

A filter on `site_transient_update_plugins` sets `plugin` to the record's own key, for
pending records whose plugin folder starts with `envira-`. Nothing else changes: it does
not enable auto-updates, make requests or rewrite other fields. Once Envira sends the
plugin file itself, the filter assigns the same value and can be removed.

It runs just before `rincity-stale-update-filter`, which still drops finished updates.

## Operational checks

Each pending Envira line should show the same value twice:

```bash
~/bin/wp-lsphp --path=/usr/local/lsws/wordpress eval 'foreach ( (array) get_site_transient( "update_plugins" )->response as $file => $item ) { echo $file, " => ", $item->plugin ?? "", PHP_EOL; }'
```

Only plugins with auto-update switched on (Plugins screen) are updated in the background.

## Deploy

```bash
make rincity-envira-update-path
```

## Test

```bash
php rincity-envira-update-path/tests/test-filter.php
```

## Changelog

- **1.0.0** - Initial release: file path for Envira update records (Odoo #799).
