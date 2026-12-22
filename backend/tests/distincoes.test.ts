import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Sala from "../src/models/Sala.js";
import Ponto from "../src/models/Ponto.js";
import Percurso from "../src/models/Percurso.js";
import Desafio from "../src/models/Desafio.js";
import Distincao from "../src/models/Distincao.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Inicia a visita e devolve o cookie (ex.: "visita=...")
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

function criarPonto(titulo: string, sala: string, publicado = true) {
  return Ponto.create({
    titulo,
    descricao: "Peça da coleção do museu, com mais de 500 anos.",
    categoria: "armas-brancas",
    sala,
    publicado,
  });
}

function criarDesafio(ponto: string, publicado = true) {
  return Desafio.create({
    ponto,
    pergunta: "Em que período foi mais usada?",
    opcoes: ["Séculos X a XII", "Séculos XIV a XVI"],
    indiceCorreto: 1,
    pontuacao: 10,
    publicado,
  });
}

function criarPercurso(nome: string, pontos: string[], publicado = true) {
  return Percurso.create({ nome, descricao: "Percurso de teste do museu.", duracaoMin: 20, pontos, publicado });
}

// Percurso publicado com 2 pontos (espada e elmo) e 1 desafio (na espada)
async function criarDados() {
  const sala = await Sala.create({
    nome: "Sala 1 · Idade Média",
    descricao: "Espadas, machados e armas de haste dos séculos XI a XV.",
    piso: 0,
    publicado: true,
  });
  const espada = await criarPonto("Espada longa", sala.id);
  const elmo = await criarPonto("Elmo de cavaleiro", sala.id);
  const desafio = await criarDesafio(espada.id);
  const percurso = await criarPercurso("Cavaleiros medievais", [espada.id, elmo.id]);
  return { sala, espada, elmo, desafio, percurso };
}

function marcar(cookie: string, ponto: string) {
  return request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto });
}

function responder(cookie: string, desafio: string, opcao = 1) {
  return request(app).post("/api/respostas").set("Cookie", cookie).send({ desafio, opcao });
}

function verDistincoes(cookie: string) {
  return request(app).get("/api/distincoes").set("Cookie", cookie);
}

