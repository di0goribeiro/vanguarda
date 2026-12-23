import { beforeEach, describe, it, expect } from "vitest";
import { Types } from "mongoose";
import request from "supertest";
import app from "../src/app.js";
import Distincao from "../src/models/Distincao.js";
import Encomenda from "../src/models/Encomenda.js";
import type { IEncomenda } from "../src/models/Encomenda.js";
import Satisfacao from "../src/models/Satisfacao.js";
import Sessao from "../src/models/Sessao.js";
import { criarUser, fazerLogin } from "./helpers.js";

let gestor: string; // cookie da sessão

// Criam os dados diretamente na BD, com a data que o teste precisa
function criarVisita(data: string) {
  return Sessao.create({
    tokenHash: new Types.ObjectId().toString(), // só tem de ser único
    iniciadaEm: new Date(data),
    expiraEm: new Date(data),
  });
}

function criarPercursoConcluido(data: string) {
  return Distincao.create({ sessao: new Types.ObjectId(), percurso: new Types.ObjectId(), data: new Date(data) });
}

function criarSatisfacao(data: string, global: number) {
  // A clareza é sempre 1: se entrasse na média, os testes falhavam
  return Satisfacao.create({ sessao: new Types.ObjectId(), global, clareza: 1, data: new Date(data) });
}

function criarEncomenda(data: string, estado: IEncomenda["estado"]) {
  return Encomenda.create({
    sessao: new Types.ObjectId(),
    nome: "Ana Silva",
    email: "ana@example.com",
    itens: [{ produto: new Types.ObjectId(), nome: "Mini elmo", precoUnit: 10, qtd: 1 }],
    total: 10,
    estado,
    criadaEm: new Date(data),
  });
}

function verDashboard(query = "", cookie = gestor) {
  return request(app).get(`/api/dashboard${query}`).set("Cookie", cookie);
}

beforeEach(async () => {
  await criarUser("gestor1", "ativa", "gestor");
  gestor = await fazerLogin("gestor1");
});

describe("Permissões (GET /api/dashboard)", () => {
  it("sem sessão devolve 401", async () => {
    expect((await request(app).get("/api/dashboard")).status).toBe(401);
  });

  it("com a sessão de visitante devolve 403", async () => {
    const visita = await request(app).post("/api/sessoes");
    const cookies = visita.headers["set-cookie"] as unknown as string[];

    expect((await verDashboard("", cookies[0].split(";")[0])).status).toBe(403);
  });

  it("o Utilizador não tem acesso (403)", async () => {
    await criarUser("utilizador1");

    expect((await verDashboard("", await fazerLogin("utilizador1"))).status).toBe(403);
  });

  it("o Administrador tem acesso", async () => {
    await criarUser("admin1", "ativa", "admin");

    expect((await verDashboard("", await fazerLogin("admin1"))).status).toBe(200);
  });
});

describe("Totais e média", () => {
  it("sem dados: tudo a 0, média null e gráfico vazio", async () => {
    const res = await verDashboard();

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totais: { visitas: 0, percursosConcluidos: 0, respostasSatisfacao: 0, encomendas: 0 },
      mediaSatisfacao: null,
      grafico: [],
    });
  });

  it("conta cada valor e faz a média da classificação global", async () => {
    await criarVisita("2026-12-01T10:00:00.000Z");
    await criarVisita("2026-12-02T10:00:00.000Z");
    await criarVisita("2026-12-03T10:00:00.000Z");
    await criarPercursoConcluido("2026-12-02T10:00:00.000Z");
    await criarSatisfacao("2026-12-02T10:00:00.000Z", 5);
    await criarSatisfacao("2026-12-03T10:00:00.000Z", 4);

    const res = await verDashboard();

    expect(res.body.totais).toEqual({ visitas: 3, percursosConcluidos: 1, respostasSatisfacao: 2, encomendas: 0 });
    expect(res.body.mediaSatisfacao).toBe(4.5);
  });

  it("as encomendas pendentes não contam", async () => {
    await criarEncomenda("2026-12-01T10:00:00.000Z", "pendente");
    await criarEncomenda("2026-12-01T10:00:00.000Z", "confirmada");
    await criarEncomenda("2026-12-01T10:00:00.000Z", "pronta");
    await criarEncomenda("2026-12-01T10:00:00.000Z", "entregue");

    expect((await verDashboard()).body.totais.encomendas).toBe(3);
  });

  it("uma visita iniciada no guia entra no total", async () => {
    await request(app).post("/api/sessoes");

    expect((await verDashboard()).body.totais.visitas).toBe(1);
  });
});

