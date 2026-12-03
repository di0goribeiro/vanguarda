import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { PASSWORD, criarUser } from "./helpers.js";

describe("Limite de tentativas de login (429)", () => {
  it("6.ª tentativa falhada no mesmo minuto: 429", async () => {
    await criarUser("ana");

    // 5 tentativas falhadas: ainda dão 401
    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ username: "ana", password: "Errada12345" });
      expect(res.status).toBe(401);
    }

    // 6.ª tentativa: bloqueada, mesmo com a password certa
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "ana", password: PASSWORD });

    expect(res.status).toBe(429);
    expect(res.body.erro).toBe("Demasiadas tentativas. Tenta daqui a 1 minuto.");
  });
});