describe("Atribuir distinção ao concluir um percurso", () => {
  it("a última ação é uma resposta: a distinção vem no POST /api/respostas", async () => {
    const { espada, elmo, desafio, percurso } = await criarDados();
    const cookie = await iniciarVisita();

    const visita1 = await marcar(cookie, espada.id);
    const visita2 = await marcar(cookie, elmo.id);
    const resposta = await responder(cookie, desafio.id);

    // Com os pontos todos vistos ainda falta o desafio
    expect(visita1.body.distincoes).toEqual([]);
    expect(visita2.body.distincoes).toEqual([]);
    expect(resposta.status).toBe(201);
    expect(resposta.body.distincoes).toHaveLength(1);
    expect(resposta.body.distincoes[0].percurso).toEqual({ _id: percurso.id, nome: "Cavaleiros medievais" });
  });

  it("a última ação é uma visita: a distinção vem no POST /api/visitas", async () => {
    const { espada, elmo, desafio, percurso } = await criarDados();
    const cookie = await iniciarVisita();

    await marcar(cookie, espada.id);
    const resposta = await responder(cookie, desafio.id);
    const visita = await marcar(cookie, elmo.id);

    expect(resposta.body.distincoes).toEqual([]);
    expect(visita.status).toBe(201);
    expect(visita.body.distincoes).toHaveLength(1);
    expect(visita.body.distincoes[0].percurso._id).toBe(percurso.id);
  });

  it("uma resposta errada também conta como desafio respondido", async () => {
    const { espada, elmo, desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await marcar(cookie, espada.id);
    await marcar(cookie, elmo.id);

    const res = await responder(cookie, desafio.id, 0);

    expect(res.body.resposta.correta).toBe(false);
    expect(res.body.distincoes).toHaveLength(1);
  });

  it("percurso sem desafios: basta ver todos os pontos", async () => {
    const { elmo } = await criarDados();
    await criarPercurso("Só o elmo", [elmo.id]);
    const cookie = await iniciarVisita();

    const res = await marcar(cookie, elmo.id);

    expect(res.body.distincoes).toHaveLength(1);
    expect(res.body.distincoes[0].percurso.nome).toBe("Só o elmo");
  });

  it("o mesmo ponto pode completar dois percursos: ganha as duas distinções", async () => {
    const { elmo } = await criarDados();
    await criarPercurso("Armaduras", [elmo.id]);
    await criarPercurso("Visita rápida", [elmo.id]);
    const cookie = await iniciarVisita();

    const res = await marcar(cookie, elmo.id);

    const nomes = res.body.distincoes.map((d: { percurso: { nome: string } }) => d.percurso.nome);
    expect(nomes).toEqual(["Armaduras", "Visita rápida"]);
  });

  it("não conta o que o visitante não vê: pontos e desafios em rascunho", async () => {
    const { sala, elmo } = await criarDados();
    const rascunho = await criarPonto("Maça de armas", sala.id, false);
    await criarDesafio(elmo.id, false);
    await criarPercurso("Com rascunhos", [elmo.id, rascunho.id]);
    const cookie = await iniciarVisita();

    const res = await marcar(cookie, elmo.id);

    expect(res.body.distincoes).toHaveLength(1);
  });

  it("percurso em rascunho não dá distinção", async () => {
    const { elmo } = await criarDados();
    await criarPercurso("Rascunho", [elmo.id], false);
    const cookie = await iniciarVisita();

    const res = await marcar(cookie, elmo.id);

    expect(res.body.distincoes).toEqual([]);
    expect(await Distincao.countDocuments()).toBe(0);
  });
});

describe("Distinção atribuída uma só vez", () => {
  it("repetir a visita (200) ou a resposta (409) não dá outra distinção", async () => {
    const { espada, elmo, desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await marcar(cookie, espada.id);
    await marcar(cookie, elmo.id);
    await responder(cookie, desafio.id);

    const visita = await marcar(cookie, elmo.id);
    const resposta = await responder(cookie, desafio.id);

    expect(visita.status).toBe(200);
    expect(visita.body.distincoes).toEqual([]);
    expect(resposta.status).toBe(409);
    expect(resposta.body.distincoes).toEqual([]);
    expect(await Distincao.countDocuments()).toBe(1);
  });

  it("vários pedidos ao mesmo tempo: o índice único deixa só 1 distinção", async () => {
    const { espada, elmo, desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await marcar(cookie, espada.id);
    await responder(cookie, desafio.id);
    await Distincao.init(); // garante que o índice único já existe

    const pedidos = Array.from({ length: 5 }, () => marcar(cookie, elmo.id));
    const respostas = await Promise.all(pedidos);

    const novas = respostas.flatMap((r) => r.body.distincoes);
    expect(novas).toHaveLength(1);
    expect(await Distincao.countDocuments()).toBe(1);
  });

  it("última visita e última resposta ao mesmo tempo: ganha a distinção uma vez", async () => {
    const { espada, elmo, desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await marcar(cookie, espada.id);
    await Distincao.init();

    const [visita, resposta] = await Promise.all([marcar(cookie, elmo.id), responder(cookie, desafio.id)]);

    expect([...visita.body.distincoes, ...resposta.body.distincoes]).toHaveLength(1);
    expect(await Distincao.countDocuments()).toBe(1);
  });

  it("o índice único (sessao, percurso) existe na coleção distincoes", async () => {
    await Distincao.init();
    const indices = await Distincao.collection.indexes();
    const unico = indices.find((i) => i.key.sessao === 1 && i.key.percurso === 1);
    expect(unico?.unique).toBe(true);
  });

  it("um desafio novo depois de concluir não tira a distinção", async () => {
    const { espada, elmo, desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await marcar(cookie, espada.id);
    await marcar(cookie, elmo.id);
    await responder(cookie, desafio.id);

    const novo = await criarDesafio(elmo.id);
    const res = await responder(cookie, novo.id);

    expect(res.body.distincoes).toEqual([]);
    expect((await verDistincoes(cookie)).body.total).toBe(1);
  });
});

describe("Ver distinções (GET /api/distincoes)", () => {
  it("cada visita só vê as suas", async () => {
    const { elmo } = await criarDados();
    const percurso = await criarPercurso("Só o elmo", [elmo.id]);
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    await marcar(visitaA, elmo.id);

    const a = await verDistincoes(visitaA);
    const b = await verDistincoes(visitaB);

    expect(a.status).toBe(200);
    expect(a.body.total).toBe(1);
    expect(a.body.distincoes[0].percurso).toEqual({ _id: percurso.id, nome: "Só o elmo" });
    expect(a.body.distincoes[0].data).toBeDefined();
    expect(b.body).toEqual({ distincoes: [], total: 0 });
  });

  it("sem visita iniciada: 401", async () => {
    const res = await request(app).get("/api/distincoes");
    expect(res.status).toBe(401);
  });

  it("o visitante não consegue criar uma distinção: não há POST", async () => {
    const { percurso } = await criarDados();
    const cookie = await iniciarVisita();

    const res = await request(app).post("/api/distincoes").set("Cookie", cookie).send({ percurso: percurso.id });

    expect(res.status).toBe(404);
    expect(await Distincao.countDocuments()).toBe(0);
  });
});

describe("Progresso com desafios (GET /api/visitas/progresso)", () => {
  it("só fica concluído com os pontos vistos e os desafios respondidos", async () => {
    const { espada, elmo, desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await marcar(cookie, espada.id);
    await marcar(cookie, elmo.id);

    const antes = await request(app).get("/api/visitas/progresso").set("Cookie", cookie);
    await responder(cookie, desafio.id);
    const depois = await request(app).get("/api/visitas/progresso").set("Cookie", cookie);

    expect(antes.body.progresso[0]).toMatchObject({
      vistos: 2,
      percentagem: 100,
      totalDesafios: 1,
      desafiosRespondidos: 0,
      concluido: false,
    });
    expect(depois.body.progresso[0]).toMatchObject({ desafiosRespondidos: 1, concluido: true });
  });
});

describe("Remover percurso (DELETE /api/percursos/:id)", () => {
  it("já concluído por um visitante: 409 e não apaga", async () => {
    const { elmo } = await criarDados();
    const percurso = await criarPercurso("Só o elmo", [elmo.id]);
    await marcar(await iniciarVisita(), elmo.id);
    await criarUser("gestor1", "ativa", "gestor");
    const gestor = await fazerLogin("gestor1");

    const res = await request(app).delete(`/api/percursos/${percurso.id}`).set("Cookie", gestor);

    expect(res.status).toBe(409);
    expect(res.body.erro).toBe("Não é possível remover um percurso que já foi concluído por visitantes. Despublica-o.");
    expect(await Percurso.exists({ _id: percurso.id })).not.toBeNull();
  });
});