import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import { rm } from "node:fs/promises";
import app from "../src/app.js";
import config from "../src/config/config.js";
import Sala from "../src/models/Sala.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Ficheiros falsos pequenos, só com os primeiros bytes certos
const PNG = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(100)]);
const PDF = Buffer.from("%PDF-1.7\n%teste\n");
const EXE = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(100)]);

async function entrar() {
  await criarUser("utilizador");
  return fazerLogin("utilizador");
}

// No fim apaga a pasta temporária dos testes
afterAll(async () => {
  await rm(config.pastaUploads, { recursive: true, force: true });
});

describe("Uploads", () => {
  it("sem sessão: 401", async () => {
    const res = await request(app)
      .post("/api/uploads/imagens")
      .attach("ficheiro", PNG, { filename: "foto.png", contentType: "image/png" });

    expect(res.status).toBe(401);
  });

  it("imagem PNG: 201, devolve o url e a imagem fica disponível", async () => {
    const cookie = await entrar();

    const res = await request(app)
      .post("/api/uploads/imagens")
      .set("Cookie", cookie)
      .attach("ficheiro", PNG, { filename: "foto.png", contentType: "image/png" });

    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^\/uploads\/[\w-]+\.png$/);

    const imagem = await request(app).get(res.body.url);
    expect(imagem.status).toBe(200);
    expect(imagem.headers["cross-origin-resource-policy"]).toBe("cross-origin");
  });

  it("PDF: 201 e é servido para descarregar", async () => {
    const cookie = await entrar();

    const res = await request(app)
      .post("/api/uploads/documentos")
      .set("Cookie", cookie)
      .attach("ficheiro", PDF, { filename: "ficha.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/\.pdf$/);

    const pdf = await request(app).get(res.body.url);
    expect(pdf.headers["content-disposition"]).toBe("attachment");
  });

  it("ficheiro .exe: 400", async () => {
    const cookie = await entrar();

    const res = await request(app)
      .post("/api/uploads/imagens")
      .set("Cookie", cookie)
      .attach("ficheiro", EXE, { filename: "virus.exe", contentType: "application/x-msdownload" });

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe("ficheiro");
  });

  it(".exe disfarçado de PNG: 400", async () => {
    const cookie = await entrar();

    const res = await request(app)
      .post("/api/uploads/imagens")
      .set("Cookie", cookie)
      .attach("ficheiro", EXE, { filename: "foto.png", contentType: "image/png" });

    expect(res.status).toBe(400);
  });

  it("ficheiro com mais de 5 MB: 400", async () => {
    const cookie = await entrar();
    const grande = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);

    const res = await request(app)
      .post("/api/uploads/imagens")
      .set("Cookie", cookie)
      .attach("ficheiro", grande, { filename: "grande.png", contentType: "image/png" });

    expect(res.status).toBe(400);
    expect(res.body.erros[0].mensagem).toBe("O ficheiro pode ter no máximo 5 MB.");
  });

  it("PDF no envio de imagens: 400", async () => {
    const cookie = await entrar();

    const res = await request(app)
      .post("/api/uploads/imagens")
      .set("Cookie", cookie)
      .attach("ficheiro", PDF, { filename: "ficha.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(400);
  });

  it("sem ficheiro: 400", async () => {
    const cookie = await entrar();

    const res = await request(app).post("/api/uploads/imagens").set("Cookie", cookie);

    expect(res.status).toBe(400);
    expect(res.body.erros[0].mensagem).toBe("Escolhe um ficheiro.");
  });
});

describe("Links de vídeo e documentos dos pontos", () => {
  async function criarPonto(extra: object) {
    const cookie = await entrar();
    const sala = await Sala.create({ nome: "Sala 1", descricao: "Sala de testes do museu.", piso: 0 });

    return request(app)
      .post("/api/pontos")
      .set("Cookie", cookie)
      .send({
        titulo: "Espada longa",
        descricao: "Espada de lâmina reta e dois gumes.",
        categoria: "armas-brancas",
        sala: sala.id,
        ...extra,
      });
  }

  it("vídeo do YouTube e PDF de /uploads/: 201", async () => {
    const res = await criarPonto({
      videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      documentos: [{ nome: "Ficha", url: "/uploads/ficha.pdf" }],
    });

    expect(res.status).toBe(201);
  });

  it("vídeo de outro site e documento que não é PDF: 400", async () => {
    const res = await criarPonto({
      videoUrl: "https://site-qualquer.com/video.mp4",
      documentos: [{ nome: "Ficha", url: "/uploads/ficha.exe" }],
    });

    expect(res.status).toBe(400);
    const campos = res.body.erros.map((e: { campo: string }) => e.campo);
    expect(campos).toEqual(expect.arrayContaining(["videoUrl", "documentos.0.url"]));
  });
});