import { beforeAll, describe, it, expect } from "vitest";
import mongoose from "mongoose";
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

describe("Consultar as respostas (GET /api/satisfacao)", () => {
  // Cria 4 respostas diretamente na BD, com datas escolhidas
  async function criarRespostas() {
    const sessao = () => new mongoose.Types.ObjectId();
    await Satisfacao.create([
      { sessao: sessao(), global: 5, clareza: 4, comentario: "As armaduras são incríveis.", data: "2026-12-01T00:00:00Z" },
      { sessao: sessao(), global: 5, clareza: 5, comentario: "Gostei dos desafios.", data: "2026-12-10T23:59:59Z" },
      { sessao: sessao(), global: 2, clareza: 3, comentario: "Faltam vídeos nas armaduras.", data: "2026-12-10T12:00:00Z" },
      { sessao: sessao(), global: 4, clareza: 4, data: "2026-12-20T10:00:00Z" },
    ]);
  }

  // Faz o pedido com a sessão de um Gestor
  async function listar(query = "") {
    await criarUser("gestor1", "ativa", "gestor");
    return request(app).get(`/api/satisfacao${query}`).set("Cookie", await fazerLogin("gestor1"));
  }

  const comentarios = (res: request.Response) => res.body.respostas.map((r: { comentario: string }) => r.comentario);

  it("mostra as mais recentes primeiro, com as médias e sem o id da visita", async () => {
    await criarRespostas();

    const res = await listar();

    expect(res.status).toBe(200);
    expect(comentarios(res)).toEqual([
      "",
      "Gostei dos desafios.",
      "Faltam vídeos nas armaduras.",
      "As armaduras são incríveis.",
    ]);
    expect(res.body).toMatchObject({ total: 4, pagina: 1, totalPaginas: 1, mediaGlobal: 4, mediaClareza: 4 });
    expect(res.body.respostas[0]).not.toHaveProperty("sessao");
  });

  it("sem respostas: lista vazia e médias a null", async () => {
    const res = await listar();

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ respostas: [], total: 0, mediaGlobal: null, mediaClareza: null });
  });

  it("pesquisa nos comentários, sem ligar a maiúsculas nem acentos", async () => {
    await criarRespostas();

    const res = await listar("?q=VIDEOS");

    expect(comentarios(res)).toEqual(["Faltam vídeos nas armaduras."]);
  });

  it("filtra pela classificação global", async () => {
    await criarRespostas();

    const res = await listar("?classificacao=5");

    expect(comentarios(res)).toEqual(["Gostei dos desafios.", "As armaduras são incríveis."]);
  });

  it.each([
    ["só de", "?de=2026-12-10", 3],
    ["só até (conta o dia todo)", "?ate=2026-12-10", 3],
    ["o mesmo dia nas duas", "?de=2026-12-10&ate=2026-12-10", 2],
    ["dias sem respostas", "?de=2026-12-11&ate=2026-12-19", 0],
  ])("filtra por data: %s", async (_nome, query, total) => {
    await criarRespostas();

    const res = await listar(query);

    expect(res.body.total).toBe(total);
  });

  it("filtros combinados: pesquisa, datas e classificação ao mesmo tempo", async () => {
    await criarRespostas();

    const res = await listar("?q=armaduras&de=2026-12-05&ate=2026-12-31&classificacao=2");

    expect(comentarios(res)).toEqual(["Faltam vídeos nas armaduras."]);
    expect(res.body).toMatchObject({ total: 1, mediaGlobal: 2, mediaClareza: 3 });
  });

  it("filtros combinados: basta um não bater certo para não aparecer", async () => {
    await criarRespostas();

    const res = await listar("?q=armaduras&de=2026-12-05&classificacao=5");

    expect(res.body.total).toBe(0);
  });

  it("paginação e ordenação: as médias contam todas as páginas", async () => {
    await criarRespostas();

    const res = await listar("?limit=1&page=2&sort=global");

    expect(res.body.respostas).toHaveLength(1);
    expect(res.body.respostas[0].global).toBe(4);
    expect(res.body).toMatchObject({ total: 4, totalPaginas: 4, mediaGlobal: 4 });
  });

  it.each([
    ["melhor", "-global", ["5-5", "5-4", "4-5", "4-1"]],
    ["pior", "global", ["4-1", "4-5", "5-4", "5-5"]],
  ])("ordenar por %s classificação: com o mesmo global, a clareza desempata", async (_nome, sort, esperado) => {
    // Criadas fora de ordem, para o teste não passar por acaso
    const notas = [[5, 4], [4, 5], [5, 5], [4, 1]];
    await Satisfacao.create(
      notas.map(([global, clareza]) => ({ sessao: new mongoose.Types.ObjectId(), global, clareza })),
    );

    const res = await listar(`?sort=${sort}`);

    const ordem = res.body.respostas.map((r: { global: number; clareza: number }) => `${r.global}-${r.clareza}`);
    expect(ordem).toEqual(esperado);
  });

  it.each([
    ["classificação 6", "?classificacao=6", "classificacao"],
    ["classificação com texto", "?classificacao=boa", "classificacao"],
    ["data que não existe", "?de=2026-02-30", "de"],
    ["data final antes da inicial", "?de=2026-12-10&ate=2026-12-01", "ate"],
    ["ordenação por outro campo", "?sort=sessao", "sort"],
  ])("%s: 400", async (_nome, query, campo) => {
    const res = await listar(query);

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe(campo);
  });

  it("o Administrador também consulta (200)", async () => {
    await criarUser("admin1", "ativa", "admin");
    const res = await request(app).get("/api/satisfacao").set("Cookie", await fazerLogin("admin1"));
    expect(res.status).toBe(200);
  });

  it("o Utilizador não tem permissão (403)", async () => {
    await criarUser("util1");
    const res = await request(app).get("/api/satisfacao").set("Cookie", await fazerLogin("util1"));
    expect(res.status).toBe(403);
  });

  it("o visitante não tem permissão (403) e sem sessão é 401", async () => {
    const visitante = await request(app).get("/api/satisfacao").set("Cookie", await iniciarVisita());
    expect(visitante.status).toBe(403);
    expect((await request(app).get("/api/satisfacao")).status).toBe(401);
  });
});
