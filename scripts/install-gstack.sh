#!/usr/bin/env bash
# Installs gstack (https://github.com/garrytan/gstack) for Claude Code agents.
#
# gstack lives in your home directory, not in this repository: the upstream
# installer clones it to ~/.claude/skills/gstack, links the Core-10 skills into
# ~/.claude/skills and registers two hooks in ~/.claude/settings.json. This
# script is only a reproducible shortcut for that install on a Linux sandbox
# whose network blocks cdn.playwright.dev, which is where gstack normally
# downloads its Chromium for the browser skills (/qa, /browse, /scrape, ...).
#
# Idempotent: re-running it updates an existing clone instead of replacing it.
#
#   bash scripts/install-gstack.sh            # install or update
#   bash scripts/install-gstack.sh --uninstall
set -euo pipefail

GSTACK_ROOT="$HOME/.claude/skills/gstack"
REPO_URL="https://github.com/garrytan/gstack.git"
# Chromium build shipped on npm; used when Playwright's CDN is unreachable.
CHROMIUM_NPM_PKG="@sparticuz/chromium@141"
CHROMIUM_BIN="$HOME/bin/chromium"
NSS_LIB_DIR="$HOME/.local/lib/nss"

log() { printf '\n== %s\n' "$*"; }

uninstall() {
  log "Removing gstack"
  if [ -x "$GSTACK_ROOT/bin/gstack-uninstall" ]; then
    "$GSTACK_ROOT/bin/gstack-uninstall" --force || true
  fi
  rm -rf "$GSTACK_ROOT"
  echo "Removed $GSTACK_ROOT. Skills and hooks: see gstack's docs/uninstall.md for anything left behind."
  exit 0
}

[ "${1:-}" = "--uninstall" ] && uninstall

# ---------------------------------------------------------------------------
# 1. Requirements: git + bun (setup refuses Bun below 1.3.3).
# ---------------------------------------------------------------------------
log "Checking requirements"
command -v git >/dev/null || { echo "git is required" >&2; exit 1; }
if ! command -v bun >/dev/null; then
  echo "Installing Bun from npm (the sandbox allows registry.npmjs.org only)"
  npm install -g bun
fi
bun --version

