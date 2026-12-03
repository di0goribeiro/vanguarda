import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";

describe("Validação de dados (400)", () => {
  it("registo com email e password inválidos: 400 com a lista de erros", async () => {
    const res = await request(app).post("/api/auth/register").send({
      nome: "Ana",
      username: "ana",
      email: "isto-nao-e-email",
      password: "123",
    });

    expect(res.status).toBe(400);
    expect(res.body.erro).toBe("Dados inválidos.");

    const campos = res.body.erros.map((e: { campo: string }) => e.campo);
    expect(campos).toContain("email");
    expect(campos).toContain("password");

    // Nada foi gravado
    expect(await User.countDocuments()).toBe(0);
  });

  it("login sem dados: 400", async () => {
    const res = await request(app).post("/api/auth/login").send({});

    expect(res.status).toBe(400);
    expect(res.body.erros.length).toBeGreaterThan(0);
  });

  it("login com objeto em vez de texto (injeção NoSQL): 400", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: { $gt: "" }, password: { $gt: "" } });

    expect(res.status).toBe(400);
  });
});