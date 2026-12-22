import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Produto from "../src/models/Produto.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Dados válidos de um produto
const DADOS = {
  nome: "Mini espada longa",
  descricao: "Réplica em metal, 30 cm.",
  categoria: "replicas" as const,
  imagem: { url: "/uploads/mini-espada.jpg", creditos: "Foto do museu" },
  preco: 24.9,
  stock: 14,
};

// Três produtos: dois publicados e um rascunho
async function criarProdutos() {
  const espada = await Produto.create({ ...DADOS, publicado: true });
  const catalogo = await Produto.create({
    ...DADOS,
    nome: "Catálogo do museu",
    descricao: "Livro ilustrado com 120 páginas.",
    categoria: "livros",
    preco: 18,
    stock: 30,
    publicado: true,
  });
  const poster = await Produto.create({
    ...DADOS,
    nome: "Poster da besta",
    descricao: "Poster em papel, formato A2.",
    categoria: "postais",
    preco: 9,
    stock: 0,
  });
  return { espada, catalogo, poster };
}

// Cria a conta, faz login e devolve o cookie
async function entrar(perfil: "utilizador" | "gestor" | "admin") {
  await criarUser(perfil, "ativa", perfil);
  return fazerLogin(perfil);
}

const nomes = (produtos: { nome: string }[]) => produtos.map((p) => p.nome);

// O índice de texto tem de existir antes da pesquisa
beforeAll(async () => {
  await Produto.init();
});

describe("API dos produtos: o que o visitante vê", () => {
  it("só vê os publicados, mesmo com publicado=false", async () => {
    await criarProdutos();

    const todos = await request(app).get("/api/produtos");
    const rascunhos = await request(app).get("/api/produtos?publicado=false");

    for (const res of [todos, rascunhos]) {
      expect(res.status).toBe(200);
      expect(nomes(res.body.produtos)).toEqual(["Catálogo do museu", "Mini espada longa"]);
      expect(res.body.total).toBe(2);
    }
  });

  it("vê um produto publicado; rascunho e id inválido dão 404", async () => {
    const { espada, poster } = await criarProdutos();

    const publicado = await request(app).get(`/api/produtos/${espada.id}`);
    const rascunho = await request(app).get(`/api/produtos/${poster.id}`);
    const invalido = await request(app).get("/api/produtos/abc");

    expect(publicado.status).toBe(200);
    expect(publicado.body.produto).toMatchObject({ ...DADOS, publicado: true });
    expect(rascunho.status).toBe(404);
    expect(rascunho.body.erro).toBe("Produto não encontrado.");
    expect(invalido.status).toBe(404);
  });

  it("o Utilizador não gere produtos: vê o mesmo que o visitante", async () => {
    const { poster } = await criarProdutos();
    const cookie = await entrar("utilizador");

    const lista = await request(app).get("/api/produtos").set("Cookie", cookie);
    const rascunho = await request(app).get(`/api/produtos/${poster.id}`).set("Cookie", cookie);

    expect(lista.body.total).toBe(2);
    expect(rascunho.status).toBe(404);
  });
});

describe("API dos produtos: pesquisa, filtros e ordenação", () => {
  it("o Gestor vê todos e filtra por estado", async () => {
    await criarProdutos();
    const cookie = await entrar("gestor");

    const todos = await request(app).get("/api/produtos").set("Cookie", cookie);
    const rascunhos = await request(app).get("/api/produtos?publicado=false").set("Cookie", cookie);

    expect(todos.body.total).toBe(3);
    expect(nomes(rascunhos.body.produtos)).toEqual(["Poster da besta"]);
  });

  it("pesquisa no nome e na descrição e filtra por categoria", async () => {
    await criarProdutos();

    const nome = await request(app).get("/api/produtos?q=espada");
    const descricao = await request(app).get("/api/produtos?q=ilustrado");
    const categoria = await request(app).get("/api/produtos?categoria=livros");

    expect(nomes(nome.body.produtos)).toEqual(["Mini espada longa"]);
    expect(nomes(descricao.body.produtos)).toEqual(["Catálogo do museu"]);
    expect(nomes(categoria.body.produtos)).toEqual(["Catálogo do museu"]);
  });

  it("ordena por preço e por stock", async () => {
    await criarProdutos();
    const cookie = await entrar("gestor");

    const preco = await request(app).get("/api/produtos?sort=-preco").set("Cookie", cookie);
    const stock = await request(app).get("/api/produtos?sort=stock").set("Cookie", cookie);

    expect(nomes(preco.body.produtos)).toEqual(["Mini espada longa", "Catálogo do museu", "Poster da besta"]);
    expect(nomes(stock.body.produtos)).toEqual(["Poster da besta", "Mini espada longa", "Catálogo do museu"]);
  });

  it("divide por páginas", async () => {
    await criarProdutos();

    const res = await request(app).get("/api/produtos?limit=1&page=2");

    expect(nomes(res.body.produtos)).toEqual(["Mini espada longa"]);
    expect(res.body).toMatchObject({ total: 2, pagina: 2, limite: 1, totalPaginas: 2 });
  });

  it.each(["categoria=armas", "sort=password", "page=0"])("parâmetro inválido (%s): 400", async (query) => {
    const res = await request(app).get(`/api/produtos?${query}`);
    expect(res.status).toBe(400);
  });
});

