import { beforeEach, describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Encomenda from "../src/models/Encomenda.js";
import Produto from "../src/models/Produto.js";
import Sessao from "../src/models/Sessao.js";
import { criarUser, fazerLogin } from "./helpers.js";

let ana: string; // cookie da visita da Ana
let rui: string; // cookie da visita do Rui
let espada: string;

// Inicia uma visita e devolve o cookie (ex.: "visita=...")
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

// Faz o checkout e devolve o id da encomenda (fica pendente)
async function encomendar(cookie: string, nome: string): Promise<string> {
  const res = await request(app)
    .post("/api/encomendas")
    .set("Cookie", cookie)
    .send({ nome, email: "visitante@example.com", itens: [{ produto: espada, qtd: 1 }] });
  return res.body.encomenda._id;
}

function pagar(cookie: string, id: string) {
  return request(app).post(`/api/encomendas/${id}/pagamento`).set("Cookie", cookie).send({ metodo: "cartao" });
}

function minhas(cookie = "", query = "") {
  return request(app).get(`/api/encomendas/minhas${query}`).set("Cookie", cookie);
}

function ids(res: request.Response): string[] {
  return res.body.encomendas.map((encomenda: { _id: string }) => encomenda._id);
}

beforeEach(async () => {
  ana = await iniciarVisita();
  rui = await iniciarVisita();
  const produto = await Produto.create({
    nome: "Mini espada longa",
    descricao: "Descrição do produto.",
    categoria: "replicas",
    preco: 24.9,
    stock: 10,
    publicado: true,
  });
  espada = produto.id;
});

describe("As minhas encomendas (GET /api/encomendas/minhas)", () => {
  it("cada visitante só vê as da sua sessão (critério de aceitação)", async () => {
    const daAna = await encomendar(ana, "Ana Silva");
    const doRui = await encomendar(rui, "Rui Costa");

    const resAna = await minhas(ana);
    expect(resAna.status).toBe(200);
    expect(ids(resAna)).toEqual([daAna]);
    expect(ids(await minhas(rui))).toEqual([doRui]);
  });

  it("não dá para pedir as de outra visita pelo url", async () => {
    await encomendar(ana, "Ana Silva");
    const sessaoDaAna = (await Encomenda.findOne())?.sessao;

    const res = await minhas(rui, `?sessao=${sessaoDaAna}`);

    expect(res.status).toBe(200);
    expect(res.body.encomendas).toEqual([]);
  });

  it("traz os produtos, o total e o estado, sem o id da visita", async () => {
    const id = await encomendar(ana, "Ana Silva");
    await pagar(ana, id);

    const [encomenda] = (await minhas(ana)).body.encomendas;

    expect(encomenda).toMatchObject({
      _id: id,
      itens: [{ nome: "Mini espada longa", precoUnit: 24.9, qtd: 1 }],
      total: 24.9,
      estado: "confirmada",
    });
    expect(encomenda).not.toHaveProperty("sessao");
  });

  it("inclui a que falta pagar e mostra as mais recentes primeiro", async () => {
    const paga = await encomendar(ana, "Ana Silva");
    await pagar(ana, paga);
    const porPagar = await encomendar(ana, "Ana Silva");

    const res = await minhas(ana);

    expect(ids(res)).toEqual([porPagar, paga]);
    expect(res.body.encomendas[0].estado).toBe("pendente");
  });

  it("mostra o novo estado depois de o gestor o mudar", async () => {
    const id = await encomendar(ana, "Ana Silva");
    await pagar(ana, id);
    await criarUser("gestor", "ativa", "gestor");
    const gestor = await fazerLogin("gestor");
    await request(app).patch(`/api/encomendas/${id}/estado`).set("Cookie", gestor).send({ estado: "pronta" });

    expect((await minhas(ana)).body.encomendas[0].estado).toBe("pronta");
  });

  it("visita sem encomendas: lista vazia", async () => {
    const res = await minhas(ana);

    expect(res.status).toBe(200);
    expect(res.body.encomendas).toEqual([]);
  });

  it("sem visita, ou com a visita expirada: 401", async () => {
    expect((await minhas()).status).toBe(401);

    await Sessao.updateMany({}, { expiraEm: new Date(Date.now() - 1000) });
    expect((await minhas(ana)).status).toBe(401);
  });

  it("a sessão do backoffice não serve: 401", async () => {
    await criarUser("gestor", "ativa", "gestor");

    expect((await minhas(await fazerLogin("gestor"))).status).toBe(401);
  });
});