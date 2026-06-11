"use server";

import { revalidatePath } from "next/cache";

import { auth } from "@/auth";
import { db } from "@/lib/db";

async function requireAdmin() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return null;
  return session;
}

export interface GroupActionResult {
  ok?: boolean;
  error?: string;
  id?: string;
}

export async function createGroupAction(
  name: string,
): Promise<GroupActionResult> {
  const session = await requireAdmin();
  if (!session) return { error: "Apenas o organizador pode criar grupos." };

  const trimmed = name.trim();
  if (!trimmed) return { error: "Nome do grupo é obrigatório." };

  const group = await db.group.create({ data: { name: trimmed } });
  revalidatePath("/admin");
  return { ok: true, id: group.id };
}

export async function renameGroupAction(
  groupId: string,
  name: string,
): Promise<GroupActionResult> {
  const session = await requireAdmin();
  if (!session) return { error: "Apenas o organizador pode renomear grupos." };

  const trimmed = name.trim();
  if (!trimmed) return { error: "Nome não pode ser vazio." };

  await db.group.update({ where: { id: groupId }, data: { name: trimmed } });
  revalidatePath("/admin");
  return { ok: true };
}

export async function deleteGroupAction(
  groupId: string,
): Promise<GroupActionResult> {
  const session = await requireAdmin();
  if (!session) return { error: "Apenas o organizador pode excluir grupos." };

  // onDelete: SetNull lida com o cascade no banco, mas revalidamos o ranking.
  await db.group.delete({ where: { id: groupId } });
  revalidatePath("/admin");
  revalidatePath("/ranking");
  return { ok: true };
}

export async function assignUserToGroupAction(
  userId: string,
  groupId: string | null,
): Promise<GroupActionResult> {
  const session = await requireAdmin();
  if (!session) return { error: "Apenas o organizador pode mover usuários." };

  await db.user.update({ where: { id: userId }, data: { groupId } });
  revalidatePath("/admin");
  revalidatePath("/ranking");
  return { ok: true };
}
