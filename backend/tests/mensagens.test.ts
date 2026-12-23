import { describe, it, expect, beforeAll, afterEach, afterAll } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import type { Server } from "socket.io";
import { io as ligarCliente } from "socket.io-client";
import type { Socket } from "socket.io-client";
import app from "../src/app.js";
import Mensagem from "../src/models/Mensagem.js";
import Sessao from "../src/models/Sessao.js";
import { iniciarSockets } from "../src/sockets/index.js";
import { criarUser, fazerLogin } from "./helpers.js";

let servidor: Server;
let endereco: string;
let clientes: Socket[] = [];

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

interface MensagemRecebida {
  _id: string;
  texto: string;
}

// Liga ao Socket.io e devolve a lista onde vão caindo as mensagens recebidas
async function ouvir(cookie: string): Promise<MensagemRecebida[]> {
  const cliente = ligarCliente(endereco, {
    transports: ["websocket"],
    extraHeaders: { Cookie: cookie },
    forceNew: true,
    reconnection: false,
  });
  clientes.push(cliente);

  const recebidas: MensagemRecebida[] = [];
  cliente.on("mensagem", (mensagem: MensagemRecebida) => recebidas.push(mensagem));
  await new Promise<void>((resolve, reject) => {
    cliente.on("connect", () => resolve());
    cliente.on("connect_error", reject);
  });
  return recebidas;
}

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return { cookie: cookies[0].split(";")[0], id: res.body.sessao._id as string };
}

async function entrar(username: string, perfil: "utilizador" | "gestor" | "admin" = "utilizador") {
  await criarUser(username, "ativa", perfil);
  return fazerLogin(username);
}

const enviar = (cookie: string, texto: unknown) =>
  request(app).post("/api/mensagens").set("Cookie", cookie).send({ texto });

const responder = (cookie: string, id: string, texto: unknown) =>
  request(app).post(`/api/mensagens/conversas/${id}`).set("Cookie", cookie).send({ texto });

const ler = (cookie: string, caminho: string) => request(app).get(`/api/mensagens/${caminho}`).set("Cookie", cookie);

describe("Histórico", () => {
  it("as mensagens continuam lá depois de recarregar, para o visitante e para a equipa", async () => {
    const visita = await iniciarVisita();
    const equipa = await entrar("ana");
    await enviar(visita.cookie, "Onde fica a sala das armaduras?");
    await responder(equipa, visita.id, "No primeiro andar.");
    await enviar(visita.cookie, "Obrigado!");

    const textos = ["Onde fica a sala das armaduras?", "No primeiro andar.", "Obrigado!"];
    const doVisitante = await ler(visita.cookie, "minhas");
    const daEquipa = await ler(equipa, `conversas/${visita.id}`);

    expect(doVisitante.body.mensagens.map((m: MensagemRecebida) => m.texto)).toEqual(textos);
    expect(daEquipa.body.mensagens).toEqual(doVisitante.body.mensagens);
    expect(daEquipa.body.sessao._id).toBe(visita.id);
    expect(daEquipa.body.sessao).not.toHaveProperty("tokenHash");
  });

  it("começa vazio", async () => {
    const visita = await iniciarVisita();
    const res = await ler(visita.cookie, "minhas");

    expect(res.status).toBe(200);
    expect(res.body.mensagens).toEqual([]);
  });

  it("um visitante nunca vê a conversa de outro", async () => {
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    await enviar(visitaA.cookie, "Só para a equipa");

    expect((await ler(visitaB.cookie, "minhas")).body.mensagens).toEqual([]);
  });

  it("de quem respondeu só mostra o nome", async () => {
    const visita = await iniciarVisita();
    await responder(await entrar("ana"), visita.id, "Olá!");

    const [mensagem] = (await ler(visita.cookie, "minhas")).body.mensagens;
    expect(mensagem.autorTipo).toBe("staff");
    expect(mensagem.autor).toEqual({ _id: expect.any(String), nome: "Teste" });
  });
});

