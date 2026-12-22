import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Sala from "../src/models/Sala.js";
import Ponto from "../src/models/Ponto.js";
import Desafio from "../src/models/Desafio.js";
import Sessao from "../src/models/Sessao.js";
import Resposta from "../src/models/Resposta.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Inicia a visita e devolve o cookie (ex.: "visita=...")
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

// Sala e ponto publicados, com um desafio publicado de 10 pontos (correta: opção 1)
async function criarDados() {
  const sala = await Sala.create({
    nome: "Sala 1 · Idade Média",
    descricao: "Espadas, machados e armas de haste dos séculos XI a XV.",
    piso: 0,
    publicado: true,
  });
  const espada = await Ponto.create({
    titulo: "Espada longa",
    descricao: "Peça da coleção do museu, com mais de 500 anos.",
    categoria: "armas-brancas",
    sala: sala.id,
    publicado: true,
  });
  const desafio = await Desafio.create({
    ponto: espada.id,
    pergunta: "Em que período a espada longa foi mais usada?",
    opcoes: ["Séculos X a XII", "Séculos XIV a XVI", "Século XVIII", "Século XIX"],
    indiceCorreto: 1,
    pontuacao: 10,
    publicado: true,
  });
  return { sala, espada, desafio };
}

// Envia uma resposta com o cookie da visita
function responder(cookie: string, desafio: string, opcao: unknown) {
  return request(app).post("/api/respostas").set("Cookie", cookie).send({ desafio, opcao });
}

