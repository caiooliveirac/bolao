// PM2 — padrão da casa nesta EC2 (pm2-ubuntu.service já gerencia o boot).
// Porta 3011: 3001–3010 já estão ocupadas pelos outros apps do host.
module.exports = {
  apps: [
    {
      name: "bolao-web",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: "start --port 3011",
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: "3011",
        GIT_COMMIT_SHA: process.env.GIT_COMMIT_SHA ?? "unknown",
      },
    },
  ],
};