describe("Enviar", () => {
  it("o visitante não consegue escolher o autor nem a conversa", async () => {
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    const res = await request(app)
      .post("/api/mensagens")
      .set("Cookie", visitaA.cookie)
      .send({ texto: "Olá", autorTipo: "staff", sessao: visitaB.id, lidaPeloStaff: true });

    expect(res.status).toBe(201);
    expect(res.body.mensagem).toMatchObject({ sessao: visitaA.id, autorTipo: "visitante", lidaPeloStaff: false });
  });

  it.each([
    ["vazia", ""],
    ["só com espaços", "   "],
    ["com mais de 1000 caracteres", "a".repeat(1001)],
    ["que não é texto", { $ne: "" }],
    ["em falta", undefined],
  ])("mensagem %s dá 400 e não é guardada", async (_nome, texto) => {
    const visita = await iniciarVisita();
    const equipa = await entrar("ana");

    expect((await enviar(visita.cookie, texto)).status).toBe(400);
    expect((await responder(equipa, visita.id, texto)).status).toBe(400);
    expect(await Mensagem.countDocuments()).toBe(0);
  });

  it("aceita 1000 caracteres e tira os espaços das pontas", async () => {
    const visita = await iniciarVisita();
    const res = await enviar(visita.cookie, `  ${"a".repeat(1000)}  `);

    expect(res.status).toBe(201);
    expect(res.body.mensagem.texto).toHaveLength(1000);
  });

  it("a 21.ª mensagem no mesmo minuto dá 429, só para esse visitante", async () => {
    const visita = await iniciarVisita();
    const outra = await iniciarVisita();
    for (let i = 0; i < 20; i++) {
      expect((await enviar(visita.cookie, `Mensagem ${i}`)).status).toBe(201);
    }

    expect((await enviar(visita.cookie, "A mais")).status).toBe(429);
    expect((await enviar(outra.cookie, "Olá")).status).toBe(201);
  });
});

describe("Permissões", () => {
  it.each(["utilizador", "gestor", "admin"] as const)("%s pode responder", async (perfil) => {
    const visita = await iniciarVisita();
    const res = await responder(await entrar("ana", perfil), visita.id, "Olá!");

    expect(res.status).toBe(201);
    expect(res.body.mensagem).toMatchObject({ autorTipo: "staff", lidaPeloStaff: true, lidaPeloVisitante: false });
  });

  it("o visitante não entra nas rotas da equipa (403)", async () => {
    const { cookie, id } = await iniciarVisita();

    expect((await ler(cookie, "conversas")).status).toBe(403);
    expect((await ler(cookie, `conversas/${id}`)).status).toBe(403);
    expect((await responder(cookie, id, "Olá")).status).toBe(403);
    expect((await request(app).patch(`/api/mensagens/conversas/${id}/lidas`).set("Cookie", cookie)).status).toBe(403);
  });

  it("sem sessão dá sempre 401", async () => {
    const { id } = await iniciarVisita();
    const respostas = await Promise.all([
      request(app).post("/api/mensagens").send({ texto: "Olá" }),
      request(app).get("/api/mensagens/minhas"),
      request(app).patch("/api/mensagens/minhas/lidas"),
      request(app).get("/api/mensagens/conversas"),
      request(app).get(`/api/mensagens/conversas/${id}`),
      request(app).post(`/api/mensagens/conversas/${id}`).send({ texto: "Olá" }),
      request(app).patch(`/api/mensagens/conversas/${id}/lidas`),
    ]);

    expect(respostas.map((res) => res.status)).toEqual([401, 401, 401, 401, 401, 401, 401]);
  });

  it("a equipa sem visita iniciada não envia como visitante (401)", async () => {
    expect((await enviar(await entrar("ana"), "Olá")).status).toBe(401);
  });

  it.each(["abc", "6763c0f1a2b3c4d5e6f70812"])("conversa que não existe (%s) dá 404", async (id) => {
    const equipa = await entrar("ana");

    expect((await ler(equipa, `conversas/${id}`)).status).toBe(404);
    expect((await responder(equipa, id, "Olá")).status).toBe(404);
  });

  it("visita terminada: a equipa ainda lê, mas já não responde (409)", async () => {
    const visita = await iniciarVisita();
    const equipa = await entrar("ana");
    await enviar(visita.cookie, "Olá");
    await Sessao.findByIdAndUpdate(visita.id, { expiraEm: new Date(Date.now() - 1000) });

    expect((await ler(equipa, `conversas/${visita.id}`)).body.mensagens).toHaveLength(1);
    expect((await responder(equipa, visita.id, "Olá")).status).toBe(409);
    expect((await enviar(visita.cookie, "Ainda aí?")).status).toBe(401);
  });
});