describe("API dos produtos: gerir (Gestor e Administrador)", () => {
  it.each(["gestor", "admin"] as const)("%s cria: 201 e fica em rascunho", async (perfil) => {
    const cookie = await entrar(perfil);

    const res = await request(app)
      .post("/api/produtos")
      .set("Cookie", cookie)
      .send({ ...DADOS, publicado: true }); // o "publicado" é ignorado: tem rota própria

    expect(res.status).toBe(201);
    expect(res.body.produto).toMatchObject({ ...DADOS, publicado: false });
    expect(await Produto.countDocuments()).toBe(1);
  });

  it.each([
    ["preço negativo", { preco: -1 }, "preco", "O preço não pode ser negativo."],
    ["preço com 3 casas decimais", { preco: 9.999 }, "preco", "O preço pode ter no máximo 2 casas decimais."],
    ["preço em texto", { preco: "10" }, "preco", "O preço tem de ser um número."],
    ["stock decimal", { stock: 2.5 }, "stock", "O stock tem de ser um número inteiro."],
    ["stock negativo", { stock: -1 }, "stock", "O stock não pode ser negativo."],
    ["sem stock", { stock: undefined }, "stock", "O stock tem de ser um número."],
    ["nome curto", { nome: "A" }, "nome", "O nome tem de ter pelo menos 2 letras."],
    [
      "categoria que não existe",
      { categoria: "armas" },
      "categoria",
      "A categoria tem de ser: replicas, livros, postais, outros.",
    ],
    [
      "imagem sem fonte",
      { imagem: { url: "/uploads/a.jpg", creditos: "" } },
      "imagem.creditos",
      "Indica a fonte e a licença da imagem.",
    ],
  ])("recusa %s ao criar e ao editar: 400", async (_nome, mudanca, campo, mensagem) => {
    const produto = await Produto.create(DADOS);
    const cookie = await entrar("gestor");
    const dados = { ...DADOS, ...mudanca };

    const criar = await request(app).post("/api/produtos").set("Cookie", cookie).send(dados);
    const editar = await request(app).put(`/api/produtos/${produto.id}`).set("Cookie", cookie).send(dados);

    for (const res of [criar, editar]) {
      expect(res.status).toBe(400);
      expect(res.body.erros).toContainEqual({ campo, mensagem });
    }
    // Não criou outro nem mudou o que já existia
    expect(await Produto.countDocuments()).toBe(1);
    expect(await Produto.findById(produto.id)).toMatchObject({ nome: DADOS.nome, preco: 24.9, stock: 14 });
  });

  it("aceita preço 0, preço com cêntimos e stock 0", async () => {
    const cookie = await entrar("gestor");

    for (const mudanca of [{ preco: 0 }, { preco: 19.99 }, { stock: 0 }]) {
      const res = await request(app)
        .post("/api/produtos")
        .set("Cookie", cookie)
        .send({ ...DADOS, ...mudanca });
      expect(res.status).toBe(201);
      expect(res.body.produto).toMatchObject(mudanca);
    }
  });

  it("o modelo também recusa preço negativo e stock decimal", async () => {
    await expect(Produto.create({ ...DADOS, preco: -1 })).rejects.toThrow("O preço não pode ser negativo");
    await expect(Produto.create({ ...DADOS, stock: 1.5 })).rejects.toThrow("O stock tem de ser um número inteiro");
  });

  it("edita o preço e o stock sem mudar o estado", async () => {
    const produto = await Produto.create({ ...DADOS, publicado: true });
    const cookie = await entrar("gestor");

    const res = await request(app)
      .put(`/api/produtos/${produto.id}`)
      .set("Cookie", cookie)
      .send({ ...DADOS, preco: 19.99, stock: 3 });

    expect(res.status).toBe(200);
    expect(res.body.produto).toMatchObject({ preco: 19.99, stock: 3, publicado: true });
  });

  it("publica e despublica: o visitante passa a ver e deixa de ver", async () => {
    const produto = await Produto.create(DADOS);
    const cookie = await entrar("gestor");
    const url = `/api/produtos/${produto.id}`;

    const publicar = await request(app).patch(`${url}/publicacao`).set("Cookie", cookie).send({ publicado: true });
    expect(publicar.status).toBe(200);
    expect((await request(app).get(url)).status).toBe(200);

    await request(app).patch(`${url}/publicacao`).set("Cookie", cookie).send({ publicado: false });
    expect((await request(app).get(url)).status).toBe(404);
  });

  it("remove: 204 e depois 404", async () => {
    const produto = await Produto.create(DADOS);
    const cookie = await entrar("gestor");

    const primeira = await request(app).delete(`/api/produtos/${produto.id}`).set("Cookie", cookie);
    const segunda = await request(app).delete(`/api/produtos/${produto.id}`).set("Cookie", cookie);

    expect(primeira.status).toBe(204);
    expect(segunda.status).toBe(404);
    expect(await Produto.countDocuments()).toBe(0);
  });

  it("sem sessão: 401; visitante e Utilizador: 403, e nada muda", async () => {
    const produto = await Produto.create(DADOS);
    const visita = await request(app).post("/api/sessoes");
    const cookieVisita = (visita.headers["set-cookie"] as unknown as string[])[0].split(";")[0];
    const cookieUtilizador = await entrar("utilizador");
    const url = `/api/produtos/${produto.id}`;

    for (const [cookie, status] of [
      ["", 401],
      [cookieVisita, 403],
      [cookieUtilizador, 403],
    ] as const) {
      const respostas = [
        await request(app).post("/api/produtos").set("Cookie", cookie).send(DADOS),
        await request(app).put(url).set("Cookie", cookie).send({ ...DADOS, preco: 1 }),
        await request(app).patch(`${url}/publicacao`).set("Cookie", cookie).send({ publicado: true }),
        await request(app).delete(url).set("Cookie", cookie),
      ];
      expect(respostas.map((r) => r.status)).toEqual([status, status, status, status]);
    }

    expect(await Produto.countDocuments()).toBe(1);
    expect(await Produto.findById(produto.id)).toMatchObject({ preco: 24.9, publicado: false });
  });
});