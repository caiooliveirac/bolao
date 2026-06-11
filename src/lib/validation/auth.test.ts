import { describe, expect, it } from "vitest";

import { loginSchema, registerSchema } from "./auth";

describe("schemas de auth", () => {
  it("normaliza email para minúsculas e sem espaços", () => {
    const r = registerSchema.parse({
      name: "Caio",
      email: "  Caio.Olive94@Gmail.com ",
      password: "12345678",
    });
    expect(r.email).toBe("caio.olive94@gmail.com");
  });

  it("rejeita senha com menos de 8 caracteres", () => {
    const r = registerSchema.safeParse({
      name: "Caio",
      email: "a@b.com",
      password: "1234567",
    });
    expect(r.success).toBe(false);
  });

  it("rejeita email inválido no login", () => {
    expect(loginSchema.safeParse({ email: "x", password: "y" }).success).toBe(
      false,
    );
  });

  it("rejeita nome vazio no cadastro", () => {
    const r = registerSchema.safeParse({
      name: " ",
      email: "a@b.com",
      password: "12345678",
    });
    expect(r.success).toBe(false);
  });
});
