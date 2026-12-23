import { beforeEach, describe, it, expect } from "vitest";
import { Types } from "mongoose";
import request from "supertest";
import app from "../src/app.js";
import Encomenda from "../src/models/Encomenda.js";
import type { IEncomenda } from "../src/models/Encomenda.js";
import { criarUser, fazerLogin } from "./helpers.js";

let gestor: string; // cookie da sessão

// Cria uma encomenda diretamente na BD, com a data e o estado que o teste precisa
function criarEncomenda(nome: string, dia: string, estado: IEncomenda["estado"], total = 10) {
  return Encomenda.create({
    sessao: new Types.ObjectId(),
    nome,
    email: `${nome.split(" ")[0].toLowerCase()}@example.com`,
    itens: [{ produto: new Types.ObjectId(), nome: "Mini elmo", precoUnit: total, qtd: 1 }],
    total,
    estado,
    criadaEm: new Date(dia),
  });
}

// 3 encomendas pagas e 1 pendente
async function criarEncomendas() {
  await criarEncomenda("Rui Costa", "2026-12-10T00:00:00.000Z", "entregue", 30);
  await criarEncomenda("Ana Silva", "2026-12-10T23:59:59.000Z", "pronta", 20);
  await criarEncomenda("Marta Lima", "2026-12-20T12:00:00.000Z", "confirmada", 40);
  await criarEncomenda("Pedro Dias", "2026-12-21T12:00:00.000Z", "pendente", 50);
}

function listar(query = "", cookie = gestor) {
  return request(app).get(`/api/encomendas${query}`).set("Cookie", cookie);
}

function mudarEstado(id: string, estado: unknown, cookie = gestor) {
  return request(app).patch(`/api/encomendas/${id}/estado`).set("Cookie", cookie).send({ estado });
}

const nomes = (res: request.Response) => res.body.encomendas.map((e: { nome: string }) => e.nome);

async function estadoDe(id: string) {
  return (await Encomenda.findById(id))?.estado;
}

beforeEach(async () => {
  await criarUser("gestor1", "ativa", "gestor");
  gestor = await fazerLogin("gestor1");
});

describe("Consultar encomendas (GET /api/encomendas)", () => {
  it("mostra as mais recentes primeiro, sem as pendentes e sem o id da visita", async () => {
    await criarEncomendas();

    const res = await listar();

    expect(res.status).toBe(200);
    expect(nomes(res)).toEqual(["Marta Lima", "Ana Silva", "Rui Costa"]);
    expect(res.body).toMatchObject({ total: 3, pagina: 1, totalPaginas: 1 });
    expect(res.body.encomendas[0]).not.toHaveProperty("sessao");
  });

  it.each([
    ["confirmada", ["Marta Lima"]],
    ["pronta", ["Ana Silva"]],
    ["entregue", ["Rui Costa"]],
  ])("filtra pelo estado %s", async (estado, esperado) => {
    await criarEncomendas();

    expect(nomes(await listar(`?estado=${estado}`))).toEqual(esperado);
  });

  it.each([
    ["só de", "?de=2026-12-11", 1],
    ["só até (conta o dia todo)", "?ate=2026-12-10", 2],
    ["o mesmo dia nas duas", "?de=2026-12-10&ate=2026-12-10", 2],
    ["dias sem encomendas", "?de=2026-12-11&ate=2026-12-19", 0],
  ])("filtra por data: %s", async (_nome, query, total) => {
    await criarEncomendas();

    expect((await listar(query)).body.total).toBe(total);
  });

  it("filtros combinados: data, estado e pesquisa ao mesmo tempo", async () => {
    await criarEncomendas();

    expect(nomes(await listar("?de=2026-12-10&ate=2026-12-10&estado=pronta&q=ana"))).toEqual(["Ana Silva"]);
    expect(nomes(await listar("?de=2026-12-10&ate=2026-12-10&estado=pronta&q=rui"))).toEqual([]);
  });

  it("pesquisa pelo nome, pelo email e pelo número da encomenda", async () => {
    await criarEncomendas();
    const encomenda = await criarEncomenda("Sofia Reis", "2026-12-01T10:00:00.000Z", "confirmada");
    const numero = encomenda.id.slice(-6).toUpperCase();

    expect(nomes(await listar("?q=SILVA"))).toEqual(["Ana Silva"]);
    expect(nomes(await listar("?q=rui@example"))).toEqual(["Rui Costa"]);
    expect(nomes(await listar(`?q=${numero}`))).toEqual(["Sofia Reis"]);
  });

  it("a pesquisa não encontra pendentes e trata os símbolos como texto", async () => {
    await criarEncomendas();

    expect(nomes(await listar("?q=pedro"))).toEqual([]);
    expect(nomes(await listar("?q=.*"))).toEqual([]);
  });

  it("paginação e ordenação pelo total", async () => {
    await criarEncomendas();

    const res = await listar("?sort=-total&limit=1&page=2");

    expect(nomes(res)).toEqual(["Rui Costa"]);
    expect(res.body).toMatchObject({ total: 3, pagina: 2, totalPaginas: 3 });
  });

  it.each(["estado=pendente", "estado=outro", "de=10-12-2026", "de=2026-12-20&ate=2026-12-10", "sort=email", "limit=51"])(
    "parâmetros inválidos (%s): 400",
    async (query) => {
      expect((await listar(`?${query}`)).status).toBe(400);
    }
  );
});

