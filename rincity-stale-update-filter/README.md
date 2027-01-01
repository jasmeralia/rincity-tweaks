# rincity-stale-update-filter

**Version:** 1.0.0  
**Deploy path:** `wp-content/mu-plugins/rincity-stale-update-filter.php`  
**Type:** Must-use plugin (single PHP file, no directory)

## Description

Drops pending plugin and theme "updates" whose version is not newer than the installed
one, so WordPress and Wordfence do not report them. It covers every plugin and theme,
whichever updater supplied the offer.

## Problem

Some plugins supply their own update information. Right after a background
auto-update, such an updater can write the update it just installed back into the
`update_plugins` transient. It stays there until the next update check. Wordfence
reports every entry without comparing versions, which produces emails such as
`The Plugin "..." needs an upgrade (5.5.0 -> 5.5.0).`

## Solution

Filters on `site_transient_update_plugins` and `site_transient_update_themes` compare
each pending offer with the version in the installed plugin or theme header. An offer
that is not newer is moved from `response` to `no_update`, which keeps the auto-update
toggle in wp-admin.

The filters run when the list is read, so they apply however the update was run
(single, bulk or background) and make no extra update requests. The stored list is not
rewritten; only what readers see changes.

An offer is kept when it is newer, or when either version is unknown. WordPress core is
not filtered. Wordfence's vulnerability checks do not depend on an update offer and are
unaffected.

## Operational checks

- A false finding raised before the filter was deployed clears at the next Wordfence
  scan (Wordfence > Scan > Start New Scan).
- To see what Wordfence would report now:

  ```bash
  ~/bin/wp-lsphp --path=/usr/local/lsws/wordpress eval '$c = new wfUpdateCheck(); $c->checkPluginUpdates(); print_r(wp_list_pluck($c->getPluginUpdates(), "newVersion", "pluginFile"));'
  ```

## Deploy

```bash
make rincity-stale-update-filter
```

## Test

```bash
php rincity-stale-update-filter/tests/test-filter.php
```

## Changelog

- **1.0.0** - Initial release: plugin and theme offers (Odoo #680).
