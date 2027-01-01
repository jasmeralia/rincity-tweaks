WP_CONTENT  := /usr/local/lsws/wordpress/wp-content
PLUGINS     := $(WP_CONTENT)/plugins
MU_PLUGINS  := $(WP_CONTENT)/mu-plugins
OWNER       := nobody:nogroup

.PHONY: all rc_tweaks rincity-envira-exif rincity-envira-search-enhancements rincity-envira-update-path rincity-envira-zoom rincity-gallery-favorites rincity-image-size-control rincity-media-sync rincity-nav-tweaks rincity-news-widget rincity-plugin-update-email-recipient rincity-stale-update-filter rincity-wallpaper-candidates rincity-wf-block-logger rincity-wordfence-temp-allowlist rincity-zero-scheduled-seconds test help

all: rc_tweaks rincity-envira-exif rincity-envira-search-enhancements rincity-envira-update-path rincity-envira-zoom rincity-gallery-favorites rincity-image-size-control rincity-media-sync rincity-nav-tweaks rincity-news-widget rincity-plugin-update-email-recipient rincity-stale-update-filter rincity-wallpaper-candidates rincity-wf-block-logger rincity-wordfence-temp-allowlist rincity-zero-scheduled-seconds ## Deploy all plugins

help: ## List available targets
	@grep -E '^[a-zA-Z_-]+:.*##' $(MAKEFILE_LIST) | awk 'BEGIN{FS=":.*##"}; {printf "  %-40s %s\n", $$1, $$2}'

rc_tweaks: ## Deploy rc_tweaks to wp-content/plugins/rc_tweaks/
	sudo rsync -av --chown=$(OWNER) --exclude='README.md' --exclude='tests/' rc_tweaks/ $(PLUGINS)/rc_tweaks/

rincity-envira-exif: ## Deploy rincity-envira-exif to wp-content/plugins/rincity-envira-exif/
	sudo rsync -av --chown=$(OWNER) --exclude='README.md' rincity-envira-exif/ $(PLUGINS)/rincity-envira-exif/

rincity-envira-search-enhancements: ## Deploy rincity-envira-search-enhancements to wp-content/plugins/
	sudo rsync -av --chown=$(OWNER) --exclude='README.md' rincity-envira-search-enhancements/ $(PLUGINS)/rincity-envira-search-enhancements/

rincity-envira-update-path: ## Deploy rincity-envira-update-path to wp-content/mu-plugins/
	sudo install -o nobody -g nogroup -m 644 \
		rincity-envira-update-path/rincity-envira-update-path.php \
		$(MU_PLUGINS)/rincity-envira-update-path.php

rincity-envira-zoom: ## Deploy rincity-envira-zoom to wp-content/plugins/rincity-envira-zoom/
	sudo rsync -av --chown=$(OWNER) rincity-envira-zoom/ $(PLUGINS)/rincity-envira-zoom/

rincity-gallery-favorites: ## Deploy rincity-gallery-favorites to wp-content/plugins/rincity-gallery-favorites/
	sudo rsync -av --exclude=tests/ --chown=$(OWNER) rincity-gallery-favorites/ $(PLUGINS)/rincity-gallery-favorites/

rincity-image-size-control: ## Deploy rincity-image-size-control to wp-content/plugins/rincity-image-size-control/
	sudo rsync -av --chown=$(OWNER) rincity-image-size-control/ $(PLUGINS)/rincity-image-size-control/

