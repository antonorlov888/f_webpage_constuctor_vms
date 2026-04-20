#!/usr/bin/env bash
# bootstrap.sh — idempotent setup of the SPV host-VM runtime.
# Safe to re-run. Writes JSON status lines to /var/log/ff-bootstrap.json per step.
#
# Required env (supply via SSH, e.g. ssh -o SendEnv=API_TOKEN ...):
#   API_TOKEN   — bearer token the admin orchestrator will present. Only written on first run.
#
# Optional env:
#   ADMIN_EMAIL — certbot registration email (default: admin@example.com)
#   FF_REPO_URL — git clone URL (default: https://github.com/antonorlov888/f_webpage_constuctor_vms.git)
#   FF_REPO_REF — git ref to check out (default: main)
#
# Usage:
#   sudo API_TOKEN=... ADMIN_EMAIL=... bash bootstrap.sh

set -euo pipefail

FF_REPO_DIR=${FF_REPO_DIR:-/opt/ff-host}
FF_REPO_URL=${FF_REPO_URL:-https://github.com/antonorlov888/f_webpage_constuctor_vms.git}
FF_REPO_REF=${FF_REPO_REF:-main}
FF_USER=${FF_USER:-ff-host}
FF_ETC=/etc/ff-host
FF_BEARER=$FF_ETC/bearer
FF_ENV=$FF_ETC/env
FF_LOG=/var/log/ff-bootstrap.json
FF_SITES_DIR=/var/sites
FF_WWW_DIR=/var/www
FF_SHARED_PDFJS=/var/sites/_shared/pdf-viewer

ADMIN_EMAIL=${ADMIN_EMAIL:-admin@example.com}
API_TOKEN=${API_TOKEN:-}

mkdir -p "$(dirname "$FF_LOG")"
touch "$FF_LOG"
chmod 0640 "$FF_LOG" || true

step() {
  local name="$1" status="$2" detail="${3:-}"
  # JSONL: one object per line. No secrets allowed in 'detail'.
  local ts
  ts=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  printf '{"ts":"%s","step":"%s","status":"%s","detail":%s}\n' \
    "$ts" "$name" "$status" "$(jq -Rn --arg s "$detail" '$s' 2>/dev/null || printf '"%s"' "${detail//\"/\\\"}")" \
    >> "$FF_LOG"
  printf '[%s] %s: %s %s\n' "$ts" "$name" "$status" "$detail" >&2
}

need_root() {
  if [ "$(id -u)" -ne 0 ]; then
    echo "bootstrap.sh must be run as root (use sudo)" >&2
    exit 1
  fi
}

step_apt_install() {
  if dpkg -s curl git jq nginx certbot python3-certbot-nginx >/dev/null 2>&1; then
    step apt_install skipped "already installed"
    return
  fi
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq curl git jq nginx certbot python3-certbot-nginx ca-certificates gnupg
  step apt_install ok "apt deps installed"
}

step_nodejs() {
  if command -v node >/dev/null 2>&1; then
    local v
    v=$(node -v | sed 's/v//' | cut -d. -f1)
    if [ "${v:-0}" -ge 20 ]; then
      step nodejs skipped "node $(node -v) already present"
      return
    fi
  fi
  # NodeSource 20.x
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y -qq nodejs
  step nodejs ok "installed $(node -v)"
}

step_timesyncd() {
  if ! systemctl is-enabled systemd-timesyncd >/dev/null 2>&1; then
    systemctl enable systemd-timesyncd || true
  fi
  systemctl start systemd-timesyncd || true
  if systemctl is-active systemd-timesyncd >/dev/null 2>&1; then
    step timesyncd ok "active"
  else
    step timesyncd warn "not active"
  fi
}

step_user() {
  if id "$FF_USER" >/dev/null 2>&1; then
    step user skipped "$FF_USER exists"
    return
  fi
  useradd --system --home-dir /var/lib/ff-host --create-home --shell /usr/sbin/nologin "$FF_USER"
  step user ok "created $FF_USER"
}

step_dirs() {
  mkdir -p "$FF_ETC" "$FF_SITES_DIR" "$FF_WWW_DIR" "$FF_SHARED_PDFJS" /var/www/_acme /etc/nginx/sites-enabled
  chmod 0750 "$FF_ETC"
  chown root:"$FF_USER" "$FF_ETC" 2>/dev/null || true
  chown -R "$FF_USER":"$FF_USER" "$FF_SITES_DIR" "$FF_WWW_DIR" 2>/dev/null || true
  touch /var/log/ff-host-audit.jsonl
  chown "$FF_USER":"$FF_USER" /var/log/ff-host-audit.jsonl
  chmod 0640 /var/log/ff-host-audit.jsonl
  step dirs ok "created + chowned"
}

step_bearer() {
  # Guard: never rewrite an existing bearer.
  if [ -f "$FF_BEARER" ]; then
    step bearer skipped "$FF_BEARER already exists (not overwriting)"
    return
  fi
  if [ -z "${API_TOKEN}" ]; then
    step bearer error "API_TOKEN env var not set and no existing bearer; aborting"
    exit 2
  fi
  umask 0277
  printf '%s' "$API_TOKEN" > "$FF_BEARER"
  chmod 0400 "$FF_BEARER"
  chown "$FF_USER":"$FF_USER" "$FF_BEARER"
  step bearer ok "wrote $FF_BEARER (0400)"
}

step_env() {
  if [ -f "$FF_ENV" ]; then
    step env skipped "$FF_ENV already exists"
    return
  fi
  umask 0277
  cat > "$FF_ENV" <<EOF
ADMIN_EMAIL=$ADMIN_EMAIL
HOST_API_BIND=127.0.0.1
HOST_API_PORT=3001
FF_REPO_DIR=$FF_REPO_DIR
FF_SITES_DIR=$FF_SITES_DIR
FF_WWW_DIR=$FF_WWW_DIR
FF_BEARER_FILE=$FF_BEARER
FF_AUDIT_FILE=/var/log/ff-host-audit.jsonl
FF_NGINX_SITES=/etc/nginx/sites-enabled
FF_NGINX_TEMPLATE=$FF_REPO_DIR/nginx/site.conf.template
FF_PDF_VIEWER_DIR=$FF_SHARED_PDFJS
EOF
  chmod 0400 "$FF_ENV"
  chown "$FF_USER":"$FF_USER" "$FF_ENV"
  step env ok "wrote $FF_ENV"
}

step_repo() {
  if [ -d "$FF_REPO_DIR/.git" ]; then
    ( cd "$FF_REPO_DIR" && git fetch --depth=1 origin "$FF_REPO_REF" >/dev/null 2>&1 && git checkout -q "$FF_REPO_REF" && git pull --ff-only >/dev/null 2>&1 ) || true
    step repo ok "updated existing checkout at $FF_REPO_DIR"
    return
  fi
  git clone --depth=1 --branch "$FF_REPO_REF" "$FF_REPO_URL" "$FF_REPO_DIR"
  step repo ok "cloned $FF_REPO_URL @ $FF_REPO_REF"
}

step_build() {
  ( cd "$FF_REPO_DIR/host-api" && npm ci --omit=dev --no-audit --no-fund >/dev/null 2>&1 || npm ci --no-audit --no-fund >/dev/null 2>&1 )
  ( cd "$FF_REPO_DIR/host-api" && npm run build )
  ( cd "$FF_REPO_DIR/renderer" && npm ci --no-audit --no-fund >/dev/null 2>&1 )
  ( cd "$FF_REPO_DIR/renderer" && npm run build )
  # Prune dev deps for smaller footprint after build.
  ( cd "$FF_REPO_DIR/host-api" && npm prune --omit=dev >/dev/null 2>&1 || true )
  ( cd "$FF_REPO_DIR/renderer" && npm prune --omit=dev >/dev/null 2>&1 || true )
  chown -R "$FF_USER":"$FF_USER" "$FF_REPO_DIR"
  step build ok "host-api + renderer compiled"
}

step_pdfjs() {
  # Drop prebuilt pdfjs-dist viewer into /var/sites/_shared/pdf-viewer.
  if [ -f "$FF_SHARED_PDFJS/viewer.html" ]; then
    step pdfjs skipped "viewer already present"
    return
  fi
  mkdir -p "$FF_SHARED_PDFJS"
  # pdfjs-dist ships a web/ dir with viewer.html + build/ worker. Install into a temp dir then copy.
  local TMP
  TMP=$(mktemp -d)
  ( cd "$TMP" && npm init -y >/dev/null 2>&1 && npm install --no-audit --no-fund --no-save pdfjs-dist@4 >/dev/null 2>&1 ) || {
    step pdfjs warn "npm install pdfjs-dist failed; stub viewer will be used"
    rm -rf "$TMP"
    return
  }
  if [ -d "$TMP/node_modules/pdfjs-dist/web" ]; then
    cp -r "$TMP/node_modules/pdfjs-dist/web/." "$FF_SHARED_PDFJS/"
  fi
  if [ -d "$TMP/node_modules/pdfjs-dist/build" ]; then
    mkdir -p "$FF_SHARED_PDFJS/build"
    cp -r "$TMP/node_modules/pdfjs-dist/build/." "$FF_SHARED_PDFJS/build/"
  fi
  rm -rf "$TMP"
  chown -R "$FF_USER":"$FF_USER" "$FF_SHARED_PDFJS"
  step pdfjs ok "pdfjs-dist viewer installed"
}

step_nginx() {
  # Only replace nginx.conf if ours isn't already in place (idempotent).
  if ! grep -q "upstream ff_host_api" /etc/nginx/nginx.conf 2>/dev/null; then
    cp /etc/nginx/nginx.conf "/etc/nginx/nginx.conf.bak.$(date +%s)" 2>/dev/null || true
    cp "$FF_REPO_DIR/nginx/nginx.conf" /etc/nginx/nginx.conf
    step nginx_conf ok "installed ff nginx.conf"
  else
    step nginx_conf skipped "ff nginx.conf already in place"
  fi
  nginx -t >/dev/null 2>&1 && systemctl reload nginx >/dev/null 2>&1 || systemctl restart nginx
  step nginx_reload ok "reloaded"
}

step_systemd() {
  if [ ! -f /etc/systemd/system/ff-host-api.service ] || \
     ! cmp -s "$FF_REPO_DIR/systemd/ff-host-api.service" /etc/systemd/system/ff-host-api.service; then
    cp "$FF_REPO_DIR/systemd/ff-host-api.service" /etc/systemd/system/ff-host-api.service
    systemctl daemon-reload
    step systemd_unit ok "installed/updated"
  else
    step systemd_unit skipped "unit unchanged"
  fi
  systemctl enable ff-host-api >/dev/null 2>&1 || true
  systemctl restart ff-host-api
  # Quick readiness check
  local tries=0
  while [ $tries -lt 20 ]; do
    if curl -sf http://127.0.0.1:3001/healthz >/dev/null 2>&1; then
      step service ok "healthz returned ok"
      return
    fi
    tries=$((tries + 1))
    sleep 0.5
  done
  step service error "healthz did not return ok within 10s"
  exit 3
}

step_sudoers() {
  # ff-host needs to reload nginx and run certbot without a password prompt.
  # Drop a minimal sudoers file (owned by root, 0440).
  local f=/etc/sudoers.d/ff-host
  if [ -f "$f" ]; then
    step sudoers skipped "already present"
    return
  fi
  cat > "$f" <<EOF
Defaults:$FF_USER !requiretty
$FF_USER ALL=(root) NOPASSWD: /usr/sbin/nginx -s reload
$FF_USER ALL=(root) NOPASSWD: /usr/sbin/nginx -t
$FF_USER ALL=(root) NOPASSWD: /usr/bin/certbot *
$FF_USER ALL=(root) NOPASSWD: /bin/systemctl restart ff-host-api
$FF_USER ALL=(root) NOPASSWD: /usr/bin/systemctl restart ff-host-api
$FF_USER ALL=(root) NOPASSWD: /usr/bin/install -m 0644 /var/sites/*.nginx.conf.tmp /etc/nginx/sites-enabled/*.conf
$FF_USER ALL=(root) NOPASSWD: /usr/bin/rm -f /etc/nginx/sites-enabled/*.conf
EOF
  chmod 0440 "$f"
  step sudoers ok "installed $f"
}

main() {
  need_root
  step bootstrap_start ok "user=$(id -un) host=$(hostname) date=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  step_apt_install
  step_nodejs
  step_timesyncd
  step_user
  step_dirs
  step_bearer
  step_env
  step_repo
  step_build
  step_pdfjs
  step_sudoers
  step_nginx
  step_systemd
  step bootstrap_done ok "ready"
}

main "$@"
