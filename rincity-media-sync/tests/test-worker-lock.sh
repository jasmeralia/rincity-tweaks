#!/usr/bin/env bash
# The drain worker is spawned from PHP and inherits its open files. If it cannot open its own
# lock file, it must stop: flock on descriptor 9 would then lock one of PHP's files instead.
set -u

here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
worker=$here/../bin/rincity-media-sync-worker.sh
tmp=$(mktemp -d)
trap 'command rm -rf -- "$tmp"' EXIT
failures=0

check() {
	if [[ "$2" == "$3" ]]; then
		echo "PASS: $1"
	else
		echo "FAIL: $1 (expected $3, got $2)"
		failures=$((failures + 1))
	fi
}

# Run a copy of the worker against a scratch state directory, with logger stubbed.
mkdir -p "$tmp/bin" "$tmp/state"
printf '#!/bin/sh\necho "$@" >> "%s/log"\n' "$tmp" > "$tmp/bin/logger"
chmod 755 "$tmp/bin/logger"
sed "s|^STATE=.*|STATE=$tmp/state|" "$worker" > "$tmp/worker.sh"

run_worker() {
	: > "$tmp/other"
	# Descriptor 9 stands for a file the parent process already has open and keeps open.
	exec 9>>"$tmp/other"
	PATH="$tmp/bin:$PATH" RINMS_ENABLED=0 bash "$tmp/worker.sh" >/dev/null 2>&1
	worker_exit=$?
	if flock -n -x "$tmp/other" true; then other=unlocked; else other=locked; fi
	exec 9>&-
}

run_worker
check 'usable lock file: worker exits cleanly' "$worker_exit" 0
check "usable lock file: parent's file is not locked" "$other" unlocked

# A directory cannot be opened for writing, by any user.
command rm -f -- "$tmp/state/lock"
mkdir "$tmp/state/lock"
run_worker
check 'unopenable lock file: worker fails' "$worker_exit" 1
check "unopenable lock file: parent's file is not locked" "$other" unlocked
check 'unopenable lock file: error is logged' "$(grep -c 'cannot open' "$tmp/log" 2>/dev/null)" 1

if (( failures > 0 )); then
	echo "$failures check(s) failed"
	exit 1
fi
echo 'All checks passed'
