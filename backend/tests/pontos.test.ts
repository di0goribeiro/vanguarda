import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Ponto from "../src/models/Ponto.js";
import Sala from "../src/models/Sala.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Cria uma sala (publicada por defeito) para os pontos
async function criarSala(publicado = true) {
  return Sala.create({
    nome: "Sala 1 · Idade Média",
    descricao: "Espadas, machados e armas de haste dos séculos XI a XV.",
    piso: 0,
    publicado,
  });
}

// Dados válidos de um ponto da sala indicada
function dados(salaId: string) {
  return {
    titulo: "Espada longa",
    descricao: "Espada de lâmina reta e dois gumes, com punho comprido para ser usada a duas mãos.",
    categoria: "armas-brancas" as const,
    sala: salaId,
    imagem: { url: "/uploads/espada-longa.jpg", creditos: "Foto de Ana Silva" },
  };
}

// Cria a conta, faz login e devolve o cookie
async function entrar(perfil: "utilizador" | "gestor" | "admin") {
  await criarUser(perfil, "ativa", perfil);
  return fazerLogin(perfil);
}

describe("API dos pontos", () => {
  it("visitante só vê pontos publicados de salas publicadas", async () => {
    const salaPublica = await criarSala(true);
    const salaRascunho = await criarSala(false);
    await Ponto.create({ ...dados(salaPublica.id), publicado: true });
    await Ponto.create({ ...dados(salaPublica.id), titulo: "Rascunho", publicado: false });
    await Ponto.create({ ...dados(salaRascunho.id), titulo: "Sala escondida", publicado: true });

    const res = await request(app).get("/api/pontos");

    expect(res.status).toBe(200);
    expect(res.body.pontos).toHaveLength(1);
    expect(res.body.pontos[0].sala.nome).toBe("Sala 1 · Idade Média");
  });

  it("com sessão vê também os rascunhos", async () => {
    const sala = await criarSala();
    await Ponto.create({ ...dados(sala.id), publicado: true });
    await Ponto.create({ ...dados(sala.id), titulo: "Rascunho" });
    const cookie = await entrar("utilizador");

    const res = await request(app).get("/api/pontos").set("Cookie", cookie);

    expect(res.body.pontos).toHaveLength(2);
  });

  it("ponto em rascunho dá 404 ao visitante", async () => {
    const sala = await criarSala();
    const ponto = await Ponto.create(dados(sala.id));

    const res = await request(app).get(`/api/pontos/${ponto.id}`);

    expect(res.status).toBe(404);
  });

  it("ponto publicado numa sala em rascunho dá 404 ao visitante", async () => {
    const sala = await criarSala(false);
    const ponto = await Ponto.create({ ...dados(sala.id), publicado: true });

    const res = await request(app).get(`/api/pontos/${ponto.id}`);

    expect(res.status).toBe(404);
  });

  it("id inválido dá 404", async () => {
    const res = await request(app).get("/api/pontos/abc");

    expect(res.status).toBe(404);
  });

  it("criar sem sessão: 401", async () => {
    const sala = await criarSala();

    const res = await request(app).post("/api/pontos").send(dados(sala.id));

    expect(res.status).toBe(401);
  });

  it("utilizador cria ponto: 201 e fica em rascunho, mesmo que mande publicado", async () => {
    const sala = await criarSala();
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/pontos")
      .set("Cookie", cookie)
      .send({ ...dados(sala.id), publicado: true });

    expect(res.status).toBe(201);
    expect(res.body.ponto.publicado).toBe(false);
  });

  it("criar com dados inválidos: 400 com os campos errados", async () => {
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/pontos")
      .set("Cookie", cookie)
      .send({
        titulo: "",
        descricao: "curta",
        categoria: "xpto",
        sala: "abc",
        videoUrl: "http://a.com",
        galeria: [{ url: "javascript:alert(1)" }],
      });

    expect(res.status).toBe(400);
    const campos = res.body.erros.map((e: { campo: string }) => e.campo);
    expect(campos).toEqual(
      expect.arrayContaining(["titulo", "descricao", "categoria", "sala", "videoUrl", "galeria.0.url"])
    );
  });

  it("imagem sem fonte e licença: 400 em imagem.creditos (RNF14)", async () => {
    const sala = await criarSala();
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/pontos")
      .set("Cookie", cookie)
      .send({ ...dados(sala.id), imagem: { url: "/uploads/espada-longa.jpg", creditos: "" } });

    expect(res.status).toBe(400);
    expect(res.body.erros).toContainEqual({
      campo: "imagem.creditos",
      mensagem: "Indica a fonte e a licença da imagem.",
    });
  });

  it("imagem da galeria sem fonte e licença: 400 em galeria.0.creditos (RNF14)", async () => {
    const sala = await criarSala();
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/pontos")
      .set("Cookie", cookie)
      .send({ ...dados(sala.id), galeria: [{ url: "/uploads/espada-punho.jpg" }] });

    expect(res.status).toBe(400);
    expect(res.body.erros).toContainEqual({
      campo: "galeria.0.creditos",
      mensagem: "Indica a fonte e a licença da imagem.",
    });
  });
  it("criar numa sala que não existe: 400", async () => {
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/pontos")
      .set("Cookie", cookie)
      .send(dados("000000000000000000000000"));

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe("sala");
  });

  it("utilizador edita rascunho: 200", async () => {
    const sala = await criarSala();
    const ponto = await Ponto.create(dados(sala.id));
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .put(`/api/pontos/${ponto.id}`)
      .set("Cookie", cookie)
      .send({ ...dados(sala.id), categoria: "armaduras" });

    expect(res.status).toBe(200);
    expect(res.body.ponto.categoria).toBe("armaduras");
        // A resposta traz a sala com o nome, como o GET (o formulário usa-a logo)
    expect(res.body.ponto.sala.nome).toBe("Sala 1 · Idade Média");
  });

  it("utilizador não edita ponto publicado: 403", async () => {
    const sala = await criarSala();
    const ponto = await Ponto.create({ ...dados(sala.id), publicado: true });
    const cookie = await entrar("utilizador");

    const res = await request(app).put(`/api/pontos/${ponto.id}`).set("Cookie", cookie).send(dados(sala.id));

    expect(res.status).toBe(403);
  });

  it("utilizador que tenta publicar recebe 403", async () => {
    const sala = await criarSala();
    const ponto = await Ponto.create(dados(sala.id));
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .patch(`/api/pontos/${ponto.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: true });

    expect(res.status).toBe(403);
    const naBd = await Ponto.findById(ponto.id);
    expect(naBd?.publicado).toBe(false);
  });

  it("gestor publica: 200 e o visitante passa a ver", async () => {
    const sala = await criarSala();
    const ponto = await Ponto.create(dados(sala.id));
    const cookie = await entrar("gestor");

    const res = await request(app)
      .patch(`/api/pontos/${ponto.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: true });

    expect(res.status).toBe(200);
    const publico = await request(app).get(`/api/pontos/${ponto.id}`);
    expect(publico.status).toBe(200);
  });

  it("utilizador não remove: 403", async () => {
    const sala = await criarSala();
    const ponto = await Ponto.create(dados(sala.id));
    const cookie = await entrar("utilizador");

    const res = await request(app).delete(`/api/pontos/${ponto.id}`).set("Cookie", cookie);

    expect(res.status).toBe(403);
    expect(await Ponto.countDocuments()).toBe(1);
  });

  it("gestor remove: 204", async () => {
    const sala = await criarSala();
    const ponto = await Ponto.create(dados(sala.id));
    const cookie = await entrar("gestor");

    const res = await request(app).delete(`/api/pontos/${ponto.id}`).set("Cookie", cookie);

    expect(res.status).toBe(204);
    expect(await Ponto.countDocuments()).toBe(0);
  });
});