import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { PASSWORD, criarUser } from "./helpers.js";


describe("POST /api/auth/login", () => {
  it("conta ativa com dados certos: 200 e cookie httpOnly", async () => {
    await criarUser("ana", "ativa");

    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "ana", password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe("ana");
    expect(res.body.user.password).toBeUndefined();

    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toContain("token=");
    expect(cookie).toContain("HttpOnly");
  });

  it("password errada: 401", async () => {
    await criarUser("ana", "ativa");

    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "ana", password: "Errada12345" });

    expect(res.status).toBe(401);
    expect(res.body.erro).toBe("Username ou password errados.");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("username que não existe: 401 com a mesma mensagem", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "ninguem", password: PASSWORD });

    expect(res.status).toBe(401);
    expect(res.body.erro).toBe("Username ou password errados.");
  });

  it("conta pendente: 403 e sem cookie", async () => {
    await criarUser("rui", "pendente");

    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "rui", password: PASSWORD });

    expect(res.status).toBe(403);
    expect(res.body.erro).toBe("A conta aguarda aprovação do Administrador.");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("conta desativada: 403", async () => {
    await criarUser("eva", "desativada");

    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "eva", password: PASSWORD });

    expect(res.status).toBe(403);
    expect(res.body.erro).toBe("A conta está desativada.");
  });
});