describe("Filtro de datas", () => {
  // Um registo de cada tipo em cada data: 9 (fim do dia), 10 (início), 20 (fim) e 21 (início)
  beforeEach(async () => {
    const datas = [
      "2026-12-09T23:59:59.999Z",
      "2026-12-10T00:00:00.000Z",
      "2026-12-20T23:59:59.999Z",
      "2026-12-21T00:00:00.000Z",
    ];
    const notas = [1, 4, 5, 2];

    for (const [i, data] of datas.entries()) {
      await criarVisita(data);
      await criarPercursoConcluido(data);
      await criarSatisfacao(data, notas[i]);
      await criarEncomenda(data, "confirmada");
    }
  });

  it.each([
    ["sem datas", "?agrupar=dia", 4, 3],
    ["de e até (os dois dias contam inteiros)", "?agrupar=dia&de=2026-12-10&ate=2026-12-20", 2, 4.5],
    ["só de", "?agrupar=dia&de=2026-12-21", 1, 2],
    ["só até", "?agrupar=dia&ate=2026-12-09", 1, 1],
  ])("é aplicado a todos os valores: %s", async (_nome, query, total, media) => {
    const { body } = await verDashboard(query);

    expect(body.totais).toEqual({
      visitas: total,
      percursosConcluidos: total,
      respostasSatisfacao: total,
      encomendas: total,
    });
    expect(body.mediaSatisfacao).toBe(media);

    // A soma do gráfico é igual aos totais
    let visitas = 0;
    let percursos = 0;
    for (const ponto of body.grafico) {
      visitas += ponto.visitas;
      percursos += ponto.percursosConcluidos;
    }
    expect(visitas).toBe(total);
    expect(percursos).toBe(total);
  });

  it("um intervalo sem dados dá tudo a 0", async () => {
    const { body } = await verDashboard("?de=2025-01-01&ate=2025-12-31");

    expect(body.totais).toEqual({ visitas: 0, percursosConcluidos: 0, respostasSatisfacao: 0, encomendas: 0 });
    expect(body.mediaSatisfacao).toBeNull();
    expect(body.grafico).toEqual([]);
  });
});

describe("Gráfico", () => {
  it("por dia: junta os do mesmo dia e mostra a 0 os dias sem nada", async () => {
    await criarVisita("2026-12-01T00:00:00.000Z");
    await criarVisita("2026-12-01T23:59:59.999Z");
    await criarPercursoConcluido("2026-12-03T12:00:00.000Z");

    expect((await verDashboard("?agrupar=dia")).body.grafico).toEqual([
      { periodo: "2026-12-01", visitas: 2, percursosConcluidos: 0 },
      { periodo: "2026-12-02", visitas: 0, percursosConcluidos: 0 },
      { periodo: "2026-12-03", visitas: 0, percursosConcluidos: 1 },
    ]);
  });

  // 13/12/2026 é domingo e 14/12/2026 é segunda-feira
  it("por semana: começa à segunda-feira", async () => {
    await criarVisita("2026-12-13T23:59:59.999Z");
    await criarVisita("2026-12-14T00:00:00.000Z");
    await criarPercursoConcluido("2026-12-28T12:00:00.000Z");

    expect((await verDashboard("?agrupar=semana")).body.grafico).toEqual([
      { periodo: "2026-12-07", visitas: 1, percursosConcluidos: 0 },
      { periodo: "2026-12-14", visitas: 1, percursosConcluidos: 0 },
      { periodo: "2026-12-21", visitas: 0, percursosConcluidos: 0 },
      { periodo: "2026-12-28", visitas: 0, percursosConcluidos: 1 },
    ]);
  });

  it("por mês: passa de um ano para o outro", async () => {
    await criarVisita("2026-11-30T12:00:00.000Z");
    await criarPercursoConcluido("2027-01-31T12:00:00.000Z");

    expect((await verDashboard("?agrupar=mes")).body.grafico).toEqual([
      { periodo: "2026-11-01", visitas: 1, percursosConcluidos: 0 },
      { periodo: "2026-12-01", visitas: 0, percursosConcluidos: 0 },
      { periodo: "2027-01-01", visitas: 0, percursosConcluidos: 1 },
    ]);
  });

  it("sem agrupar, usa a semana", async () => {
    await criarVisita("2026-12-16T12:00:00.000Z");

    expect((await verDashboard()).body.grafico).toEqual([
      { periodo: "2026-12-14", visitas: 1, percursosConcluidos: 0 },
    ]);
  });
});

describe("Parâmetros inválidos (400)", () => {
  it.each([
    ["data que não existe", "?de=2026-02-30", "de"],
    ["data noutro formato", "?ate=31/12/2026", "ate"],
    ["data final antes da inicial", "?de=2026-12-20&ate=2026-12-10", "ate"],
    ["agrupamento desconhecido", "?agrupar=ano", "agrupar"],
  ])("%s", async (_nome, query, campo) => {
    const res = await verDashboard(query);

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe(campo);
  });
});