rincity-media-sync: ## Deploy rincity-media-sync to wp-content/mu-plugins/
	sudo install -o nobody -g nogroup -m 644 \
		rincity-media-sync/rincity-media-sync.php \
		$(MU_PLUGINS)/rincity-media-sync.php
	sudo rsync -av --chown=$(OWNER) --delete \
		--exclude='README.md' --exclude='tests/' --exclude='rincity-media-sync.php' \
		rincity-media-sync/ $(MU_PLUGINS)/rincity-media-sync/
	sudo chmod 755 $(MU_PLUGINS)/rincity-media-sync/bin/rincity-media-sync-worker.sh
	sudo install -d -o nobody -g nogroup -m 755 \
		/var/tmp/rincity-media-sync \
		/var/tmp/rincity-media-sync/queue \
		/var/tmp/rincity-media-sync/queue/put \
		/var/tmp/rincity-media-sync/queue/del \
		/var/tmp/rincity-media-sync/failed
	# A root-run wp-cli can leave root-owned state that the web user cannot write.
	sudo chown -R nobody:nogroup /var/tmp/rincity-media-sync

rincity-nav-tweaks: ## Deploy rincity-nav-tweaks to wp-content/plugins/rincity-nav-tweaks/
	sudo rsync -av --chown=$(OWNER) --exclude='README.md' rincity-nav-tweaks/ $(PLUGINS)/rincity-nav-tweaks/

rincity-news-widget: ## Deploy rincity-news-widget to wp-content/plugins/rincity-news-widget/
	sudo rsync -av --chown=$(OWNER) --exclude='README.md' rincity-news-widget/ $(PLUGINS)/rincity-news-widget/

rincity-plugin-update-email-recipient: ## Deploy rincity-plugin-update-email-recipient to wp-content/mu-plugins/
	sudo install -o nobody -g nogroup -m 644 \
		rincity-plugin-update-email-recipient/rincity-plugin-update-email-recipient.php \
		$(MU_PLUGINS)/rincity-plugin-update-email-recipient.php

rincity-stale-update-filter: ## Deploy rincity-stale-update-filter to wp-content/mu-plugins/
	sudo install -o nobody -g nogroup -m 644 \
		rincity-stale-update-filter/rincity-stale-update-filter.php \
		$(MU_PLUGINS)/rincity-stale-update-filter.php

rincity-wallpaper-candidates: ## Deploy rincity-wallpaper-candidates to wp-content/plugins/rincity-wallpaper-candidates/
	sudo rsync -av --chown=$(OWNER) rincity-wallpaper-candidates/ $(PLUGINS)/rincity-wallpaper-candidates/

rincity-wf-block-logger: ## Deploy rincity-wf-block-logger to wp-content/mu-plugins/
	sudo install -o nobody -g nogroup -m 644 \
		rincity-wf-block-logger/rincity-wf-block-logger.php \
		$(MU_PLUGINS)/rincity-wf-block-logger.php

rincity-wordfence-temp-allowlist: ## Deploy rincity-wordfence-temp-allowlist to wp-content/mu-plugins/
	sudo install -o nobody -g nogroup -m 644 \
		rincity-wordfence-temp-allowlist/rincity-wordfence-temp-allowlist.php \
		$(MU_PLUGINS)/rincity-wordfence-temp-allowlist.php

rincity-zero-scheduled-seconds: ## Deploy rincity-zero-scheduled-seconds to wp-content/mu-plugins/
	sudo install -o nobody -g nogroup -m 644 \
		rincity-zero-scheduled-seconds/rincity-zero-scheduled-seconds.php \
		$(MU_PLUGINS)/rincity-zero-scheduled-seconds.php

test: ## Run dependency-free plugin tests
	# Use lsphp83, not the bare 'php' package: it lacks GD, which the cover-resolver
	# test needs to build real fixture images, and it is not what actually serves the site.
	/usr/local/lsws/lsphp83/bin/php rincity-media-sync/tests/test-paths.php
	bash rincity-media-sync/tests/test-worker-lock.sh
	/usr/local/lsws/lsphp83/bin/php rc_tweaks/tests/test-cover-resolver.php
	/usr/local/lsws/lsphp83/bin/php rincity-stale-update-filter/tests/test-filter.php
	/usr/local/lsws/lsphp83/bin/php rincity-envira-update-path/tests/test-filter.php
