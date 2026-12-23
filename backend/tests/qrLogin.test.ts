import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import app from "../src/app.js";
import { loginLimiter } from "../src/middlewares/rateLimit.js";
import QrLogin from "../src/models/QrLogin.js";
import User from "../src/models/User.js";
import { hashToken } from "../src/utils/token.js";
import { PASSWORD, criarUser, fazerLogin } from "./helpers.js";

const ERRO_CODIGO = "Código inválido, expirado ou já usado. Gera um novo no Perfil.";

// Dispositivo A: pede um código e lê a imagem, como faria a câmara. Devolve o token.
async function gerarCodigo(cookie: string): Promise<string> {
  const res = await request(app).post("/api/auth/qr").set("Cookie", cookie);
  expect(res.status).toBe(201);

  const png = PNG.sync.read(Buffer.from(res.body.imagem.split(",")[1], "base64"));
  const codigo = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return codigo?.data ?? "";
}

// Dispositivo B: envia o token lido (sem cookie)
function entrarComQr(token: unknown) {
  return request(app).post("/api/auth/qr/login").send({ token });
}

// O limite de tentativas conta por IP: recomeça em cada teste
beforeEach(async () => {
  for (const ip of ["127.0.0.1", "::ffff:127.0.0.1", "::1"]) await loginLimiter.resetKey(ip);
});

describe("Gerar o QR Code de login", () => {
  it("sem sessão: 401", async () => {
    const res = await request(app).post("/api/auth/qr");

    expect(res.status).toBe(401);
  });

  it("devolve a imagem e 60 segundos, sem mostrar o token no JSON", async () => {
    await criarUser("ana");
    const res = await request(app).post("/api/auth/qr").set("Cookie", await fazerLogin("ana"));

    expect(res.status).toBe(201);
    expect(res.body.segundos).toBe(60);
    expect(res.body.imagem).toMatch(/^data:image\/png;base64,/);
    expect(Object.keys(res.body)).toEqual(["imagem", "segundos"]);
  });

  it("na BD fica só o hash, com validade de 60 segundos", async () => {
    const user = await criarUser("ana");
    const antes = Date.now();
    const token = await gerarCodigo(await fazerLogin("ana"));

    const guardado = await QrLogin.findOne({ user: user.id });
    expect(guardado?.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(guardado)).not.toContain(token);
    expect(guardado?.usado).toBe(false);

    const validade = guardado!.expiraEm.getTime() - antes;
    expect(validade).toBeGreaterThanOrEqual(60_000);
    expect(validade).toBeLessThan(75_000); // folga para o tempo do próprio teste
  });

  it("a coleção tem o índice TTL em expiraEm", async () => {
    await QrLogin.init(); // espera que os índices estejam criados
    const indices = await QrLogin.collection.indexes();

    expect(indices).toContainEqual(expect.objectContaining({ key: { expiraEm: 1 }, expireAfterSeconds: 0 }));
  });
});

describe("Entrar com o QR Code", () => {
  it("cria a sessão no outro dispositivo com a mesma conta e perfil", async () => {
    await criarUser("ana", "ativa", "gestor");
    const token = await gerarCodigo(await fazerLogin("ana"));

    const res = await entrarComQr(token);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: "ana", perfil: "gestor" });
    expect(res.body.user.tokenVersion).toBeUndefined();

    const cookie = (res.headers["set-cookie"] as unknown as string[])[0];
    expect(cookie).toContain("HttpOnly");
    const perfil = await request(app).get("/api/me").set("Cookie", cookie.split(";")[0]);
    expect(perfil.status).toBe(200);
    expect(perfil.body.user.username).toBe("ana");
  });

  it("a sessão do primeiro dispositivo continua aberta", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");
    await entrarComQr(await gerarCodigo(cookie));

    const res = await request(app).get("/api/me").set("Cookie", cookie);
    expect(res.status).toBe(200);
  });

  it("token reutilizado: 401 e sem cookie", async () => {
    await criarUser("ana");
    const token = await gerarCodigo(await fazerLogin("ana"));
    await entrarComQr(token);

    const res = await entrarComQr(token);
    expect(res.status).toBe(401);
    expect(res.body.erro).toBe(ERRO_CODIGO);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("dois dispositivos ao mesmo tempo: só um entra", async () => {
    await criarUser("ana");
    const token = await gerarCodigo(await fazerLogin("ana"));

    const respostas = await Promise.all([entrarComQr(token), entrarComQr(token)]);
    expect(respostas.map((r) => r.status).sort()).toEqual([200, 401]);
  });

  it("token expirado: 401", async () => {
    const user = await criarUser("ana");
    const token = await gerarCodigo(await fazerLogin("ana"));
    // Faz de conta que já passaram os 60 segundos
    await QrLogin.updateOne({ user: user.id }, { expiraEm: new Date(Date.now() - 1000) });

    const res = await entrarComQr(token);
    expect(res.status).toBe(401);
    expect(res.body.erro).toBe(ERRO_CODIGO);
  });

  it("token que não existe: 401", async () => {
    const res = await entrarComQr("a".repeat(43));

    expect(res.status).toBe(401);
    expect(res.body.erro).toBe(ERRO_CODIGO);
  });

  it.each([
    ["o endereço do QR de um ponto", "http://localhost:5173/guia/pontos/507f1f77bcf86cd799439011"],
    ["um objeto", { $ne: null }],
    ["nada", undefined],
  ])("%s: 400", async (_nome, token) => {
    const res = await entrarComQr(token);

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe("token");
  });

  it("gerar um código novo anula o anterior", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");
    const antigo = await gerarCodigo(cookie);
    const novo = await gerarCodigo(cookie);

    expect((await entrarComQr(antigo)).status).toBe(401);
    expect((await entrarComQr(novo)).status).toBe(200);
  });

  it("conta desativada depois de gerar: 403", async () => {
    const user = await criarUser("ana");
    const token = await gerarCodigo(await fazerLogin("ana"));
    await User.findByIdAndUpdate(user.id, { estado: "desativada" });

    const res = await entrarComQr(token);
    expect(res.status).toBe(403);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("depois do logout, um código por usar deixa de servir", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");
    const token = await gerarCodigo(cookie);
    await request(app).post("/api/auth/logout").set("Cookie", cookie);

    expect((await entrarComQr(token)).status).toBe(401);
  });

  it("depois de mudar a password, um código por usar deixa de servir", async () => {
    await criarUser("ana");
    const cookie = await fazerLogin("ana");
    const token = await gerarCodigo(cookie);
    const mudar = await request(app)
      .put("/api/me/password")
      .set("Cookie", cookie)
      .send({ passwordAtual: PASSWORD, passwordNova: "NovaPassword456" });
    expect(mudar.status).toBe(200);

    expect((await entrarComQr(token)).status).toBe(401);
  });

  it("6.ª tentativa falhada no mesmo minuto: 429", async () => {
    for (let i = 1; i <= 5; i++) {
      expect((await entrarComQr("a".repeat(43))).status).toBe(401);
    }

    expect((await entrarComQr("a".repeat(43))).status).toBe(429);
  });
});