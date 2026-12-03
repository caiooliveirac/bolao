#!/usr/bin/env bash
# Deploy de produção do Bolão. Pré-condições (preparadas na Fase 6):
#   - repo clonado em /home/ubuntu/bolao, rodando como user ubuntu
#   - .env.production existe (DATABASE_URL de produção etc.)
#   - pm2, pnpm e Node 24+ instalados no host
#   - GH Actions runner self-hosted "bolao" registrado neste host
#   - DEPLOY_NEXT_ARTIFACT (env, opcional): caminho do next-build.tgz
#     baixado do CI; sem ele o script faz `next build` LOCAL (emergência)
#
# Idempotente: roda mesmo se um deploy anterior travou pela metade.
# Em falha de health check, aborta sem reload (versão antiga fica de pé).
set -euo pipefail

APP_DIR="/home/ubuntu/bolao"
APP_NAME="bolao-web"
PORT=3011
HEALTH_URL="http://127.0.0.1:${PORT}/api/health"

info()  { echo "[deploy][INFO]  $*"; }
warn()  { echo "[deploy][WARN]  $*" >&2; }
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

# ─── Install (condicional) ────────────────────────────────────────────────
# `pnpm install` é pesado para este host compartilhado. Só roda quando o
# lockfile muda (hash persistido em node_modules/.deployed-lock-hash) ou no
# primeiro deploy neste modo. O postinstall (`prisma generate`) roda junto.
LOCK_MARKER="node_modules/.deployed-lock-hash"
LOCK_WANT="$(sha256sum pnpm-lock.yaml | awk '{print $1}')"
LOCK_HAVE="$(cat "$LOCK_MARKER" 2>/dev/null || true)"
INSTALL_RAN=0
if [[ -d node_modules && "$LOCK_WANT" == "$LOCK_HAVE" ]]; then
  info "node_modules em dia com o lockfile — pnpm install pulado"
else
  info "lockfile mudou (ou primeiro deploy neste modo) — installing dependencies (frozen lockfile)"
  pnpm install --frozen-lockfile
  printf '%s\n' "$LOCK_WANT" > "$LOCK_MARKER"
  INSTALL_RAN=1
  info "dependências instaladas e marker atualizado"
fi

# ─── Prisma client ────────────────────────────────────────────────────────
# Com o install condicional, o postinstall (`prisma generate`) nem sempre
# roda. Se o schema.prisma mudou sem mexer no lockfile, regenera o client
# explicitamente (hash em node_modules/.deployed-prisma-schema-hash).
if [[ -f prisma/schema.prisma ]]; then
  SCHEMA_MARKER="node_modules/.deployed-prisma-schema-hash"
  SCHEMA_WANT="$(sha256sum prisma/schema.prisma | awk '{print $1}')"
  SCHEMA_HAVE="$(cat "$SCHEMA_MARKER" 2>/dev/null || true)"
  if [[ "$INSTALL_RAN" == "1" ]]; then
    # postinstall já regenerou o client — só registra o hash atual
    printf '%s\n' "$SCHEMA_WANT" > "$SCHEMA_MARKER"
  elif [[ "$SCHEMA_WANT" != "$SCHEMA_HAVE" ]]; then
    info "schema.prisma mudou — regenerando Prisma client"
    pnpm exec prisma generate
    printf '%s\n' "$SCHEMA_WANT" > "$SCHEMA_MARKER"
  else
    info "Prisma client em dia com o schema — generate pulado"
  fi
fi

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

# ─── Build (artefato pré-buildado do CI; build local só em emergência) ────
# O `next build` (pico ~2GB de heap) saiu deste host: o gate no runner do
# GitHub builda e publica o `.next` como artefato; aqui só validamos e
# trocamos atomicamente. Output do next build é JS puro — build x64 rodando
# em arm64 é seguro; deps nativas (argon2) vêm do node_modules do host.
if [[ -n "${DEPLOY_NEXT_ARTIFACT:-}" ]]; then
  info "aplicando artefato pré-buildado: $DEPLOY_NEXT_ARTIFACT"
  [[ -f "$DEPLOY_NEXT_ARTIFACT" ]] || fatal "artefato não encontrado: $DEPLOY_NEXT_ARTIFACT"

  # extrai para staging e valida ANTES de tocar no .next de produção
  rm -rf .next.incoming
  mkdir -p .next.incoming
  tar -xzf "$DEPLOY_NEXT_ARTIFACT" -C .next.incoming \
    || { rm -rf .next.incoming; fatal "falha ao extrair $DEPLOY_NEXT_ARTIFACT"; }
  [[ -f .next.incoming/.next/BUILD_ID ]] \
    || { rm -rf .next.incoming; fatal "artefato sem .next/BUILD_ID — build inválido, produção intocada"; }

  # troca atômica: o build anterior só é descartado com o novo no lugar
  rm -rf .next.prev
  if [[ -d .next ]]; then mv .next .next.prev; fi
  mv .next.incoming/.next .next
  rm -rf .next.incoming .next.prev
  info "artefato aplicado (BUILD_ID=$(cat .next/BUILD_ID))"
else
  warn "DEPLOY_NEXT_ARTIFACT não definido — fallback para next build LOCAL"
  warn "build local é pesado para este host compartilhado (pico ~2GB heap); use apenas em emergência"
  info "building"
  pnpm build
fi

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