describe("Responder a um desafio (POST /api/respostas)", () => {
  it("resposta certa: 201, ganha os pontos do desafio e mostra a correta", async () => {
    const { desafio } = await criarDados();
    const cookie = await iniciarVisita();

    const res = await responder(cookie, desafio.id, 1);

    expect(res.status).toBe(201);
    expect(res.body.mensagem).toBe("Certo! Ganhaste 10 pontos.");
    expect(res.body.resposta).toMatchObject({ desafio: desafio.id, opcao: 1, correta: true, pontos: 10 });
    expect(res.body.opcaoCorreta).toBe(1);
    expect(res.body.pontuacao).toBe(10);
    const sessao = await Sessao.findOne();
    expect(res.body.resposta.sessao).toBe(sessao?.id);
  });

  it("resposta errada: 201, 0 pontos", async () => {
    const { desafio } = await criarDados();
    const cookie = await iniciarVisita();

    const res = await responder(cookie, desafio.id, 3);

    expect(res.status).toBe(201);
    expect(res.body.mensagem).toBe("Não acertaste. Não ganhaste pontos.");
    expect(res.body.resposta).toMatchObject({ opcao: 3, correta: false, pontos: 0 });
    expect(res.body.opcaoCorreta).toBe(1);
    expect(res.body.pontuacao).toBe(0);
  });

  it("só a 1.ª resposta conta: responder outra vez (mesmo certo) dá 409 e não soma pontos", async () => {
    const { desafio } = await criarDados();
    const cookie = await iniciarVisita();

    const primeira = await responder(cookie, desafio.id, 0); // errada
    const segunda = await responder(cookie, desafio.id, 1); // certa, mas já não conta

    expect(segunda.status).toBe(409);
    expect(segunda.body.erro).toBe("Já respondeste a este desafio. Só a primeira resposta conta.");
    expect(segunda.body.resposta._id).toBe(primeira.body.resposta._id);
    expect(segunda.body.resposta).toMatchObject({ opcao: 0, correta: false, pontos: 0 });
    expect(segunda.body.pontuacao).toBe(0);
    expect(await Resposta.countDocuments()).toBe(1);
  });

  it("vários pedidos ao mesmo tempo: o índice único deixa só 1 resposta e soma uma vez", async () => {
    const { desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await Resposta.init(); // garante que o índice único já existe

    const pedidos = Array.from({ length: 5 }, () => responder(cookie, desafio.id, 1));
    const respostas = await Promise.all(pedidos);

    expect(respostas.filter((r) => r.status === 201)).toHaveLength(1);
    expect(respostas.filter((r) => r.status === 409)).toHaveLength(4);
    expect(await Resposta.countDocuments()).toBe(1);

    const lista = await request(app).get("/api/respostas").set("Cookie", cookie);
    expect(lista.body.pontuacao).toBe(10);
  });

  it("o índice único (sessao, desafio) existe na coleção respostas", async () => {
    await Resposta.init();
    const indices = await Resposta.collection.indexes();
    const unico = indices.find((i) => i.key.sessao === 1 && i.key.desafio === 1);
    expect(unico?.unique).toBe(true);
  });

  it("o mesmo desafio em visitas diferentes conta uma vez em cada", async () => {
    const { desafio } = await criarDados();
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();

    const a = await responder(visitaA, desafio.id, 1);
    const b = await responder(visitaB, desafio.id, 1);

    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.pontuacao).toBe(10); // a pontuação é de cada visita
    expect(await Resposta.countDocuments()).toBe(2);
  });

  it("a pontuação acumula entre desafios", async () => {
    const { espada, desafio } = await criarDados();
    const outro = await Desafio.create({
      ponto: espada.id,
      pergunta: "De que material era feita a lâmina?",
      opcoes: ["Bronze", "Aço"],
      indiceCorreto: 1,
      pontuacao: 20,
      publicado: true,
    });
    const cookie = await iniciarVisita();

    await responder(cookie, desafio.id, 1);
    const res = await responder(cookie, outro.id, 1);

    expect(res.body.pontuacao).toBe(30);
  });

  it("os pontos ganhos não mudam se a pontuação do desafio mudar depois", async () => {
    const { desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await responder(cookie, desafio.id, 1);

    await Desafio.updateOne({ _id: desafio.id }, { pontuacao: 50 });

    const res = await request(app).get("/api/respostas").set("Cookie", cookie);
    expect(res.body.pontuacao).toBe(10);
  });

  it("opção que não existe neste desafio: 400", async () => {
    const { espada } = await criarDados();
    const duasOpcoes = await Desafio.create({
      ponto: espada.id,
      pergunta: "A espada longa usava-se com as duas mãos?",
      opcoes: ["Sim", "Não"],
      indiceCorreto: 0,
      pontuacao: 5,
      publicado: true,
    });
    const cookie = await iniciarVisita();

    const res = await responder(cookie, duasOpcoes.id, 2);

    expect(res.status).toBe(400);
    expect(res.body.erros).toEqual([{ campo: "opcao", mensagem: "Escolhe uma opção." }]);
    expect(await Resposta.countDocuments()).toBe(0);
  });

  it.each([
    ["opção em falta", undefined, "opcao"],
    ["opção negativa", -1, "opcao"],
    ["opção acima de 3", 4, "opcao"],
    ["opção decimal", 1.5, "opcao"],
    ["opção em texto", "1", "opcao"],
  ])("%s: 400", async (_nome, opcao, campo) => {
    const { desafio } = await criarDados();
    const cookie = await iniciarVisita();

    const res = await responder(cookie, desafio.id, opcao);

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe(campo);
  });

  it("id do desafio inválido: 400", async () => {
    const cookie = await iniciarVisita();

    const res = await responder(cookie, "abc", 1);

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe("desafio");
  });

  it.each([
    ["o desafio está em rascunho", "desafio"],
    ["o ponto está em rascunho", "ponto"],
    ["a sala está em rascunho", "sala"],
    ["o desafio não existe", "apagado"],
  ])("%s: 404 e não fica registado", async (_nome, oQue) => {
    const { sala, espada, desafio } = await criarDados();
    if (oQue === "desafio") await Desafio.updateOne({ _id: desafio.id }, { publicado: false });
    if (oQue === "ponto") await Ponto.updateOne({ _id: espada.id }, { publicado: false });
    if (oQue === "sala") await Sala.updateOne({ _id: sala.id }, { publicado: false });
    if (oQue === "apagado") await Desafio.deleteOne({ _id: desafio.id });
    const cookie = await iniciarVisita();

    const res = await responder(cookie, desafio.id, 1);

    expect(res.status).toBe(404);
    expect(res.body.erro).toBe("Desafio não encontrado.");
    expect(await Resposta.countDocuments()).toBe(0);
  });

  it("sem visita iniciada: 401", async () => {
    const { desafio } = await criarDados();

    const res = await request(app).post("/api/respostas").send({ desafio: desafio.id, opcao: 1 });

    expect(res.status).toBe(401);
    expect(res.body.erro).toBe("Visita não iniciada ou expirada. Inicia a visita.");
  });

  it("visita expirada: 401", async () => {
    const { desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await Sessao.updateMany({}, { expiraEm: new Date(Date.now() - 1000) });

    const res = await responder(cookie, desafio.id, 1);

    expect(res.status).toBe(401);
  });

  it("login da equipa não serve como visita: 401", async () => {
    const { desafio } = await criarDados();
    await criarUser("gestor1", "ativa", "gestor");
    const cookie = await fazerLogin("gestor1");

    const res = await responder(cookie, desafio.id, 1);

    expect(res.status).toBe(401);
  });
});

describe("Desafios respondidos (GET /api/respostas)", () => {
  it("lista as respostas da visita com a pergunta, o ponto e a pontuação total", async () => {
    const { desafio } = await criarDados();
    const cookie = await iniciarVisita();
    await responder(cookie, desafio.id, 1);

    const res = await request(app).get("/api/respostas").set("Cookie", cookie);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.certas).toBe(1);
    expect(res.body.pontuacao).toBe(10);
    const [resposta] = res.body.respostas;
    expect(resposta).toMatchObject({ opcao: 1, correta: true, pontos: 10 });
    expect(resposta.desafio.pergunta).toBe("Em que período a espada longa foi mais usada?");
    expect(resposta.desafio.ponto.titulo).toBe("Espada longa");
    // Já respondido: o guia pode voltar a mostrar qual era a correta
    expect(resposta.desafio.indiceCorreto).toBe(1);
  });

  it("só mostra as respostas da própria visita", async () => {
    const { desafio } = await criarDados();
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    await responder(visitaA, desafio.id, 1);

    const res = await request(app).get("/api/respostas").set("Cookie", visitaB);

    expect(res.body).toMatchObject({ respostas: [], total: 0, certas: 0, pontuacao: 0 });
  });

  it("sem visita iniciada: 401", async () => {
    const res = await request(app).get("/api/respostas");

    expect(res.status).toBe(401);
  });
});

describe("Remover desafio com respostas", () => {
  it("dá 409 e o desafio fica; despublicar continua a funcionar", async () => {
    const { desafio } = await criarDados();
    const visita = await iniciarVisita();
    await responder(visita, desafio.id, 1);
    await criarUser("gestor1", "ativa", "gestor");
    const cookie = await fazerLogin("gestor1");

    const remover = await request(app).delete(`/api/desafios/${desafio.id}`).set("Cookie", cookie);
    expect(remover.status).toBe(409);
    expect(remover.body.erro).toBe("Não é possível remover um desafio que já tem respostas. Despublica-o.");
    expect(await Desafio.exists({ _id: desafio.id })).toBeTruthy();

    const despublicar = await request(app)
      .patch(`/api/desafios/${desafio.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: false });
    expect(despublicar.status).toBe(200);
  });
});