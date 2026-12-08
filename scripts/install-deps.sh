#!/bin/sh
# Install node_modules on an exec-capable filesystem and symlink it into the repo.
#
# Needed when the checkout lives on a `noexec` mount (e.g. an NTFS/fuseblk data
# drive): Vite 8 bundles Rolldown, a native addon, and the kernel refuses to
# mmap native code from noexec mounts ("failed to map segment from shared object").
# On a normal filesystem just run `npm ci`.
set -eu
repo=$(cd "$(dirname "$0")/.." && pwd)
store=${ULA_DASHBOARD_DEPS:-"${XDG_CACHE_HOME:-$HOME/.cache}/ula-dashboard"}

mkdir -p "$store"
cp "$repo/package.json" "$repo/package-lock.json" "$store/"
(cd "$store" && npm ci --no-audit --no-fund)
# npm may have written a lockfile update; keep the repo copy authoritative-but-synced
cp "$store/package-lock.json" "$repo/package-lock.json"

if [ -L "$repo/node_modules" ] || [ ! -e "$repo/node_modules" ]; then
	ln -sfn "$store/node_modules" "$repo/node_modules"
else
	rm -rf "$repo/node_modules"
	ln -s "$store/node_modules" "$repo/node_modules"
fi
echo "node_modules -> $store/node_modules"
