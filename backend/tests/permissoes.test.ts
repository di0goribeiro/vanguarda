import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";
import { criarUser, fazerLogin } from "./helpers.js";

describe("Gestão de contas: só o Administrador (403)", () => {
  it("utilizador não pode listar contas: 403", async () => {
    await criarUser("ana", "ativa", "utilizador");
    const cookie = await fazerLogin("ana");

    const res = await request(app).get("/api/users").set("Cookie", cookie);

    expect(res.status).toBe(403);
    expect(res.body.erro).toBe("Não tens permissão para esta operação.");
  });

  it("gestor não pode listar contas: 403", async () => {
    await criarUser("gil", "ativa", "gestor");
    const cookie = await fazerLogin("gil");

    const res = await request(app).get("/api/users").set("Cookie", cookie);

    expect(res.status).toBe(403);
  });

  it("admin pode listar contas: 200", async () => {
    await criarUser("adm", "ativa", "admin");
    const cookie = await fazerLogin("adm");

    const res = await request(app).get("/api/users").set("Cookie", cookie);

    expect(res.status).toBe(200);
  });

  it("gestor não pode aprovar contas: 403 e a conta fica pendente", async () => {
    await criarUser("gil", "ativa", "gestor");
    const pendente = await criarUser("rui", "pendente");
    const cookie = await fazerLogin("gil");

    const res = await request(app)
      .patch(`/api/users/${pendente.id}/aprovar`)
      .set("Cookie", cookie);

    expect(res.status).toBe(403);
    const naBD = await User.findById(pendente.id);
    expect(naBD?.estado).toBe("pendente");
  });

  it("admin aprova a conta e o utilizador já consegue entrar", async () => {
    await criarUser("adm", "ativa", "admin");
    const pendente = await criarUser("rui", "pendente");
    const cookie = await fazerLogin("adm");

    const res = await request(app)
      .patch(`/api/users/${pendente.id}/aprovar`)
      .set("Cookie", cookie);
    expect(res.status).toBe(200);

    const login = await request(app)
      .post("/api/auth/login")
      .send({ username: "rui", password: "Password123" });
    expect(login.status).toBe(200);
  });

  it("registo ignora perfil e estado enviados pelo cliente", async () => {
    const res = await request(app).post("/api/auth/register").send({
      nome: "Intruso",
      username: "intruso",
      email: "intruso@teste.pt",
      password: "Password123",
      perfil: "admin",
      estado: "ativa",
    });

    expect(res.status).toBe(201);
    const naBD = await User.findOne({ username: "intruso" });
    expect(naBD?.perfil).toBe("utilizador");
    expect(naBD?.estado).toBe("pendente");
  });
});