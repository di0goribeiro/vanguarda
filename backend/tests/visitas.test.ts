import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Sala from "../src/models/Sala.js";
import Ponto from "../src/models/Ponto.js";
import Percurso from "../src/models/Percurso.js";
import Sessao from "../src/models/Sessao.js";
import Visita from "../src/models/Visita.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Inicia a visita e devolve o cookie (ex.: "visita=...")
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

// Uma sala publicada com 3 pontos publicados
async function criarDados() {
  const sala = await Sala.create({
    nome: "Sala 1 · Idade Média",
    descricao: "Espadas, machados e armas de haste dos séculos XI a XV.",
    piso: 0,
    publicado: true,
  });
  const base = { descricao: "Peça da coleção do museu, com mais de 500 anos.", sala: sala.id, publicado: true };
  const espada = await Ponto.create({ ...base, titulo: "Espada longa", categoria: "armas-brancas" });
  const elmo = await Ponto.create({ ...base, titulo: "Elmo de cavaleiro", categoria: "armaduras" });
  const arcabuz = await Ponto.create({ ...base, titulo: "Arcabuz", categoria: "armas-de-fogo" });
  return { sala, espada, elmo, arcabuz };
}

// Percurso publicado com os pontos indicados
async function criarPercurso(nome: string, pontos: string[], publicado = true) {
  return Percurso.create({
    nome,
    descricao: "Percurso de teste pela coleção do museu.",
    duracaoMin: 20,
    pontos,
    publicado,
  });
}

describe("Marcar ponto como visto (POST /api/visitas)", () => {
  it("marca o ponto: 201 e fica guardado com a sessão", async () => {
    const { espada } = await criarDados();
    const cookie = await iniciarVisita();

    const res = await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });

    expect(res.status).toBe(201);
    expect(res.body.mensagem).toBe("Ponto marcado como visto.");
    expect(res.body.visita.ponto).toBe(espada.id);
    const sessao = await Sessao.findOne();
    expect(res.body.visita.sessao).toBe(sessao?.id);
    expect(await Visita.countDocuments()).toBe(1);
  });

  it("marcar duas vezes não conta a dobrar: 200 e a mesma visita", async () => {
    const { espada } = await criarDados();
    const cookie = await iniciarVisita();

    const primeira = await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });
    const segunda = await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });

    expect(segunda.status).toBe(200);
    expect(segunda.body.mensagem).toBe("Este ponto já estava marcado como visto.");
    expect(segunda.body.visita._id).toBe(primeira.body.visita._id);
    expect(await Visita.countDocuments()).toBe(1);
  });

  it("vários pedidos ao mesmo tempo: o índice único deixa só 1 visita", async () => {
    const { espada } = await criarDados();
    const cookie = await iniciarVisita();
    await Visita.init(); // garante que o índice único já existe

    const pedidos = Array.from({ length: 5 }, () =>
      request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id })
    );
    const respostas = await Promise.all(pedidos);

    expect(respostas.filter((r) => r.status === 201)).toHaveLength(1);
    expect(respostas.filter((r) => r.status === 200)).toHaveLength(4);
    expect(await Visita.countDocuments()).toBe(1);
  });

  it("o mesmo ponto em visitas diferentes conta uma vez em cada", async () => {
    const { espada } = await criarDados();
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();

    const a = await request(app).post("/api/visitas").set("Cookie", visitaA).send({ ponto: espada.id });
    const b = await request(app).post("/api/visitas").set("Cookie", visitaB).send({ ponto: espada.id });

    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(await Visita.countDocuments()).toBe(2);
  });

  it("o índice único (sessao, ponto) existe na coleção visitas", async () => {
    await Visita.init();
    const indices = await Visita.collection.indexes();
    const unico = indices.find((i) => i.key.sessao === 1 && i.key.ponto === 1);
    expect(unico?.unique).toBe(true);
  });

  it("sem visita iniciada: 401", async () => {
    const { espada } = await criarDados();

    const res = await request(app).post("/api/visitas").send({ ponto: espada.id });

    expect(res.status).toBe(401);
    expect(res.body.erro).toBe("Visita não iniciada ou expirada. Inicia a visita.");
    expect(await Visita.countDocuments()).toBe(0);
  });

  it("visita expirada: 401", async () => {
    const { espada } = await criarDados();
    const cookie = await iniciarVisita();
    await Sessao.updateMany({}, { expiraEm: new Date(Date.now() - 1000) });

    const res = await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });

    expect(res.status).toBe(401);
  });

  it("login da equipa não serve como visita: 401", async () => {
    const { espada } = await criarDados();
    await criarUser("gestor1", "ativa", "gestor");
    const cookie = await fazerLogin("gestor1");

    const res = await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });

    expect(res.status).toBe(401);
  });

  it("id inválido ou em falta: 400", async () => {
    const cookie = await iniciarVisita();

    const invalido = await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: "abc" });
    const vazio = await request(app).post("/api/visitas").set("Cookie", cookie).send({});

    expect(invalido.status).toBe(400);
    expect(invalido.body.erros[0]).toEqual({ campo: "ponto", mensagem: "O ponto é inválido." });
    expect(vazio.status).toBe(400);
  });

  it("ponto inexistente, em rascunho ou de sala em rascunho: 404", async () => {
    const { sala } = await criarDados();
    const cookie = await iniciarVisita();
    const rascunho = await Ponto.create({
      titulo: "Besta",
      descricao: "Arma de arremesso com arco montado numa coronha.",
      categoria: "armas-de-arremesso",
      sala: sala.id,
    });
    const salaRascunho = await Sala.create({ nome: "Sala 9", descricao: "Sala ainda em preparação.", piso: 1 });
    const naSalaRascunho = await Ponto.create({
      titulo: "Maça de armas",
      descricao: "Arma de impacto com cabeça de ferro.",
      categoria: "armas-brancas",
      sala: salaRascunho.id,
      publicado: true,
    });

    for (const id of ["6763c0f1a2b3c4d5e6f70901", rascunho.id, naSalaRascunho.id]) {
      const res = await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: id });
      expect(res.status).toBe(404);
      expect(res.body.erro).toBe("Ponto não encontrado.");
    }
    expect(await Visita.countDocuments()).toBe(0);
  });
});

