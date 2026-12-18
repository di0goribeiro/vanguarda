import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Ponto from "../src/models/Ponto.js";
import Sala from "../src/models/Sala.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Layout por defeito de um ponto novo
const POR_DEFEITO = {
  modelo: "destaque",
  seccoes: [
    { tipo: "descricao", visivel: true },
    { tipo: "galeria", visivel: true },
    { tipo: "video", visivel: true },
    { tipo: "documentos", visivel: true },
  ],
};

// Layout novo: lado a lado, documentos antes da galeria e vídeo oculto
const NOVO = {
  modelo: "lado-a-lado",
  seccoes: [
    { tipo: "descricao", visivel: true },
    { tipo: "documentos", visivel: true },
    { tipo: "galeria", visivel: true },
    { tipo: "video", visivel: false },
  ],
};

// Cria um ponto (publicado por defeito) numa sala publicada
async function criarPonto(publicado = true) {
  const sala = await Sala.create({
    nome: "Sala 1 · Idade Média",
    descricao: "Espadas, machados e armas de haste dos séculos XI a XV.",
    piso: 0,
    publicado: true,
  });
  return Ponto.create({
    titulo: "Espada longa",
    descricao: "Espada de lâmina reta e dois gumes, com punho comprido para ser usada a duas mãos.",
    categoria: "armas-brancas",
    sala: sala.id,
    publicado,
  });
}

// Cria a conta, faz login e devolve o cookie
async function entrar(perfil: "utilizador" | "gestor" | "admin") {
  await criarUser(perfil, "ativa", perfil);
  return fazerLogin(perfil);
}

