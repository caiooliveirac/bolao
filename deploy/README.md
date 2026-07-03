# Deploy — bolao.mnrs.com.br

Produção roda na EC2 (`ssh samu`), padrão da casa:

- **App**: `/home/ubuntu/bolao`, PM2 `bolao-web`, porta **3011**
- **Banco**: Postgres 16 nativo do host, database `bolao` (user `bolao`)
- **nginx**: `deploy/nginx/bolao.conf` → sites-available/enabled
- **SSL**: Cloudflare Origin cert wildcard `*.mnrs.com.br` (compartilhado);
  nuvem laranja na Cloudflare na frente — sem certbot neste host
- **CI/CD**: runner self-hosted do repo (label `bolao`) roda
  `scripts/deploy-production.sh` a cada push verde em `main`
  (var de repositório `DEPLOY_ENABLED=1` liga o job). O `next build`
  acontece no runner do GitHub (job `gate`), que publica o `.next` como
  artefato; a EC2 só baixa, valida o `BUILD_ID` e troca o `.next`
  atomicamente — sem build pesado no host
- **Cron**: 4 timers systemd (units em `deploy/systemd/`), todos chamando
  rotas `/api/cron/*` autenticadas por `CRON_SECRET`:

  | timer | rota | quando | requisito extra |
  |---|---|---|---|
  | `bolao-cron.timer` | `/api/cron/lock-matches` | a cada 10 min | — |
  | `bolao-remind.timer` | `/api/cron/remind-predictions` | 12:00 UTC diário (`Persistent=false` — não reenviar em catch-up) | SMTP_* configurado |
  | `bolao-sync-difficulty.timer` | `/api/cron/sync-difficulty` | 06:00 e 18:00 UTC | `DIFFICULTY_ELO_ENABLED=1` no `.env.production` |
  | `bolao-live-scores.timer` | `/api/cron/sync-live-scores` | a cada 30s (no-op sem jogo em andamento) | `LIVE_SCORES_ENABLED=1` no `.env.production` |

  Instalação/atualização de timer (repetir a cada unit nova ou alterada):

  ```bash
  sudo cp deploy/systemd/bolao-*.{service,timer} /etc/systemd/system/
  sudo systemctl daemon-reload
  sudo systemctl enable --now bolao-cron.timer bolao-remind.timer \
    bolao-sync-difficulty.timer bolao-live-scores.timer
  systemctl list-timers 'bolao-*'   # conferir os 4 ativos
  ```

## Bootstrap feito uma única vez (registro de como foi montado)

```bash
# banco
sudo -u postgres psql -c "CREATE ROLE bolao LOGIN PASSWORD '...';"
sudo -u postgres psql -c "CREATE DATABASE bolao OWNER bolao;"

# app
gh repo clone caiooliveirac/bolao /home/ubuntu/bolao
# criar /home/ubuntu/bolao/.env.production (ver .env.example)

# nginx
sudo cp deploy/nginx/bolao.conf /etc/nginx/sites-available/bolao.mnrs.com.br
sudo ln -s /etc/nginx/sites-available/bolao.mnrs.com.br /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# runner self-hosted (label "bolao")
mkdir ~/actions-runner-bolao && cd ~/actions-runner-bolao
# tarball oficial do actions/runner + config.sh com token de registro do repo
./config.sh --url https://github.com/caiooliveirac/bolao --token <TOKEN> \
  --name bolao-ec2 --labels bolao --unattended
sudo ./svc.sh install ubuntu && sudo ./svc.sh start

# liga o job de deploy
gh variable set DEPLOY_ENABLED --body 1 -R caiooliveirac/bolao

# primeiro deploy
cd /home/ubuntu/bolao && bash scripts/deploy-production.sh
```

## DNS

| host | tipo | destino | proxy |
|---|---|---|---|
| `bolao.mnrs.com.br` | A/CNAME | EC2 | 🟠 laranja |
| `xn--bolo-ioa.mnrs.com.br` | A/CNAME | EC2 | 🟠 laranja (punycode de `bolão.mnrs.com.br`; nginx redireciona 301 para o canônico) |

## Operação

```bash
pm2 logs bolao-web            # logs do app
pm2 reload ecosystem.config.cjs --update-env   # reload manual
sudo systemctl reload nginx
gh run list -R caiooliveirac/bolao             # histórico de deploys
```

Rollback: `git checkout <sha-anterior> && bash scripts/deploy-production.sh`
(ou re-rodar o workflow do commit anterior pelo GitHub Actions).