describe("Mudar o estado (PATCH /api/encomendas/:id/estado)", () => {
  it("confirmada → pronta → entregue (critério de aceitação)", async () => {
    const { id } = await criarEncomenda("Ana Silva", "2026-12-20", "confirmada");

    const pronta = await mudarEstado(id, "pronta");
    expect(pronta.status).toBe(200);
    expect(pronta.body.encomenda).toMatchObject({ _id: id, estado: "pronta" });
    expect(pronta.body.encomenda).not.toHaveProperty("sessao");

    const entregue = await mudarEstado(id, "entregue");
    expect(entregue.status).toBe(200);
    expect(await estadoDe(id)).toBe("entregue");
  });

  it.each([
    ["pendente", "pronta"], // ainda não foi paga
    ["pendente", "entregue"],
    ["confirmada", "entregue"], // saltar um passo
    ["pronta", "pronta"], // repetir
    ["entregue", "pronta"], // voltar atrás
    ["entregue", "entregue"],
  ] as const)("de %s para %s: 409 e não muda", async (atual, novo) => {
    const { id } = await criarEncomenda("Ana Silva", "2026-12-20", atual);

    const res = await mudarEstado(id, novo);

    expect(res.status).toBe(409);
    expect(res.body.erro).toBe(`A encomenda está ${atual}: não pode passar a ${novo}.`);
    expect(await estadoDe(id)).toBe(atual);
  });

  it.each(["confirmada", "pendente", "cancelada", "", undefined, { $ne: null }])(
    "estado inválido (%j): 400",
    async (estado) => {
      const { id } = await criarEncomenda("Ana Silva", "2026-12-20", "confirmada");

      const res = await mudarEstado(id, estado);

      expect(res.status).toBe(400);
      expect(res.body.erros[0].campo).toBe("estado");
      expect(await estadoDe(id)).toBe("confirmada");
    }
  );

  it("dois gestores ao mesmo tempo: só um consegue", async () => {
    const { id } = await criarEncomenda("Ana Silva", "2026-12-20", "confirmada");

    const respostas = await Promise.all([mudarEstado(id, "pronta"), mudarEstado(id, "pronta")]);

    expect(respostas.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it.each(["abc", "6763c0f1a2b3c4d5e6f71001"])("encomenda que não existe (%s): 404", async (id) => {
    expect((await mudarEstado(id, "pronta")).status).toBe(404);
  });
});

describe("Permissões", () => {
  it("o Administrador também consulta e muda o estado", async () => {
    await criarUser("admin1", "ativa", "admin");
    const admin = await fazerLogin("admin1");
    const { id } = await criarEncomenda("Ana Silva", "2026-12-20", "confirmada");

    expect((await listar("", admin)).status).toBe(200);
    expect((await mudarEstado(id, "pronta", admin)).status).toBe(200);
  });

  it("o Utilizador e o visitante: 403", async () => {
    await criarUser("utilizador1", "ativa", "utilizador");
    const utilizador = await fazerLogin("utilizador1");
    const sessao = await request(app).post("/api/sessoes");
    const visitante = (sessao.headers["set-cookie"] as unknown as string[])[0].split(";")[0];
    const { id } = await criarEncomenda("Ana Silva", "2026-12-20", "confirmada");

    for (const cookie of [utilizador, visitante]) {
      expect((await listar("", cookie)).status).toBe(403);
      expect((await mudarEstado(id, "pronta", cookie)).status).toBe(403);
    }
    expect(await estadoDe(id)).toBe("confirmada");
  });

  it("sem sessão: 401", async () => {
    const { id } = await criarEncomenda("Ana Silva", "2026-12-20", "confirmada");

    expect((await request(app).get("/api/encomendas")).status).toBe(401);
    expect((await request(app).patch(`/api/encomendas/${id}/estado`).send({ estado: "pronta" })).status).toBe(401);
  });
});