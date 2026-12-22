import { describe, it, expect } from "vitest";
import request from "supertest";
import Ponto from "../src/models/Ponto.js";
import app from "../src/app.js";
import Sala from "../src/models/Sala.js";
import { criarUser, fazerLogin } from "./helpers.js";

const DADOS = {
  nome: "Sala 2 · Armaduras",
  descricao: "Elmos, couraças e armaduras completas dos séculos XV e XVI.",
  piso: 1,
  imagem: { url: "/uploads/armaduras.jpg", creditos: "Foto de Ana Silva" },
};

// Cria a conta, faz login e devolve o cookie
async function entrar(perfil: "utilizador" | "gestor" | "admin") {
  await criarUser(perfil, "ativa", perfil);
  return fazerLogin(perfil);
}

describe("API das salas", () => {
  it("visitante só vê salas publicadas", async () => {
    await Sala.create({ ...DADOS, publicado: true });
    await Sala.create({ ...DADOS, nome: "Rascunho", publicado: false });

    const res = await request(app).get("/api/salas");

    expect(res.status).toBe(200);
    expect(res.body.salas).toHaveLength(1);
  });

  it("com sessão vê também os rascunhos", async () => {
    await Sala.create({ ...DADOS, publicado: true });
    await Sala.create({ ...DADOS, nome: "Rascunho", publicado: false });
    const cookie = await entrar("utilizador");

    const res = await request(app).get("/api/salas").set("Cookie", cookie);

    expect(res.body.salas).toHaveLength(2);
  });

  it("rascunho dá 404 ao visitante", async () => {
    const sala = await Sala.create(DADOS);

    const res = await request(app).get(`/api/salas/${sala.id}`);

    expect(res.status).toBe(404);
  });

  it("id inválido dá 404", async () => {
    const res = await request(app).get("/api/salas/abc");

    expect(res.status).toBe(404);
  });

  it("criar sem sessão: 401", async () => {
    const res = await request(app).post("/api/salas").send(DADOS);

    expect(res.status).toBe(401);
  });

  it("utilizador cria sala: 201 e fica em rascunho, mesmo que mande publicado", async () => {
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/salas")
      .set("Cookie", cookie)
      .send({ ...DADOS, publicado: true });

    expect(res.status).toBe(201);
    expect(res.body.sala.publicado).toBe(false);
  });

  it("criar com dados inválidos: 400 com os campos errados", async () => {
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/salas")
      .set("Cookie", cookie)
      .send({ nome: "", descricao: "curta", piso: 1.5, imagem: { url: "javascript:alert(1)" } });

    expect(res.status).toBe(400);
    const campos = res.body.erros.map((e: { campo: string }) => e.campo);
    expect(campos).toEqual(expect.arrayContaining(["nome", "descricao", "piso", "imagem.url"]));
  });

  it("utilizador edita rascunho: 200", async () => {
    const sala = await Sala.create(DADOS);
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .put(`/api/salas/${sala.id}`)
      .set("Cookie", cookie)
      .send({ ...DADOS, piso: 0 });

    expect(res.status).toBe(200);
    expect(res.body.sala.piso).toBe(0);
  });

  it("utilizador não edita sala publicada: 403", async () => {
    const sala = await Sala.create({ ...DADOS, publicado: true });
    const cookie = await entrar("utilizador");

    const res = await request(app).put(`/api/salas/${sala.id}`).set("Cookie", cookie).send(DADOS);

    expect(res.status).toBe(403);
  });

  it("utilizador não publica: 403", async () => {
    const sala = await Sala.create(DADOS);
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .patch(`/api/salas/${sala.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: true });

    expect(res.status).toBe(403);
  });

  it("gestor publica: 200 e o visitante passa a ver", async () => {
    const sala = await Sala.create(DADOS);
    const cookie = await entrar("gestor");

    const res = await request(app)
      .patch(`/api/salas/${sala.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: true });

    expect(res.status).toBe(200);
    const publica = await request(app).get(`/api/salas/${sala.id}`);
    expect(publica.status).toBe(200);
  });

  it("utilizador não remove: 403", async () => {
    const sala = await Sala.create(DADOS);
    const cookie = await entrar("utilizador");

    const res = await request(app).delete(`/api/salas/${sala.id}`).set("Cookie", cookie);

    expect(res.status).toBe(403);
    expect(await Sala.countDocuments()).toBe(1);
  });

  it("gestor remove sala sem pontos: 204", async () => {
    const sala = await Sala.create(DADOS);
    const cookie = await entrar("gestor");

    const res = await request(app).delete(`/api/salas/${sala.id}`).set("Cookie", cookie);

    expect(res.status).toBe(204);
    expect(await Sala.countDocuments()).toBe(0);
  });

   it("remover sala com pontos: 409 e a sala fica", async () => {
    const sala = await Sala.create(DADOS);
    await Ponto.create({
      titulo: "Elmo",
      descricao: "Elmo de ferro do século XV.",
      categoria: "armaduras",
      sala: sala._id,
    });
    const cookie = await entrar("admin");

    const res = await request(app).delete(`/api/salas/${sala.id}`).set("Cookie", cookie);

    expect(res.status).toBe(409);
    expect(await Sala.countDocuments()).toBe(1);
  });
    it("imagem sem fonte e licença: 400 em imagem.creditos (RNF14)", async () => {
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/salas")
      .set("Cookie", cookie)
      .send({ ...DADOS, imagem: { url: "/uploads/armaduras.jpg", creditos: "" } });

    expect(res.status).toBe(400);
    expect(res.body.erros).toContainEqual({
      campo: "imagem.creditos",
      mensagem: "Indica a fonte e a licença da imagem.",
    });
  });

  it("a lista traz o nº de pontos de cada sala", async () => {
    const comPontos = await Sala.create({ ...DADOS, piso: 0 });
    await Sala.create({ ...DADOS, nome: "Sala vazia", piso: 1 });
    const ponto = { descricao: "Peça do século XV.", categoria: "armaduras" as const, sala: comPontos._id };
    await Ponto.create({ ...ponto, titulo: "Elmo" });
    await Ponto.create({ ...ponto, titulo: "Couraça" });
    const cookie = await entrar("utilizador");

    const res = await request(app).get("/api/salas").set("Cookie", cookie);

    // Sem sort: por piso, a sala do piso 0 vem primeiro
    expect(res.body.salas.map((s: { totalPontos: number }) => s.totalPontos)).toEqual([2, 0]);
  });

  it("visitante só conta os pontos publicados", async () => {
    const sala = await Sala.create({ ...DADOS, publicado: true });
    const ponto = { descricao: "Peça do século XV.", categoria: "armaduras" as const, sala: sala._id };
    await Ponto.create({ ...ponto, titulo: "Elmo", publicado: true });
    await Ponto.create({ ...ponto, titulo: "Rascunho", publicado: false });

    const res = await request(app).get("/api/salas");

    expect(res.body.salas[0].totalPontos).toBe(1);
  });

  it("com sessão, pontosPublicados não conta os rascunhos", async () => {
    const sala = await Sala.create({ ...DADOS, publicado: true });
    const ponto = { descricao: "Peça do século XV.", categoria: "armaduras" as const, sala: sala._id };
    await Ponto.create({ ...ponto, titulo: "Elmo", publicado: true });
    await Ponto.create({ ...ponto, titulo: "Rascunho", publicado: false });
    const cookie = await entrar("gestor");

    const res = await request(app).get("/api/salas").set("Cookie", cookie);

    expect(res.body.salas[0].totalPontos).toBe(2);
    expect(res.body.salas[0].pontosPublicados).toBe(1);
  });
});