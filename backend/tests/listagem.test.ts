import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Ponto from "../src/models/Ponto.js";
import type { IPonto } from "../src/models/Ponto.js";
import Sala from "../src/models/Sala.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Cria uma sala (publicada por defeito)
async function criarSala(nome: string, piso = 0, publicado = true) {
  return Sala.create({ nome, descricao: "Descrição da sala de teste.", piso, publicado });
}

// Cria um ponto na sala indicada
async function criarPonto(
  titulo: string,
  salaId: string,
  categoria: IPonto["categoria"] = "armas-brancas",
  publicado = true
) {
  return Ponto.create({
    titulo,
    descricao: `Descrição da peça ${titulo}, com texto suficiente.`,
    categoria,
    sala: salaId,
    publicado,
  });
}

// Cria a conta, faz login e devolve o cookie
async function entrar(perfil: "utilizador" | "gestor" | "admin") {
  await criarUser(perfil, "ativa", perfil);
  return fazerLogin(perfil);
}

describe("Listagens: paginação, pesquisa, filtros e ordenação", () => {
  it("pontos: devolve a página pedida e o total", async () => {
    const sala = await criarSala("Sala 1");
    for (const titulo of ["Arco", "Besta", "Elmo", "Espada", "Lança"]) {
      await criarPonto(titulo, sala.id);
    }

    const res = await request(app).get("/api/pontos?page=2&limit=2");

    expect(res.status).toBe(200);
    expect(res.body.pontos.map((p: { titulo: string }) => p.titulo)).toEqual(["Elmo", "Espada"]);
    expect(res.body).toMatchObject({ total: 5, pagina: 2, limite: 2, totalPaginas: 3 });
  });

  it("pontos: ordena por título decrescente", async () => {
    const sala = await criarSala("Sala 1");
    await criarPonto("Arco", sala.id);
    await criarPonto("Lança", sala.id);

    const res = await request(app).get("/api/pontos?sort=-titulo");

    expect(res.body.pontos.map((p: { titulo: string }) => p.titulo)).toEqual(["Lança", "Arco"]);
  });

  it("pontos: filtra por sala e por categoria", async () => {
    const sala1 = await criarSala("Sala 1");
    const sala2 = await criarSala("Sala 2");
    await criarPonto("Espada", sala1.id, "armas-brancas");
    await criarPonto("Elmo", sala1.id, "armaduras");
    await criarPonto("Arcabuz", sala2.id, "armas-de-fogo");

    const porSala = await request(app).get(`/api/pontos?sala=${sala1.id}`);
    const porCategoria = await request(app).get("/api/pontos?categoria=armaduras");

    expect(porSala.body.total).toBe(2);
    expect(porCategoria.body.pontos[0].titulo).toBe("Elmo");
    expect(porCategoria.body.total).toBe(1);
  });

  it("pontos: com sessão filtra por estado (rascunhos)", async () => {
    const sala = await criarSala("Sala 1");
    await criarPonto("Espada", sala.id, "armas-brancas", true);
    await criarPonto("Rascunho", sala.id, "armas-brancas", false);
    const cookie = await entrar("utilizador");

    const res = await request(app).get("/api/pontos?publicado=false").set("Cookie", cookie);

    expect(res.body.total).toBe(1);
    expect(res.body.pontos[0].titulo).toBe("Rascunho");
  });

  it("pontos: o visitante não vê rascunhos, mesmo com publicado=false", async () => {
    const sala = await criarSala("Sala 1");
    await criarPonto("Rascunho", sala.id, "armas-brancas", false);

    const res = await request(app).get("/api/pontos?publicado=false");

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it("pontos: o visitante não vê pontos de uma sala em rascunho, mesmo filtrando por ela", async () => {
    const sala = await criarSala("Sala escondida", 0, false);
    await criarPonto("Espada", sala.id);

    const res = await request(app).get(`/api/pontos?sala=${sala.id}`);

    expect(res.body.total).toBe(0);
  });

  it("pontos: pesquisa no título e na descrição", async () => {
    await Ponto.init(); // garante o índice de texto
    const sala = await criarSala("Sala 1");
    await criarPonto("Espada longa", sala.id);
    await criarPonto("Elmo", sala.id, "armaduras");

    const res = await request(app).get("/api/pontos?q=espada");

    expect(res.body.total).toBe(1);
    expect(res.body.pontos[0].titulo).toBe("Espada longa");
  });

  it("pontos: parâmetros inválidos dão 400 com os campos errados", async () => {
    const res = await request(app).get("/api/pontos?page=0&limit=500&sort=password&categoria=x&sala=abc&publicado=sim");

    expect(res.status).toBe(400);
    const campos = res.body.erros.map((e: { campo: string }) => e.campo);
    expect(campos).toEqual(expect.arrayContaining(["page", "limit", "sort", "categoria", "sala", "publicado"]));
  });

  it("salas: pesquisa por parte do nome e filtra por piso", async () => {
    await criarSala("Sala 1 · Idade Média", 0);
    await criarSala("Sala 2 · Armaduras", 1);
    await criarSala("Sala 3 · Pólvora", 1);

    const pesquisa = await request(app).get("/api/salas?q=armad");
    const piso = await request(app).get("/api/salas?piso=1&sort=-nome");

    expect(pesquisa.body.total).toBe(1);
    expect(pesquisa.body.salas[0].nome).toBe("Sala 2 · Armaduras");
    expect(piso.body.salas.map((s: { nome: string }) => s.nome)).toEqual(["Sala 3 · Pólvora", "Sala 2 · Armaduras"]);
  });

  it("salas: caracteres especiais na pesquisa não dão erro", async () => {
    await criarSala("Sala 1");

    const res = await request(app).get("/api/salas?q=" + encodeURIComponent(".*("));

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it("contas: admin filtra por perfil e estado e pesquisa", async () => {
    const cookie = await entrar("admin");
    await criarUser("rui", "pendente");
    await criarUser("gil", "ativa", "gestor");

    const pendentes = await request(app).get("/api/users?estado=pendente").set("Cookie", cookie);
    const gestores = await request(app).get("/api/users?perfil=gestor").set("Cookie", cookie);
    const pesquisa = await request(app).get("/api/users?q=gil").set("Cookie", cookie);

    expect(pendentes.body.users.map((u: { username: string }) => u.username)).toEqual(["rui"]);
    expect(gestores.body.total).toBe(1);
    expect(pesquisa.body.users[0].username).toBe("gil");
  });
});