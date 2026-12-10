import { describe, it, expect } from "vitest";
import request from "supertest";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import app from "../src/app.js";
import Ponto from "../src/models/Ponto.js";
import Sala from "../src/models/Sala.js";
import { urlPublicaPonto } from "../src/controllers/pontoController.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Cria uma sala e um ponto (em rascunho por defeito)
async function criarPonto(publicado = false) {
  const sala = await Sala.create({
    nome: "Sala 1 · Idade Média",
    descricao: "Espadas, machados e armas de haste dos séculos XI a XV.",
    piso: 0,
    publicado: true,
  });
  return Ponto.create({
    titulo: "Espada longa",
    descricao: "Espada de lâmina reta e dois gumes.",
    categoria: "armas-brancas",
    sala: sala.id,
    publicado,
  });
}

// Lê o QR Code de uma imagem PNG (como faria a câmara) e devolve o texto
function lerQr(png: Buffer): string | undefined {
  const imagem = PNG.sync.read(png);
  const codigo = jsQR(new Uint8ClampedArray(imagem.data), imagem.width, imagem.height);
  return codigo?.data;
}

async function entrar() {
  await criarUser("utilizador");
  return fazerLogin("utilizador");
}

describe("QR Code dos pontos", () => {
  it("sem sessão: 401", async () => {
    const ponto = await criarPonto();

    const res = await request(app).get(`/api/pontos/${ponto.id}/qrcode`);

    expect(res.status).toBe(401);
  });

  it("Utilizador descarrega um PNG que abre /guia/pontos/:id (mesmo em rascunho)", async () => {
    const cookie = await entrar();
    const ponto = await criarPonto(false);

    const res = await request(app).get(`/api/pontos/${ponto.id}/qrcode`).set("Cookie", cookie);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
    expect(res.headers["content-disposition"]).toContain(`qrcode-ponto-${ponto.id}.png`);
    expect(lerQr(res.body)).toBe(urlPublicaPonto(ponto.id));
    expect(lerQr(res.body)).toMatch(new RegExp(`/guia/pontos/${ponto.id}$`));
  });

  it("o id lido no QR abre o ponto publicado para o visitante", async () => {
    const cookie = await entrar();
    const ponto = await criarPonto(true);

    const qr = await request(app).get(`/api/pontos/${ponto.id}/qrcode`).set("Cookie", cookie);
    const id = lerQr(qr.body)?.split("/").pop();

    // Sem cookie: é o que a página pública /guia/pontos/:id vai pedir à API
    const res = await request(app).get(`/api/pontos/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.ponto.titulo).toBe("Espada longa");
  });

  it("ponto inexistente ou id inválido: 404", async () => {
    const cookie = await entrar();

    const inexistente = await request(app)
      .get("/api/pontos/507f1f77bcf86cd799439011/qrcode")
      .set("Cookie", cookie);
    const invalido = await request(app).get("/api/pontos/abc/qrcode").set("Cookie", cookie);

    expect(inexistente.status).toBe(404);
    expect(invalido.status).toBe(404);
  });
});