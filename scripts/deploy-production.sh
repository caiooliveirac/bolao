#!/usr/bin/env bash
# Deploy de produção do Bolão. Pré-condições (preparadas na Fase 6):
#   - repo clonado em /home/ubuntu/bolao, rodando como user ubuntu
#   - .env.production existe (DATABASE_URL de produção etc.)
#   - pm2, pnpm e Node 24+ instalados no host
#   - GH Actions runner self-hosted "bolao" registrado neste host
#
# Idempotente: roda mesmo se um deploy anterior travou pela metade.
# Em falha de health check, aborta sem reload (versão antiga fica de pé).
set -euo pipefail

APP_DIR="/home/ubuntu/bolao"
APP_NAME="bolao-web"
PORT=3011
HEALTH_URL="http://127.0.0.1:${PORT}/api/health"

info()  { echo "[deploy][INFO]  $*"; }
fatal() { echo "[deploy][ERROR] $*" >&2; exit 1; }

cd "$APP_DIR" || fatal "checkout dir $APP_DIR não existe — clone primeiro"

# ─── Sanity ───────────────────────────────────────────────────────────────
[[ -f .env.production ]] || fatal ".env.production não encontrado"
command -v pnpm >/dev/null || fatal "pnpm não instalado"
command -v pm2  >/dev/null || fatal "pm2 não instalado"
[[ -d .git ]] || fatal "$APP_DIR não é um repo git"

# ─── Pull do código mais recente ──────────────────────────────────────────
# actions/checkout@v4 vai para o _work do runner, NÃO para $APP_DIR.
# Este script roda em $APP_DIR, então o pull acontece aqui.
info "pulling main"
git fetch --quiet origin main
git checkout --quiet main
git reset --hard --quiet origin/main
info "checked out $(git rev-parse --short HEAD): $(git log -1 --pretty=%s)"

# ─── Install ──────────────────────────────────────────────────────────────
info "installing dependencies (frozen lockfile)"
pnpm install --frozen-lockfile

# ─── DB migrate + seed ────────────────────────────────────────────────────
info "applying migrations"
set -a
# shellcheck disable=SC1091
source .env.production
set +a
pnpm db:deploy

# Seed idempotente: upsert dos 72 jogos (ids estáveis) e catálogo de
# badges; nunca sobrescreve resultados/status já lançados.
info "seeding (idempotente)"
pnpm db:seed

# ─── Build ────────────────────────────────────────────────────────────────
info "building"
pnpm build

# ─── PM2 reload (ou start no primeiro deploy) ─────────────────────────────
if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
  info "reloading $APP_NAME"
  GIT_COMMIT_SHA="${GIT_COMMIT_SHA:-unknown}" \
    pm2 reload ecosystem.config.cjs --update-env
else
  info "first deploy — starting $APP_NAME"
  GIT_COMMIT_SHA="${GIT_COMMIT_SHA:-unknown}" \
    pm2 start ecosystem.config.cjs
fi
pm2 save

# ─── Health check ─────────────────────────────────────────────────────────
info "waiting for health at $HEALTH_URL"
for i in $(seq 1 30); do
  if curl -sf "$HEALTH_URL" >/dev/null; then
    info "healthy ✔ deploy concluído"
    exit 0
  fi
  sleep 2
done
fatal "health check falhou após 60s — verifique 'pm2 logs $APP_NAME'"