describe("API dos layouts", () => {
  it("um ponto novo tem o layout por defeito, igual no rascunho e no publicado", async () => {
    const ponto = await criarPonto();
    const cookie = await entrar("utilizador");

    const res = await request(app).get(`/api/pontos/${ponto.id}/layout`).set("Cookie", cookie);

    expect(res.status).toBe(200);
    expect(res.body.layoutRascunho).toEqual(POR_DEFEITO);
    expect(res.body.layoutPublicado).toEqual(POR_DEFEITO);
    expect(res.body.porPublicar).toBe(false);
  });

  it("o visitante recebe só o layout publicado, no ponto e na listagem", async () => {
    const ponto = await criarPonto();

    const umPonto = await request(app).get(`/api/pontos/${ponto.id}`);
    const lista = await request(app).get("/api/pontos");

    expect(umPonto.body.ponto.layoutPublicado).toEqual(POR_DEFEITO);
    expect(umPonto.body.ponto).not.toHaveProperty("layoutRascunho");
    expect(lista.body.pontos[0]).not.toHaveProperty("layoutRascunho");
  });

  it("guardar o rascunho não muda o que o visitante vê", async () => {
    const ponto = await criarPonto();
    const cookie = await entrar("utilizador");

    const res = await request(app).put(`/api/pontos/${ponto.id}/layout`).set("Cookie", cookie).send(NOVO);
    const visitante = await request(app).get(`/api/pontos/${ponto.id}`);

    expect(res.status).toBe(200);
    expect(res.body.layoutRascunho).toEqual(NOVO); // a ordem das secções fica guardada
    expect(res.body.layoutPublicado).toEqual(POR_DEFEITO);
    expect(res.body.porPublicar).toBe(true);
    expect(visitante.body.ponto.layoutPublicado).toEqual(POR_DEFEITO);
  });

  it("o Utilizador não publica o layout (403)", async () => {
    const ponto = await criarPonto();
    const cookie = await entrar("utilizador");

    const res = await request(app).post(`/api/pontos/${ponto.id}/layout/publicar`).set("Cookie", cookie);

    expect(res.status).toBe(403);
  });

  it.each(["gestor", "admin"] as const)("o %s publica o layout e o visitante passa a vê-lo", async (perfil) => {
    const ponto = await criarPonto();
    const cookie = await entrar(perfil);
    await request(app).put(`/api/pontos/${ponto.id}/layout`).set("Cookie", cookie).send(NOVO);

    const res = await request(app).post(`/api/pontos/${ponto.id}/layout/publicar`).set("Cookie", cookie);
    const visitante = await request(app).get(`/api/pontos/${ponto.id}`);

    expect(res.status).toBe(200);
    expect(res.body.layoutPublicado).toEqual(NOVO);
    expect(res.body.porPublicar).toBe(false);
    expect(visitante.body.ponto.layoutPublicado).toEqual(NOVO);
  });

  it.each([
    ["modelo desconhecido", { ...NOVO, modelo: "grelha" }, "modelo"],
    ["secção repetida", { ...NOVO, seccoes: [...NOVO.seccoes.slice(0, 3), { tipo: "galeria", visivel: true }] }, "seccoes"],
    ["falta uma secção", { ...NOVO, seccoes: NOVO.seccoes.slice(0, 3) }, "seccoes"],
    ["descrição oculta", { ...NOVO, seccoes: [{ tipo: "descricao", visivel: false }, ...NOVO.seccoes.slice(1)] }, "seccoes"],
    ["secção desconhecida", { ...NOVO, seccoes: [...NOVO.seccoes.slice(0, 3), { tipo: "mapa", visivel: true }] }, "seccoes.3.tipo"],
  ])("recusa %s (400)", async (_nome, corpo, campo) => {
    const ponto = await criarPonto();
    const cookie = await entrar("utilizador");

    const res = await request(app).put(`/api/pontos/${ponto.id}/layout`).set("Cookie", cookie).send(corpo);

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe(campo);
  });

  it("sem sessão não vê nem muda o layout (401)", async () => {
    const ponto = await criarPonto();

    const ver = await request(app).get(`/api/pontos/${ponto.id}/layout`);
    const guardar = await request(app).put(`/api/pontos/${ponto.id}/layout`).send(NOVO);
    const publicar = await request(app).post(`/api/pontos/${ponto.id}/layout/publicar`);

    expect([ver.status, guardar.status, publicar.status]).toEqual([401, 401, 401]);
  });

  it("ponto inexistente dá 404", async () => {
    const cookie = await entrar("gestor");

    const res = await request(app).put("/api/pontos/000000000000000000000000/layout").set("Cookie", cookie).send(NOVO);

    expect(res.status).toBe(404);
  });

  it("editar os dados do ponto não mexe nos layouts", async () => {
    const ponto = await criarPonto(false); // rascunho: o Utilizador pode editar
    const cookie = await entrar("utilizador");
    await request(app).put(`/api/pontos/${ponto.id}/layout`).set("Cookie", cookie).send(NOVO);

    await request(app)
      .put(`/api/pontos/${ponto.id}`)
      .set("Cookie", cookie)
      .send({
        titulo: "Espada longa (editada)",
        descricao: "Espada de lâmina reta e dois gumes, com punho comprido para ser usada a duas mãos.",
        categoria: "armas-brancas",
        sala: ponto.sala.toString(),
      });
    const res = await request(app).get(`/api/pontos/${ponto.id}/layout`).set("Cookie", cookie);

    expect(res.body.layoutRascunho).toEqual(NOVO);
    expect(res.body.layoutPublicado).toEqual(POR_DEFEITO);
  });

  it("o layout publicado não dá acesso a um ponto em rascunho (404 ao visitante)", async () => {
    const ponto = await criarPonto(false);
    const cookie = await entrar("gestor");
    await request(app).put(`/api/pontos/${ponto.id}/layout`).set("Cookie", cookie).send(NOVO);
    await request(app).post(`/api/pontos/${ponto.id}/layout/publicar`).set("Cookie", cookie);

    const res = await request(app).get(`/api/pontos/${ponto.id}`);

    expect(res.status).toBe(404);
  });
});