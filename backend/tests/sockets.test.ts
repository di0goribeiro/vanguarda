import { describe, it, expect, beforeAll, afterEach, afterAll } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import jwt from "jsonwebtoken";
import type { Server } from "socket.io";
import { io as ligarCliente } from "socket.io-client";
import type { Socket } from "socket.io-client";
import app from "../src/app.js";
import config from "../src/config/config.js";
import Sessao from "../src/models/Sessao.js";
import User from "../src/models/User.js";
import { iniciarSockets, SALA_GESTAO, SALA_STAFF, salaSessao } from "../src/sockets/index.js";
import { criarUser, fazerLogin, PASSWORD } from "./helpers.js";

let servidor: Server;
let endereco: string;
let clientes: Socket[] = [];

// Um servidor a sério numa porta livre, só para estes testes
beforeAll(async () => {
  const httpServer = createServer(app);
  servidor = iniciarSockets(httpServer);
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  endereco = `http://localhost:${(httpServer.address() as AddressInfo).port}`;
});

afterEach(() => {
  clientes.forEach((cliente) => cliente.disconnect());
  clientes = [];
});

afterAll(async () => {
  await servidor.close();
});

// Tenta ligar com os cookies indicados. Se for recusado, dá erro com a mensagem do servidor.
function ligar(cookie = "", transporte: "websocket" | "polling" = "websocket"): Promise<Socket> {
  const cliente = ligarCliente(endereco, {
    transports: [transporte],
    extraHeaders: { Cookie: cookie },
    forceNew: true,
    reconnection: false,
  });
  clientes.push(cliente);

  return new Promise((resolve, reject) => {
    cliente.on("connect", () => resolve(cliente));
    cliente.on("connect_error", reject);
  });
}

// Espera que o servidor termine a ligação
function esperarFim(cliente: Socket): Promise<string> {
  return new Promise((resolve) => cliente.on("disconnect", resolve));
}

// Guarda as mensagens "teste" que o cliente recebe
function ouvir(cliente: Socket): string[] {
  const recebidas: string[] = [];
  cliente.on("teste", (texto: string) => recebidas.push(texto));
  return recebidas;
}

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Salas de uma ligação, vistas do lado do servidor (sem a sala automática com o id da ligação)
function salasDe(cliente: Socket): string[] {
  const id = cliente.id as string;
  const salas = servidor.sockets.sockets.get(id)?.rooms ?? new Set<string>();
  return [...salas].filter((sala) => sala !== id);
}

async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return { cookie: cookies[0].split(";")[0], id: res.body.sessao._id as string };
}

const RECUSADA = "Sessão em falta ou expirada.";

describe("Ligação recusada sem sessão válida", () => {
  it.each(["websocket", "polling"] as const)("sem cookies (%s)", async (transporte) => {
    await expect(ligar("", transporte)).rejects.toThrow(RECUSADA);
  });

  it("cookies inventados", async () => {
    await expect(ligar("token=abc; visita=abc")).rejects.toThrow(RECUSADA);
  });

  it("token assinado com outro segredo", async () => {
    const user = await criarUser("ana");
    const falso = jwt.sign({ id: user.id, tokenVersion: 0 }, "segredo-errado", { expiresIn: 60 });

    await expect(ligar(`token=${falso}`)).rejects.toThrow(RECUSADA);
  });

  it("token expirado", async () => {
    const user = await criarUser("ana");
    const expirado = jwt.sign({ id: user.id, tokenVersion: 0 }, config.secret, { expiresIn: -60 });

    await expect(ligar(`token=${expirado}`)).rejects.toThrow(RECUSADA);
  });

  it("token antigo, depois do logout", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");
    await request(app).post("/api/auth/logout").set("Cookie", cookie);

    await expect(ligar(cookie)).rejects.toThrow(RECUSADA);
  });

  it("conta desativada", async () => {
    const user = await criarUser("ana");
    const cookie = await fazerLogin("ana");
    await User.findByIdAndUpdate(user.id, { estado: "desativada" });

    await expect(ligar(cookie)).rejects.toThrow(RECUSADA);
  });

  it("visita expirada", async () => {
    const visita = await iniciarVisita();
    await Sessao.findByIdAndUpdate(visita.id, { expiraEm: new Date(Date.now() - 1000) });

    await expect(ligar(visita.cookie)).rejects.toThrow(RECUSADA);
  });
});

