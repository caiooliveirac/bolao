"use server";

import { AuthError } from "next-auth";
import { isRedirectError } from "next/dist/client/components/redirect-error";

import { auth, signIn, signOut } from "@/auth";
import { appBaseUrl } from "@/env";
import { hashPassword, verifyPassword } from "@/lib/auth/passwords";
import {
  generateResetToken,
  hashResetToken,
  isTokenUsable,
} from "@/lib/auth/reset-tokens";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation/auth";

export interface ActionState {
  error?: string;
  success?: string;
}

const INITIAL: ActionState = {};

function firstIssue(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "Dados inválidos";
}

/** Destino padrão pós-login; só aceita caminhos internos (anti open-redirect). */
function safeCallbackUrl(raw: FormDataEntryValue | null): string {
  const url = typeof raw === "string" ? raw : "";
  return url.startsWith("/") && !url.startsWith("//") ? url : "/jogos";
}

/**
 * Avisa os organizadores (role ADMIN) que alguém se cadastrou, para que possam
 * validar e colocar no grupo. Falha de email nunca bloqueia o cadastro.
 */
async function notifyAdminsOfNewUser(
  newUser: { name: string; email: string },
): Promise<void> {
  try {
    const admins = await db.user.findMany({
      where: { role: "ADMIN" },
      select: { email: true },
    });
    if (admins.length === 0) return;

    const link = `${appBaseUrl()}/admin`;
    await Promise.all(
      admins.map((admin) =>
        sendMail({
          to: admin.email,
          subject: `Bolão — novo cadastro: ${newUser.name}`,
          text: [
            "Alguém acabou de se cadastrar no Bolão:",
            "",
            `Nome:  ${newUser.name}`,
            `Email: ${newUser.email}`,
            "",
            "Abra o painel para validar e colocar no ecossistema:",
            link,
          ].join("\n"),
        }),
      ),
    );
  } catch (error) {
    console.error("[mail] falha ao avisar admins do novo cadastro:", error);
  }
}

// ─── Cadastro ──────────────────────────────────────────────────────────────

export async function registerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const { name, email, password } = parsed.data;

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "Já existe uma conta com esse email. Tente entrar." };
  }

  await db.user.create({
    data: { name, email, passwordHash: await hashPassword(password) },
  });

  // Avisa os organizadores antes do redirect do login (fire-and-forget seria
  // morto pelo redirect; aguardamos, mas erro de email não bloqueia o cadastro).
  await notifyAdminsOfNewUser({ name, email });

  // Login automático após o cadastro.
  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: safeCallbackUrl(formData.get("callbackUrl")),
    });
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return { error: "Conta criada — faça login para continuar." };
  }
  return INITIAL;
}

// ─── Login / logout ────────────────────────────────────────────────────────

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  try {
    await signIn("credentials", {
      ...parsed.data,
      redirectTo: safeCallbackUrl(formData.get("callbackUrl")),
    });
  } catch (error) {
    if (isRedirectError(error)) throw error;
    if (error instanceof AuthError) {
      return { error: "Email ou senha incorretos." };
    }
    throw error;
  }
  return INITIAL;
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}

// ─── Esqueci minha senha ───────────────────────────────────────────────────

const FORGOT_OK =
  "Se esse email tiver conta, enviamos um link para redefinir a senha. Vale por 1 hora.";

export async function forgotPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const user = await db.user.findUnique({
    where: { email: parsed.data.email },
  });

  // Resposta idêntica com ou sem conta (anti-enumeração).
  if (!user) return { success: FORGOT_OK };

  const { token, tokenHash, expiresAt } = generateResetToken();
  await db.passwordResetToken.create({
    data: { userId: user.id, tokenHash, expiresAt },
  });

  const link = `${appBaseUrl()}/redefinir-senha?token=${token}`;
  await sendMail({
    to: user.email,
    subject: "Bolão da Copa — redefinir senha",
    text: [
      `Olá, ${user.name}!`,
      "",
      "Recebemos um pedido para redefinir a senha da sua conta no Bolão.",
      `Acesse o link abaixo (vale por 1 hora e só funciona uma vez):`,
      "",
      link,
      "",
      "Se não foi você, ignore este email — sua senha continua a mesma.",
    ].join("\n"),
  });

  return { success: FORGOT_OK };
}

export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const record = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(parsed.data.token) },
  });

  if (!record || !isTokenUsable(record)) {
    return {
      error:
        "Link inválido ou expirado. Peça um novo em 'Esqueci minha senha'.",
    };
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const now = new Date();

  await db.$transaction([
    db.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    db.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: now },
    }),
    // Invalida qualquer outro link pendente do mesmo usuário.
    db.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null },
      data: { usedAt: now },
    }),
  ]);

  return { success: "Senha redefinida! Você já pode entrar com a nova." };
}

// ─── Troca de senha (logado) ───────────────────────────────────────────────

export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sessão expirada. Entre de novo." };

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user) return { error: "Sessão expirada. Entre de novo." };

  const valid = await verifyPassword(
    user.passwordHash,
    parsed.data.currentPassword,
  );
  if (!valid) return { error: "Senha atual incorreta." };

  await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data.newPassword) },
  });

  return { success: "Senha alterada com sucesso." };
}
