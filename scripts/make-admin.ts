/**
 * Promove um usuário existente a ADMIN.
 * Uso: pnpm tsx scripts/make-admin.ts email@exemplo.com
 */
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Uso: pnpm tsx scripts/make-admin.ts <email>");
  process.exit(1);
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

db.user
  .update({ where: { email }, data: { role: "ADMIN" } })
  .then((u) => console.log(`✔ ${u.name} <${u.email}> agora é ADMIN`))
  .catch(() => {
    console.error(`Usuário ${email} não encontrado — cadastre-se antes.`);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