describe("Conversas e mensagens por ler", () => {
  it("a mais recente vem primeiro, com a última mensagem e as que faltam ler", async () => {
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    const equipa = await entrar("ana");
    await enviar(visitaA.cookie, "A1");
    await enviar(visitaB.cookie, "B1");
    await enviar(visitaB.cookie, "B2");
    await responder(equipa, visitaA.id, "Resposta a A");

    const { body } = await ler(equipa, "conversas");
    expect(body).toMatchObject({ total: 2, pagina: 1, totalPaginas: 1 });
    expect(body.conversas).toMatchObject([
      { _id: visitaA.id, ultimaMensagem: "Resposta a A", ultimoAutorTipo: "staff", porLer: 1 },
      { _id: visitaB.id, ultimaMensagem: "B2", ultimoAutorTipo: "visitante", porLer: 2 },
    ]);
  });

  it("paginação", async () => {
    const equipa = await entrar("ana");
    for (const texto of ["1", "2", "3"]) await enviar((await iniciarVisita()).cookie, texto);

    const { body } = await ler(equipa, "conversas?page=2&limit=2");
    expect(body).toMatchObject({ total: 3, pagina: 2, limite: 2, totalPaginas: 2 });
    expect(body.conversas.map((c: { ultimaMensagem: string }) => c.ultimaMensagem)).toEqual(["1"]);
    expect((await ler(equipa, "conversas?page=0")).status).toBe(400);
  });

  it("marcar como lida só mexe nessa conversa e só no lado da equipa", async () => {
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    const equipa = await entrar("ana");
    await enviar(visitaA.cookie, "A1");
    await enviar(visitaB.cookie, "B1");
    await responder(equipa, visitaA.id, "Resposta");

    const res = await request(app).patch(`/api/mensagens/conversas/${visitaA.id}/lidas`).set("Cookie", equipa);
    expect(res.status).toBe(200);
    expect(await Mensagem.countDocuments({ sessao: visitaA.id, lidaPeloStaff: false })).toBe(0);
    expect(await Mensagem.countDocuments({ sessao: visitaA.id, lidaPeloVisitante: false })).toBe(1);
    expect(await Mensagem.countDocuments({ sessao: visitaB.id, lidaPeloStaff: false })).toBe(1);
  });

  it("o visitante só marca como lidas as da sua conversa", async () => {
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    const equipa = await entrar("ana");
    await responder(equipa, visitaA.id, "Para A");
    await responder(equipa, visitaB.id, "Para B");

    const res = await request(app).patch("/api/mensagens/minhas/lidas").set("Cookie", visitaA.cookie);
    expect(res.status).toBe(200);
    expect(await Mensagem.countDocuments({ sessao: visitaA.id, lidaPeloVisitante: false })).toBe(0);
    expect(await Mensagem.countDocuments({ sessao: visitaB.id, lidaPeloVisitante: false })).toBe(1);
  });
});

describe("Tempo real", () => {
  it("a mensagem do visitante chega à equipa em menos de 2 s, e não aos outros visitantes", async () => {
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    const equipa = await ouvir(await entrar("ana"));
    const visitanteA = await ouvir(visitaA.cookie);
    const visitanteB = await ouvir(visitaB.cookie);

    const res = await enviar(visitaA.cookie, "Olá!");
    await expect.poll(() => equipa.length, { timeout: 2000 }).toBe(1);
    await expect.poll(() => visitanteA.length, { timeout: 2000 }).toBe(1);
    await esperar(100);

    // O evento leva exatamente a mesma mensagem que a API devolve
    expect(equipa).toEqual([res.body.mensagem]);
    expect(visitanteA).toEqual([res.body.mensagem]);
    expect(visitanteB).toEqual([]);
  });

  it("a resposta chega ao visitante certo e ao resto da equipa", async () => {
    const visitaA = await iniciarVisita();
    const visitaB = await iniciarVisita();
    const cookieAna = await entrar("ana");
    const rui = await ouvir(await entrar("rui", "gestor"));
    const visitanteA = await ouvir(visitaA.cookie);
    const visitanteB = await ouvir(visitaB.cookie);

    const res = await responder(cookieAna, visitaA.id, "Olá! Em que posso ajudar?");
    await expect.poll(() => visitanteA.length, { timeout: 2000 }).toBe(1);
    await expect.poll(() => rui.length, { timeout: 2000 }).toBe(1);
    await esperar(100);

    expect(visitanteA).toEqual([res.body.mensagem]);
    expect(rui).toEqual([res.body.mensagem]);
    expect(visitanteB).toEqual([]);
  });

  it("com conta e visita no mesmo browser, a mensagem só chega uma vez", async () => {
    const visita = await iniciarVisita();
    const recebidas = await ouvir(`${await entrar("ana")}; ${visita.cookie}`);

    await enviar(visita.cookie, "Olá!");
    await expect.poll(() => recebidas.length, { timeout: 2000 }).toBe(1);
    await esperar(200);

    expect(recebidas).toHaveLength(1);
  });

  it("uma mensagem recusada não é enviada a ninguém", async () => {
    const visita = await iniciarVisita();
    const equipa = await ouvir(await entrar("ana"));

    await enviar(visita.cookie, "");
    await esperar(200);

    expect(equipa).toEqual([]);
  });
});