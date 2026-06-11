"use server";

import { z } from "zod";

import { auth } from "@/auth";
import { db } from "@/lib/db";

/** Marca badges como notificadas — a celebração só aparece uma vez. */
export async function markBadgesNotifiedAction(
  badgeIds: string[],
): Promise<void> {
  const session = await auth();
  if (!session?.user?.id) return;

  const parsed = z.array(z.string().min(1)).max(20).safeParse(badgeIds);
  if (!parsed.success || parsed.data.length === 0) return;

  await db.userBadge.updateMany({
    where: {
      userId: session.user.id,
      badgeId: { in: parsed.data },
      notifiedAt: null,
    },
    data: { notifiedAt: new Date() },
  });
}
