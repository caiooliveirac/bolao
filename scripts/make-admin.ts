/**
 * Promove um usuário existente a ADMIN.
 * Uso: pnpm tsx scripts/make-admin.ts email@exemplo.com
 * Carrega .env e, em produção (EC2), .env.production como fallback.
 */
import { config } from "dotenv";

config();
config({ path: ".env.production" });

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Uso: pnpm tsx scripts/make-admin.ts <email>");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL ausente — confira .env/.env.production");
  process.exit(1);
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

db.user
  .update({ where: { email }, data: { role: "ADMIN" } })
  .then((u) => console.log(`✔ ${u.name} <${u.email}> agora é ADMIN`))
  .catch((e: unknown) => {
    const notFound =
      typeof e === "object" && e !== null && "code" in e && e.code === "P2025";
    console.error(
      notFound
        ? `Usuário ${email} não encontrado — cadastre-se antes.`
        : `Erro ao promover: ${e}`,
    );
    process.exit(1);
  })
  .finally(() => db.$disconnect());