# ---------------------------------------------------------------------------
# 2. A Chromium that works offline. Setup tries `bun x playwright install
#    chromium` from cdn.playwright.dev and reports "browser: none available"
#    when that host is blocked. Fall back to the Chromium that @sparticuz/chromium
#    ships on npm, plus its own NSS/NSPR libraries, which Chromium needs and
#    which this image does not have system-wide.
# ---------------------------------------------------------------------------
log "Preparing an offline-capable Chromium"
if [ ! -x "$CHROMIUM_BIN" ]; then
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  ( cd "$tmp" && npm install --no-audit --no-fund "$CHROMIUM_NPM_PKG" >/dev/null )
  # CommonJS require: the package is ESM, but its `main` points at a CJS build.
  node -e "
    const mod = require('$tmp/node_modules/@sparticuz/chromium');
    const chromium = mod.default || mod;
    chromium.executablePath().then((p) => process.stdout.write(p));
  " > "$tmp/path.txt"
  mkdir -p "$(dirname "$CHROMIUM_BIN")" "$NSS_LIB_DIR"
  cp "$(cat "$tmp/path.txt")" "$CHROMIUM_BIN"
  bun -e "
    const { brotliDecompressSync } = require('zlib');
    const fs = require('fs');
    fs.writeFileSync('$tmp/lib.tar', brotliDecompressSync(
      fs.readFileSync('$tmp/node_modules/@sparticuz/chromium/bin/al2023.tar.br')));
  "
  tar -xf "$tmp/lib.tar" -C "$NSS_LIB_DIR"
  # The archive holds a top-level lib/ (and a font dir); LD_LIBRARY_PATH needs
  # the directory the .so files are actually in.
  if [ -d "$NSS_LIB_DIR/lib" ]; then
    mv "$NSS_LIB_DIR/lib"/*.so* "$NSS_LIB_DIR/" 2>/dev/null || true
    rmdir "$NSS_LIB_DIR/lib" 2>/dev/null || true
  fi
fi
# A wrapper, so Playwright's cache entries and GSTACK_CHROMIUM_PATH both get the
# library path without every caller exporting LD_LIBRARY_PATH.
cat > "$HOME/bin/chromium-gstack" <<EOF
#!/bin/sh
LD_LIBRARY_PATH="$NSS_LIB_DIR\${LD_LIBRARY_PATH:+:\$LD_LIBRARY_PATH}"
export LD_LIBRARY_PATH
exec "$CHROMIUM_BIN" "\$@"
EOF
chmod +x "$HOME/bin/chromium-gstack"
"$HOME/bin/chromium-gstack" --no-sandbox --version

# Register the wrapper in the shell profile so interactive shells and the skills
# themselves pick it up.
if ! grep -q 'GSTACK_CHROMIUM_PATH' "$HOME/.bashrc" 2>/dev/null; then
  {
    echo ''
    echo '# gstack: bundled Chromium, because cdn.playwright.dev is unreachable here.'
    echo 'export GSTACK_CHROMIUM_PATH="$HOME/bin/chromium-gstack"'
  } >> "$HOME/.bashrc"
fi

# ---------------------------------------------------------------------------
# 3. Clone and run gstack's own installer (Core-10 skills + hooks).
# ---------------------------------------------------------------------------
log "Installing gstack"
export GSTACK_CHROMIUM_PATH="$HOME/bin/chromium-gstack"
if [ -d "$GSTACK_ROOT/.git" ]; then
  git -C "$GSTACK_ROOT" pull --ff-only
else
  mkdir -p "$(dirname "$GSTACK_ROOT")"
  git clone --single-branch --depth 1 "$REPO_URL" "$GSTACK_ROOT"
fi
(cd "$GSTACK_ROOT" && ./setup --yes)

# ---------------------------------------------------------------------------
# 4. Help Playwright find that Chromium: point the cache entries it probes at
#    the same wrapper, so "browser: none available" becomes a working browser.
# ---------------------------------------------------------------------------
log "Pointing Playwright's Chromium cache at the bundled build"
# Playwright probes two executables: the full Chromium (headed launches) and the
# headless shell (plain `launch()`). Derive both from the keep-alive path it
# reports at *-linux64/chrome within chromium-<revision>/.
node -e "
  const path = require('path');
  const { chromium } = require('$GSTACK_ROOT/node_modules/playwright');
  const exe = chromium.executablePath();                 // <cache>/chromium-<rev>/chrome-linux64/chrome
  const build = path.dirname(path.dirname(exe));         // <cache>/chromium-<rev>
  const cache = path.dirname(build);                     // <cache>
  const rev = path.basename(build).replace(/^chromium-/, '');
  [exe, path.join(cache, 'chromium_headless_shell-' + rev,
       'chrome-headless-shell-linux64', 'chrome-headless-shell')].forEach((p) => console.log(p));
" 2>/dev/null | while read -r exe; do
  [ -n "$exe" ] || continue
  mkdir -p "$(dirname "$exe")"
  cp "$HOME/bin/chromium-gstack" "$exe"
done
for d in "$HOME/.cache/ms-playwright"/chromium-*; do
  [ -d "$d" ] || continue
  touch "$d/INSTALLATION_COMPLETE"
done

# ---------------------------------------------------------------------------
# 5. Verify.
# ---------------------------------------------------------------------------
log "Verifying"
(cd "$GSTACK_ROOT" && ./bin/gstack-doctor)
(cd "$GSTACK_ROOT" && ./bin/gstack-browser-ensure --check)

cat <<'EOF'

gstack is installed. Browse skills are wired to the bundled Chromium.
  State root:   ~/.gstack
  Skills:       ~/.claude/skills/{office-hours,autoplan,plan-ceo-review,
                plan-eng-review,review,qa,gstack-ship,careful,freeze,unfreeze}
  Opt-in packs: ~/.claude/skills/gstack/setup --pack design,release,ops,dev-tools
  Outside reviews (second-model /review, /gstack-ship) need Codex or Claude Code
  CLI on PATH; neither is installed in this sandbox, so reviews run single-model.
EOF
