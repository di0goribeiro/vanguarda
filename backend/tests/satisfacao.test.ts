import { beforeAll, describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Satisfacao from "../src/models/Satisfacao.js";
import Sessao from "../src/models/Sessao.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Espera que o índice único esteja criado na BD de testes
beforeAll(async () => {
  await Satisfacao.init();
});

// Inicia a visita e devolve o cookie (ex.: "visita=...")
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

// Envia uma avaliação com o cookie da visita
function avaliar(cookie: string, dados: object) {
  return request(app).post("/api/satisfacao").set("Cookie", cookie).send(dados);
}

function verMinha(cookie: string) {
  return request(app).get("/api/satisfacao/minha").set("Cookie", cookie);
}

describe("Avaliar a visita (POST /api/satisfacao)", () => {
  it("guarda as classificações, o comentário, a data e a sessão", async () => {
    const cookie = await iniciarVisita();

    const res = await avaliar(cookie, { global: 5, clareza: 4, comentario: "  Gostei das armaduras.  " });

    expect(res.status).toBe(201);
    expect(res.body.satisfacao).toMatchObject({ global: 5, clareza: 4, comentario: "Gostei das armaduras." });
    expect(new Date(res.body.satisfacao.data).getTime()).toBeLessThanOrEqual(Date.now());
    const sessao = await Sessao.findOne();
    expect(res.body.satisfacao.sessao).toBe(sessao?.id);
  });

  it("o comentário é opcional", async () => {
    const cookie = await iniciarVisita();

    const res = await avaliar(cookie, { global: 1, clareza: 1 });

    expect(res.status).toBe(201);
    expect(res.body.satisfacao.comentario).toBe("");
  });

  it("a segunda resposta da mesma sessão é recusada (409) e a primeira não muda", async () => {
    const cookie = await iniciarVisita();
    await avaliar(cookie, { global: 5, clareza: 5 });

    const res = await avaliar(cookie, { global: 1, clareza: 1 });

    expect(res.status).toBe(409);
    expect(res.body.erro).toBe("Já avaliaste esta visita. Só podes responder uma vez.");
    const guardadas = await Satisfacao.find();
    expect(guardadas).toHaveLength(1);
    expect(guardadas[0].global).toBe(5);
  });

  it("dois envios ao mesmo tempo: só um é aceite", async () => {
    const cookie = await iniciarVisita();

    const respostas = await Promise.all([
      avaliar(cookie, { global: 5, clareza: 5 }),
      avaliar(cookie, { global: 4, clareza: 4 }),
    ]);

    expect(respostas.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Satisfacao.countDocuments()).toBe(1);
  });

  it("outra visita pode avaliar", async () => {
    await avaliar(await iniciarVisita(), { global: 5, clareza: 5 });

    const res = await avaliar(await iniciarVisita(), { global: 3, clareza: 2 });

    expect(res.status).toBe(201);
    expect(await Satisfacao.countDocuments()).toBe(2);
  });

  it.each([
    ["global em falta", { clareza: 4 }, "global"],
    ["clareza em falta", { global: 4 }, "clareza"],
    ["global 0", { global: 0, clareza: 4 }, "global"],
    ["clareza 6", { global: 4, clareza: 6 }, "clareza"],
    ["número com vírgula", { global: 4.5, clareza: 4 }, "global"],
    ["texto em vez de número", { global: "5", clareza: 4 }, "global"],
    ["comentário com 1001 caracteres", { global: 4, clareza: 4, comentario: "a".repeat(1001) }, "comentario"],
  ])("%s: 400 e não guarda", async (_nome, dados, campo) => {
    const res = await avaliar(await iniciarVisita(), dados);

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe(campo);
    expect(await Satisfacao.countDocuments()).toBe(0);
  });

  it("a sessão vem do cookie: a que for enviada no body é ignorada", async () => {
    const cookie = await iniciarVisita();
    const sessao = await Sessao.findOne();

    const res = await avaliar(cookie, { global: 5, clareza: 5, sessao: "6763c0f1a2b3c4d5e6f70812" });

    expect(res.body.satisfacao.sessao).toBe(sessao?.id);
  });

  it("sem visita iniciada: 401", async () => {
    const res = await request(app).post("/api/satisfacao").send({ global: 5, clareza: 5 });
    expect(res.status).toBe(401);
  });

  it("visita expirada: 401", async () => {
    const cookie = await iniciarVisita();
    await Sessao.updateMany({}, { expiraEm: new Date(Date.now() - 1000) });

    const res = await avaliar(cookie, { global: 5, clareza: 5 });

    expect(res.status).toBe(401);
  });

  it("a conta do backoffice não chega: só o visitante avalia (401)", async () => {
    await criarUser("gestor1", "ativa", "gestor");

    const res = await avaliar(await fazerLogin("gestor1"), { global: 5, clareza: 5 });

    expect(res.status).toBe(401);
  });
});

describe("Ver a avaliação desta visita (GET /api/satisfacao/minha)", () => {
  it("null antes de avaliar e a avaliação depois", async () => {
    const cookie = await iniciarVisita();
    expect((await verMinha(cookie)).body).toEqual({ satisfacao: null });

    await avaliar(cookie, { global: 4, clareza: 3, comentario: "Bom museu." });

    const res = await verMinha(cookie);
    expect(res.status).toBe(200);
    expect(res.body.satisfacao).toMatchObject({ global: 4, clareza: 3, comentario: "Bom museu." });
  });

  it("não mostra a avaliação de outra visita", async () => {
    await avaliar(await iniciarVisita(), { global: 4, clareza: 3 });

    const res = await verMinha(await iniciarVisita());

    expect(res.body.satisfacao).toBeNull();
  });

  it("sem visita iniciada: 401", async () => {
    const res = await request(app).get("/api/satisfacao/minha");
    expect(res.status).toBe(401);
  });
});