describe("Salas", () => {
  
  it("o Utilizador entra em staff, mas não em gestao", async () => {
    const user = await criarUser("ana");
    const cliente = await ligar(await fazerLogin("ana"));

    expect(salasDe(cliente)).toEqual([SALA_STAFF, `user:${user.id}`]);
  });

  it.each(["gestor", "admin"] as const)("%s entra em staff e em gestao", async (perfil) => {
    const user = await criarUser("ana", "ativa", perfil);
    const cliente = await ligar(await fazerLogin("ana"));

    expect(salasDe(cliente)).toEqual([SALA_STAFF, `user:${user.id}`, SALA_GESTAO]);
  });

  it.each(["websocket", "polling"] as const)("o visitante só entra na sala da sua visita (%s)", async (transporte) => {
    const visita = await iniciarVisita();
    const cliente = await ligar(visita.cookie, transporte);

    expect(salasDe(cliente)).toEqual([salaSessao(visita.id)]);
  });

  it("com conta e visita no mesmo browser entra nas duas", async () => {
    await criarUser("ana");
    const visita = await iniciarVisita();
    const cliente = await ligar(`${await fazerLogin("ana")}; ${visita.cookie}`);

    expect(salasDe(cliente)).toContain(SALA_STAFF);
    expect(salasDe(cliente)).toContain(salaSessao(visita.id));
  });

  it("cada um só recebe o que é da sua sala", async () => {
    await criarUser("ana");
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    const staff = ouvir(await ligar(await fazerLogin("ana")));
    const visitanteA = ouvir(await ligar(visitaA.cookie));
    const visitanteB = ouvir(await ligar(visitaB.cookie));

    servidor.to(SALA_STAFF).emit("teste", "para a equipa");
    servidor.to(salaSessao(visitaA.id)).emit("teste", "para o visitante A");
    await esperar(200);

    expect(staff).toEqual(["para a equipa"]);
    expect(visitanteA).toEqual(["para o visitante A"]);
    expect(visitanteB).toEqual([]);
  });
});

describe("A ligação termina com a sessão", () => {
  it("logout: desliga essa conta e mais ninguém", async () => {
    await criarUser("ana");
    await criarUser("rui");
    const cookie = await fazerLogin("ana");
    const ana = await ligar(cookie);
    const rui = await ligar(await fazerLogin("rui"));
    const fim = esperarFim(ana);

    await request(app).post("/api/auth/logout").set("Cookie", cookie);
    await fim;

    expect(ana.connected).toBe(false);
    expect(rui.connected).toBe(true);
  });

  it("password alterada", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");
    const ana = await ligar(cookie);
    const fim = esperarFim(ana);

    const res = await request(app)
      .put("/api/me/password")
      .set("Cookie", cookie)
      .send({ passwordAtual: PASSWORD, passwordNova: "OutraPass456" });
    expect(res.status).toBe(200);
    await fim;

    expect(ana.connected).toBe(false);
  });

  it.each([
    ["conta desativada", "desativar", {}],
    ["perfil mudado", "perfil", { perfil: "gestor" }],
  ])("%s pelo Administrador", async (_nome, rota, corpo) => {
    const user = await criarUser("ana");
    await criarUser("chefe", "ativa", "admin");
    const ana = await ligar(await fazerLogin("ana"));
    const fim = esperarFim(ana);

    const res = await request(app)
      .patch(`/api/users/${user.id}/${rota}`)
      .set("Cookie", await fazerLogin("chefe"))
      .send(corpo);
    expect(res.status).toBe(200);
    await fim;

    expect(ana.connected).toBe(false);
  });

  it("token que expira com a ligação aberta", async () => {
    const user = await criarUser("ana");
    const token = jwt.sign({ id: user.id, tokenVersion: 0 }, config.secret, { expiresIn: 2 });
    const ana = await ligar(`token=${token}`);
    await esperarFim(ana);

    expect(ana.connected).toBe(false);
  });

  it("visita que expira com a ligação aberta", async () => {
    const visita = await iniciarVisita();
    await Sessao.findByIdAndUpdate(visita.id, { expiraEm: new Date(Date.now() + 1000) });
    const cliente = await ligar(visita.cookie);
    await esperarFim(cliente);

    expect(cliente.connected).toBe(false);
  });
});