describe("Pontos vistos (GET /api/visitas)", () => {
  it("devolve só as visitas desta sessão", async () => {
    const { espada, elmo } = await criarDados();
    const minha = await iniciarVisita();
    const outra = await iniciarVisita();
    await request(app).post("/api/visitas").set("Cookie", minha).send({ ponto: espada.id });
    await request(app).post("/api/visitas").set("Cookie", minha).send({ ponto: elmo.id });
    await request(app).post("/api/visitas").set("Cookie", outra).send({ ponto: espada.id });

    const res = await request(app).get("/api/visitas").set("Cookie", minha);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    const pontos = res.body.visitas.map((v: { ponto: { _id: string } }) => v.ponto._id);
    expect(pontos.sort()).toEqual([espada.id, elmo.id].sort());
    // Título e sala do ponto, para o resumo da visita
    expect(res.body.visitas[0].ponto.titulo).toBeTruthy();
    expect(res.body.visitas[0].ponto.sala.nome).toBeTruthy();
  });

  it("sem visita iniciada: 401", async () => {
    const res = await request(app).get("/api/visitas");
    expect(res.status).toBe(401);
  });
});

describe("Progresso por percurso (GET /api/visitas/progresso)", () => {
  it("conta os pontos vistos de cada percurso", async () => {
    const { espada, elmo, arcabuz } = await criarDados();
    const medieval = await criarPercurso("Cavaleiros medievais", [espada.id, elmo.id, arcabuz.id]);
    const polvora = await criarPercurso("Da espada à pólvora", [espada.id, arcabuz.id]);
    const cookie = await iniciarVisita();
    await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });
    await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: arcabuz.id });

    const res = await request(app).get("/api/visitas/progresso").set("Cookie", cookie);

    expect(res.status).toBe(200);
    expect(res.body.progresso).toEqual([
      {
        percurso: medieval.id,
        nome: "Cavaleiros medievais",
        total: 3,
        vistos: 2,
        percentagem: 67,
        totalDesafios: 0,
        desafiosRespondidos: 0,
        concluido: false,
        pontosVistos: [espada.id, arcabuz.id],
      },
      {
        percurso: polvora.id,
        nome: "Da espada à pólvora",
        total: 2,
        vistos: 2,
        percentagem: 100,
        totalDesafios: 0,
        desafiosRespondidos: 0,
        concluido: true,
        pontosVistos: [espada.id, arcabuz.id],
      },
    ]);
  });

  it("marcar duas vezes não aumenta o progresso", async () => {
    const { espada, elmo, arcabuz } = await criarDados();
    await criarPercurso("Cavaleiros medievais", [espada.id, elmo.id, arcabuz.id]);
    const cookie = await iniciarVisita();
    await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });
    await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });

    const res = await request(app).get("/api/visitas/progresso").set("Cookie", cookie);

    expect(res.body.progresso[0].vistos).toBe(1);
    expect(res.body.progresso[0].percentagem).toBe(33);
  });

  it("visita nova começa a zero", async () => {
    const { espada } = await criarDados();
    await criarPercurso("Cavaleiros medievais", [espada.id]);
    const cookie = await iniciarVisita();

    const res = await request(app).get("/api/visitas/progresso").set("Cookie", cookie);

    expect(res.body.progresso[0]).toMatchObject({ total: 1, vistos: 0, percentagem: 0, concluido: false });
  });

  it("ignora percursos em rascunho, pontos que o visitante não vê e percursos sem pontos visíveis", async () => {
    const { espada, elmo } = await criarDados();
    const salaRascunho = await Sala.create({ nome: "Sala 9", descricao: "Sala ainda em preparação.", piso: 1 });
    const escondido = await Ponto.create({
      titulo: "Maça de armas",
      descricao: "Arma de impacto com cabeça de ferro.",
      categoria: "armas-brancas",
      sala: salaRascunho.id,
      publicado: true,
    });
    await criarPercurso("Cavaleiros medievais", [espada.id, escondido.id, elmo.id]);
    await criarPercurso("Só escondidos", [escondido.id]);
    await criarPercurso("Rascunho", [espada.id], false);
    const cookie = await iniciarVisita();
    await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });

    const res = await request(app).get("/api/visitas/progresso").set("Cookie", cookie);

    expect(res.body.progresso).toHaveLength(1);
    expect(res.body.progresso[0]).toMatchObject({ nome: "Cavaleiros medievais", total: 2, vistos: 1, percentagem: 50 });
  });

  it("sem visita iniciada: 401", async () => {
    const res = await request(app).get("/api/visitas/progresso");
    expect(res.status).toBe(401);
  });
});

describe("Remover ponto (DELETE /api/pontos/:id)", () => {
  it("apaga também as visitas desse ponto", async () => {
    const { espada, elmo } = await criarDados();
    const cookie = await iniciarVisita();
    await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: espada.id });
    await request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto: elmo.id });
    await criarUser("gestor1", "ativa", "gestor");
    const gestor = await fazerLogin("gestor1");

    const res = await request(app).delete(`/api/pontos/${espada.id}`).set("Cookie", gestor);

    expect(res.status).toBe(204);
    expect(await Visita.countDocuments()).toBe(1);
    expect(await Visita.exists({ ponto: espada.id })).toBeNull();
  });
});