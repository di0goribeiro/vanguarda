import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { PASSWORD, criarUser, fazerLogin } from "./helpers.js";

const NOVA = "NovaPassword456";

describe("Alterar password (PUT /api/me/password)", () => {
  it("password alterada: 200 e a sessão atual termina", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");

    const res = await request(app)
      .put("/api/me/password")
      .set("Cookie", cookie)
      .send({ passwordAtual: PASSWORD, passwordNova: NOVA });

    expect(res.status).toBe(200);
    expect(res.body.mensagem).toBe("Password alterada. Faz login novamente.");

    // O token antigo deixou de servir
    const me = await request(app).get("/api/me").set("Cookie", cookie);
    expect(me.status).toBe(401);
  });

  it("depois de alterar: a nova entra e a antiga não", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");
    await request(app)
      .put("/api/me/password")
      .set("Cookie", cookie)
      .send({ passwordAtual: PASSWORD, passwordNova: NOVA });

    const antiga = await request(app).post("/api/auth/login").send({ username: "ana", password: PASSWORD });
    const nova = await request(app).post("/api/auth/login").send({ username: "ana", password: NOVA });

    expect(antiga.status).toBe(401);
    expect(nova.status).toBe(200);
  });

  it("password atual errada: 400 e a password não muda", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");

    const res = await request(app)
      .put("/api/me/password")
      .set("Cookie", cookie)
      .send({ passwordAtual: "Errada12345", passwordNova: NOVA });

    expect(res.status).toBe(400);
    expect(res.body.erro).toBe("A password atual está errada.");

    // A sessão continua válida
    const me = await request(app).get("/api/me").set("Cookie", cookie);
    expect(me.status).toBe(200);
  });

  it.each([
    ["sem números", "SoLetrasAqui"],
    ["sem letras", "1234567890"],
    ["curta", "Ab1"],
  ])("nova password %s: 400 no campo passwordNova", async (_caso, passwordNova) => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");

    const res = await request(app)
      .put("/api/me/password")
      .set("Cookie", cookie)
      .send({ passwordAtual: PASSWORD, passwordNova });

    expect(res.status).toBe(400);
    const campos = res.body.erros.map((e: { campo: string }) => e.campo);
    expect(campos).toContain("passwordNova");
  });

  it("sem sessão: 401", async () => {
    const res = await request(app)
      .put("/api/me/password")
      .send({ passwordAtual: PASSWORD, passwordNova: NOVA });

    expect(res.status).toBe(401);
  });
});

describe("Regras da password no registo", () => {
  it("password sem números: 400", async () => {
    const res = await request(app).post("/api/auth/register").send({
      nome: "Ana",
      username: "ana",
      email: "ana@teste.pt",
      password: "SoLetrasAqui",
    });

    expect(res.status).toBe(400);
    expect(res.body.erros).toContainEqual({
      campo: "password",
      mensagem: "A password tem de ter pelo menos um número.",
    });
  });
});