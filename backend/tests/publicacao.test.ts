import { describe, it, expect } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import Ponto from "../src/models/Ponto.js";
import Sala from "../src/models/Sala.js";
import User from "../src/models/User.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Cria uma sala (publicada por defeito)
async function criarSala(nome: string, publicado = true) {
  return Sala.create({ nome, descricao: "Descrição da sala de teste.", piso: 0, publicado });
}

// Cria um ponto na sala indicada (publicado por defeito)
async function criarPonto(titulo: string, salaId: string, publicado = true) {
  return Ponto.create({
    titulo,
    descricao: `Descrição da peça ${titulo}, com texto suficiente.`,
    categoria: "armas-brancas",
    sala: salaId,
    publicado,
  });
}

// Cria a conta, faz login e devolve o cookie
async function entrar(perfil: "utilizador" | "gestor" | "admin") {
  await criarUser(perfil, "ativa", perfil);
  return fazerLogin(perfil);
}

// Títulos/nomes de uma listagem, para comparar mais facilmente
const titulos = (pontos: { titulo: string }[]) => pontos.map((p) => p.titulo);
const nomes = (salas: { nome: string }[]) => salas.map((s) => s.nome);

describe("Conteúdos publicados: o visitante só vê o que está publicado", () => {
  // Matriz de permissões: "Ver conteúdos em rascunho" é Sim para Utilizador, Gestor e Admin
  it.each(["utilizador", "gestor", "admin"] as const)("%s vê a sala e o ponto em rascunho", async (perfil) => {
    const sala = await criarSala("Rascunho", false);
    const ponto = await criarPonto("Espada", sala.id, false);
    const cookie = await entrar(perfil);

    const resSala = await request(app).get(`/api/salas/${sala.id}`).set("Cookie", cookie);
    const resPonto = await request(app).get(`/api/pontos/${ponto.id}`).set("Cookie", cookie);

    expect(resSala.status).toBe(200);
    expect(resPonto.status).toBe(200);
  });

  it("rascunho e id inexistente dão a mesma resposta (não revela que o rascunho existe)", async () => {
    const sala = await criarSala("Rascunho", false);
    const ponto = await criarPonto("Espada", sala.id, false);
    const idQueNaoExiste = "507f1f77bcf86cd799439011";

    const salaRascunho = await request(app).get(`/api/salas/${sala.id}`);
    const salaInexistente = await request(app).get(`/api/salas/${idQueNaoExiste}`);
    const pontoRascunho = await request(app).get(`/api/pontos/${ponto.id}`);
    const pontoInexistente = await request(app).get(`/api/pontos/${idQueNaoExiste}`);

    expect(salaRascunho.status).toBe(404);
    expect(salaRascunho.body).toEqual(salaInexistente.body);
    expect(pontoRascunho.status).toBe(404);
    expect(pontoRascunho.body).toEqual(pontoInexistente.body);
  });
  
  it("a página do ponto diz se a sala está publicada (o guia usa-o para esconder rascunhos)", async () => {
    const salaPublicada = await criarSala("Pública");
    const salaRascunho = await criarSala("Rascunho", false);
    const pontoVisivel = await criarPonto("Espada", salaPublicada.id);
    const pontoEscondido = await criarPonto("Elmo", salaRascunho.id);
    const cookie = await entrar("gestor");

    const visivel = await request(app).get(`/api/pontos/${pontoVisivel.id}`).set("Cookie", cookie);
    const escondido = await request(app).get(`/api/pontos/${pontoEscondido.id}`).set("Cookie", cookie);

    expect(visivel.body.ponto.sala).toMatchObject({ nome: "Pública", publicado: true });
    expect(escondido.body.ponto.sala).toMatchObject({ nome: "Rascunho", publicado: false });
  });

  it("salas: o visitante não vê rascunhos, mesmo com publicado=false", async () => {
    await criarSala("Rascunho", false);

    const res = await request(app).get("/api/salas?publicado=false");

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it("o total e as páginas do visitante só contam o que está publicado", async () => {
    const sala = await criarSala("Sala pública");
    await criarSala("Sala rascunho", false);
    for (const titulo of ["Arco", "Besta", "Elmo"]) await criarPonto(titulo, sala.id);
    for (const titulo of ["Lança", "Maça"]) await criarPonto(titulo, sala.id, false);

    const salas = await request(app).get("/api/salas?limit=1");
    const pontos = await request(app).get("/api/pontos?limit=2&page=2");

    expect(salas.body).toMatchObject({ total: 1, totalPaginas: 1 });
    expect(pontos.body).toMatchObject({ total: 3, totalPaginas: 2 });
    expect(titulos(pontos.body.pontos)).toEqual(["Elmo"]);
  });

  it("a pesquisa do visitante não encontra rascunhos", async () => {
    await Ponto.init(); // garante o índice de texto
    const salaPublica = await criarSala("Armaduras");
    await criarSala("Armaduras secretas", false);
    await criarPonto("Espada longa", salaPublica.id);
    await criarPonto("Espada curta", salaPublica.id, false);

    const salas = await request(app).get("/api/salas?q=armaduras");
    const pontos = await request(app).get("/api/pontos?q=espada");

    expect(nomes(salas.body.salas)).toEqual(["Armaduras"]);
    expect(titulos(pontos.body.pontos)).toEqual(["Espada longa"]);
  });

  it("gestor despublica um ponto: o visitante deixa de o ver na lista e na página", async () => {
    const sala = await criarSala("Sala 1");
    const ponto = await criarPonto("Espada", sala.id);
    const cookie = await entrar("gestor");

    const res = await request(app)
      .patch(`/api/pontos/${ponto.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: false });

    expect(res.status).toBe(200);
    expect((await request(app).get(`/api/pontos/${ponto.id}`)).status).toBe(404);
    expect((await request(app).get("/api/pontos")).body.total).toBe(0);
  });

  it("gestor despublica a sala: os pontos publicados dela também desaparecem", async () => {
    const sala = await criarSala("Sala 1");
    const ponto = await criarPonto("Espada", sala.id);
    const cookie = await entrar("gestor");

    await request(app).patch(`/api/salas/${sala.id}/publicacao`).set("Cookie", cookie).send({ publicado: false });

    expect((await request(app).get(`/api/salas/${sala.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/pontos/${ponto.id}`)).status).toBe(404);
    expect((await request(app).get("/api/pontos")).body.total).toBe(0);
  });

  it("utilizador não despublica: 403 e o visitante continua a ver", async () => {
    const sala = await criarSala("Sala 1");
    const ponto = await criarPonto("Espada", sala.id);
    const cookie = await entrar("utilizador");

    const resSala = await request(app)
      .patch(`/api/salas/${sala.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: false });
    const resPonto = await request(app)
      .patch(`/api/pontos/${ponto.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: false });

    expect(resSala.status).toBe(403);
    expect(resPonto.status).toBe(403);
    expect((await request(app).get(`/api/pontos/${ponto.id}`)).status).toBe(200);
  });

  it("cookie falso numa rota pública: responde como visitante (200, sem rascunhos)", async () => {
    const sala = await criarSala("Sala 1");
    await criarPonto("Espada", sala.id);
    await criarPonto("Rascunho", sala.id, false);
    const user = await criarUser("ana");
    const falso = jwt.sign({ id: user.id, tokenVersion: 0 }, "segredo-errado");

    const res = await request(app).get("/api/pontos").set("Cookie", `token=${falso}`);

    expect(res.status).toBe(200);
    expect(titulos(res.body.pontos)).toEqual(["Espada"]);
  });

  it("conta desativada com o cookie antigo: deixa de ver rascunhos", async () => {
    const sala = await criarSala("Rascunho", false);
    const cookie = await entrar("utilizador");
    await User.updateOne({ username: "utilizador" }, { estado: "desativada" });

    const res = await request(app).get(`/api/salas/${sala.id}`).set("Cookie", cookie);

    expect(res.status).toBe(404);
  });
});