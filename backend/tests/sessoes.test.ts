import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Sessao from "../src/models/Sessao.js";
import { hashToken } from "../src/utils/token.js";
import { criarUser, fazerLogin } from "./helpers.js";

const MSG_403 = "A sessão de visitante não dá acesso ao backoffice.";

// Inicia a visita e devolve o cookie (ex.: "visita=...") e o token
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  const cookie = cookies[0].split(";")[0];
  return { res, cookie, token: cookie.split("=")[1] };
}

describe("Iniciar visita (POST /api/sessoes)", () => {
  it("cria a sessão: 201, cookie httpOnly e expira em 12 horas", async () => {
    const { res } = await iniciarVisita();

    expect(res.status).toBe(201);
    const setCookie = (res.headers["set-cookie"] as unknown as string[])[0];
    expect(setCookie).toMatch(/^visita=/);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Max-Age=43200");

    const { iniciadaEm, expiraEm } = res.body.sessao;
    const horas = (new Date(expiraEm).getTime() - new Date(iniciadaEm).getTime()) / 3600000;
    expect(horas).toBe(12);
  });

  it("na BD fica só o hash do token, e a resposta não traz o token nem o hash", async () => {
    const { res, token } = await iniciarVisita();

    const guardada = await Sessao.findById(res.body.sessao._id).select("+tokenHash");
    expect(guardada?.tokenHash).toBe(hashToken(token));
    expect(guardada?.tokenHash).not.toBe(token);

    expect(res.body.sessao.tokenHash).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(token);
  });

  it("com a visita já iniciada: 200 e devolve a mesma sessão (não cria outra)", async () => {
    const { res, cookie } = await iniciarVisita();

    const outra = await request(app).post("/api/sessoes").set("Cookie", cookie);

    expect(outra.status).toBe(200);
    expect(outra.body.sessao._id).toBe(res.body.sessao._id);
    expect(await Sessao.countDocuments()).toBe(1);
  });

  it("cookie inventado: cria uma sessão nova", async () => {
    const res = await request(app).post("/api/sessoes").set("Cookie", "visita=inventado");

    expect(res.status).toBe(201);
    expect(await Sessao.countDocuments()).toBe(1);
  });

  it("sessão expirada: cria uma sessão nova", async () => {
    const { res, cookie } = await iniciarVisita();
    await Sessao.findByIdAndUpdate(res.body.sessao._id, { expiraEm: new Date(Date.now() - 1000) });

    const nova = await request(app).post("/api/sessoes").set("Cookie", cookie);

    expect(nova.status).toBe(201);
    expect(nova.body.sessao._id).not.toBe(res.body.sessao._id);
  });
});

describe("Sessão atual (GET /api/sessoes/atual)", () => {
  it("com a visita iniciada: 200", async () => {
    const { res, cookie } = await iniciarVisita();

    const atual = await request(app).get("/api/sessoes/atual").set("Cookie", cookie);

    expect(atual.status).toBe(200);
    expect(atual.body.sessao._id).toBe(res.body.sessao._id);
  });

  it("sem visita: 401", async () => {
    const res = await request(app).get("/api/sessoes/atual");

    expect(res.status).toBe(401);
    expect(res.body.erro).toBe("Visita não iniciada ou expirada. Inicia a visita.");
  });

  it("sessão expirada: 401", async () => {
    const { res, cookie } = await iniciarVisita();
    await Sessao.findByIdAndUpdate(res.body.sessao._id, { expiraEm: new Date(Date.now() - 1000) });

    const atual = await request(app).get("/api/sessoes/atual").set("Cookie", cookie);

    expect(atual.status).toBe(401);
  });

  it("o cookie de login da equipa não serve como visita: 401", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");

    const res = await request(app).get("/api/sessoes/atual").set("Cookie", cookie);

    expect(res.status).toBe(401);
  });
});

describe("Visitante não acede ao backoffice (403)", () => {
  it.each([
    ["get", "/api/me"],
    ["get", "/api/users"],
    ["put", "/api/museu"],
    ["post", "/api/salas"],
    ["post", "/api/pontos"],
    ["post", "/api/percursos"],
    ["post", "/api/uploads/imagens"],
    ["get", "/api/pontos/000000000000000000000000/qrcode"],
  ] as const)("%s %s: 403", async (metodo, url) => {
    const { cookie } = await iniciarVisita();

    const res = await request(app)[metodo](url).set("Cookie", cookie).send({});

    expect(res.status).toBe(403);
    expect(res.body.erro).toBe(MSG_403);
  });

  it("token de visitante posto no cookie do login: 401", async () => {
    const { token } = await iniciarVisita();

    const res = await request(app).get("/api/me").set("Cookie", `token=${token}`);

    expect(res.status).toBe(401);
  });

  it("visita expirada: 401 (como sem sessão)", async () => {
    const { res, cookie } = await iniciarVisita();
    await Sessao.findByIdAndUpdate(res.body.sessao._id, { expiraEm: new Date(Date.now() - 1000) });

    const me = await request(app).get("/api/me").set("Cookie", cookie);

    expect(me.status).toBe(401);
    expect(me.body.erro).toBe("Sessão em falta. Faz login.");
  });

  it("o visitante continua a ver o guia: 200", async () => {
    const { cookie } = await iniciarVisita();

    const res = await request(app).get("/api/salas").set("Cookie", cookie);

    expect(res.status).toBe(200);
  });

  it("conta da equipa com visita iniciada no mesmo browser: entra no backoffice", async () => {
    await criarUser("adm", "ativa", "admin");
    const login = await fazerLogin("adm");
    const { cookie } = await iniciarVisita();

    const res = await request(app).get("/api/users").set("Cookie", [login, cookie]);

    expect(res.status).toBe(200);
  });
});