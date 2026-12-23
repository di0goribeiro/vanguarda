
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import type { Server } from "socket.io";
import { io as ligarCliente } from "socket.io-client";
import type { Socket } from "socket.io-client";
import app from "../src/app.js";
import Produto from "../src/models/Produto.js";
import { iniciarSockets } from "../src/sockets/index.js";
import { criarUser, fazerLogin } from "./helpers.js";

let servidor: Server;
let endereco: string;
let clientes: Socket[] = [];

let visita: string; // cookie do visitante
let gestor: string; // cookie do gestor
let produto: string; // id de um produto com 5 em stock

// Um servidor a sério numa porta livre, só para estes testes
beforeAll(async () => {
  const httpServer = createServer(app);
  servidor = iniciarSockets(httpServer);
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  endereco = `http://localhost:${(httpServer.address() as AddressInfo).port}`;
});

beforeEach(async () => {
  visita = await iniciarVisita();
  await criarUser("gestor1", "ativa", "gestor");
  gestor = await fazerLogin("gestor1");
  const elmo = await Produto.create({
    nome: "Mini elmo",
    descricao: "Descrição.",
    categoria: "outros",
    preco: 10,
    stock: 5,
    publicado: true,
  });
  produto = elmo.id;
});

afterEach(() => {
  clientes.forEach((cliente) => cliente.disconnect());
  clientes = [];
});

afterAll(async () => {
  await servidor.close();
});

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function iniciarVisita(): Promise<string> {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

// Liga com estes cookies e guarda o que recebe do evento indicado
async function ouvir(cookie: string, evento: string): Promise<unknown[]> {
  const cliente = ligarCliente(endereco, {
    transports: ["websocket"],
    extraHeaders: { Cookie: cookie },
    forceNew: true,
    reconnection: false,
  });
  clientes.push(cliente);

  const recebidos: unknown[] = [];
  cliente.on(evento, (dados: unknown) => recebidos.push(dados));
  await new Promise<void>((resolve, reject) => {
    cliente.on("connect", resolve);
    cliente.on("connect_error", reject);
  });
  return recebidos;
}

// Faz o checkout e devolve o id da encomenda, ainda por pagar
async function encomendar(qtd = 2): Promise<string> {
  const res = await request(app)
    .post("/api/encomendas")
    .set("Cookie", visita)
    .send({ nome: "Ana Silva", email: "ana@example.com", itens: [{ produto, qtd }] });
  return res.body.encomenda._id;
}

function pagar(id: string) {
  return request(app).post(`/api/encomendas/${id}/pagamento`).set("Cookie", visita).send({ metodo: "cartao" });
}

function mudarEstado(id: string, estado: string) {
  return request(app).patch(`/api/encomendas/${id}/estado`).set("Cookie", gestor).send({ estado });
}

describe("Encomenda nova (evento encomenda-nova)", () => {
  it("o Gestor e o Administrador recebem o número, o nome e o total", async () => {
    await criarUser("admin1", "ativa", "admin");
    const avisosGestor = await ouvir(gestor, "encomenda-nova");
    const avisosAdmin = await ouvir(await fazerLogin("admin1"), "encomenda-nova");

    const id = await encomendar();
    await pagar(id);
    await esperar(200);

    // toEqual: não vai mais nada (nem o email, nem o id da visita)
    expect(avisosGestor).toEqual([{ _id: id, nome: "Ana Silva", total: 20 }]);
    expect(avisosAdmin).toEqual(avisosGestor);
  });

  it("o Utilizador e os visitantes não recebem", async () => {
    await criarUser("ana");
    const avisosUtilizador = await ouvir(await fazerLogin("ana"), "encomenda-nova");
    const avisosVisitante = await ouvir(visita, "encomenda-nova");

    expect((await pagar(await encomendar())).status).toBe(200);
    await esperar(200);

    expect(avisosUtilizador).toEqual([]);
    expect(avisosVisitante).toEqual([]);
  });

  it("não avisa enquanto a encomenda está por pagar", async () => {
    const avisos = await ouvir(gestor, "encomenda-nova");
    await encomendar();
    await esperar(200);

    expect(avisos).toEqual([]);
  });

  it("pagar duas vezes só avisa uma", async () => {
    const avisos = await ouvir(gestor, "encomenda-nova");
    const id = await encomendar();
    await pagar(id);
    expect((await pagar(id)).status).toBe(200);
    await esperar(200);

    expect(avisos).toHaveLength(1);
  });

  it("não avisa se o pagamento falhar por falta de stock", async () => {
    const avisos = await ouvir(gestor, "encomenda-nova");
    const id = await encomendar();
    await Produto.findByIdAndUpdate(produto, { stock: 1 });
    expect((await pagar(id)).status).toBe(409);
    await esperar(200);

    expect(avisos).toEqual([]);
  });
});

describe("Encomenda pronta (evento encomenda-pronta)", () => {
  it("só recebe o visitante que fez a encomenda", async () => {
    const id = await encomendar();
    await pagar(id);
    const avisos = await ouvir(visita, "encomenda-pronta");
    const avisosOutraVisita = await ouvir(await iniciarVisita(), "encomenda-pronta");
    const avisosGestor = await ouvir(gestor, "encomenda-pronta");

    const res = await mudarEstado(id, "pronta");
    await esperar(200);

    expect(res.status).toBe(200);
    expect(res.body.encomenda.estado).toBe("pronta");
    expect(res.body.encomenda).not.toHaveProperty("sessao");
    expect(avisos).toEqual([{ _id: id }]);
    expect(avisosOutraVisita).toEqual([]);
    expect(avisosGestor).toEqual([]);
  });

  it("não avisa quando é entregue, nem quando a mudança é recusada", async () => {
    const id = await encomendar();
    await pagar(id);
    await mudarEstado(id, "pronta");
    const avisos = await ouvir(visita, "encomenda-pronta");

    expect((await mudarEstado(id, "pronta")).status).toBe(409);
    expect((await mudarEstado(id, "entregue")).status).toBe(200);
    await esperar(200);

    expect(avisos).toEqual([]);
  });

  it("a encomenda continua a aparecer ao visitante depois de ficar pronta", async () => {
    const id = await encomendar();
    await pagar(id);
    await mudarEstado(id, "pronta");

    const res = await request(app).get("/api/encomendas/minhas").set("Cookie", visita);
    expect(res.body.encomendas).toMatchObject([{ _id: id, estado: "pronta" }]);
  });
});