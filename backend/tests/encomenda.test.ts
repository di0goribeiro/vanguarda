import { beforeEach, describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Encomenda from "../src/models/Encomenda.js";
import Produto from "../src/models/Produto.js";
import Sessao from "../src/models/Sessao.js";
import { criarUser, fazerLogin } from "./helpers.js";

let cookie: string;
let espada: string; // 24,90 €, 10 em stock
let postais: string; // 6,50 €, 2 em stock

function criarProduto(nome: string, preco: number, stock: number, publicado = true) {
  return Produto.create({ nome, descricao: "Descrição do produto.", categoria: "outros", preco, stock, publicado });
}

// Inicia a visita e devolve o cookie (ex.: "visita=...")
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

// Faz o checkout. Os dados indicados substituem os de exemplo.
function encomendar(dados: object, cookieVisita = cookie) {
  return request(app)
    .post("/api/encomendas")
    .set("Cookie", cookieVisita)
    .send({ nome: "Ana Silva", email: "ana@example.com", itens: [{ produto: espada, qtd: 1 }], ...dados });
}

beforeEach(async () => {
  cookie = await iniciarVisita();
  espada = (await criarProduto("Mini espada longa", 24.9, 10)).id;
  postais = (await criarProduto("Pack de 6 postais", 6.5, 2)).id;
});

describe("Criar encomenda (POST /api/encomendas)", () => {
  it("fica pendente, com os dados do visitante, os produtos e o total", async () => {
    const res = await encomendar({
      nome: "  Ana Silva ",
      itens: [
        { produto: espada, qtd: 1 },
        { produto: postais, qtd: 2 },
      ],
    });

    expect(res.status).toBe(201);
    expect(res.body.encomenda).toMatchObject({
      nome: "Ana Silva",
      email: "ana@example.com",
      itens: [
        { produto: espada, nome: "Mini espada longa", precoUnit: 24.9, qtd: 1 },
        { produto: postais, nome: "Pack de 6 postais", precoUnit: 6.5, qtd: 2 },
      ],
      total: 37.9,
      estado: "pendente",
      pagamento: { simulado: true },
    });
    const sessao = await Sessao.findOne();
    expect(res.body.encomenda.sessao).toBe(sessao?.id);
  });

  it("o preço, o total e o estado enviados pelo cliente são ignorados (critério de aceitação)", async () => {
    const res = await encomendar({
      itens: [{ produto: espada, qtd: 2, preco: 0.01, precoUnit: 0.01, nome: "Grátis" }],
      total: 0.02,
      estado: "entregue",
      sessao: "6763c0f1a2b3c4d5e6f70812",
    });

    expect(res.status).toBe(201);
    const guardada = await Encomenda.findOne();
    expect(guardada?.itens[0].precoUnit).toBe(24.9);
    expect(guardada?.itens[0].nome).toBe("Mini espada longa");
    expect(guardada?.total).toBe(49.8);
    expect(guardada?.estado).toBe("pendente");
    expect(guardada?.sessao.toString()).not.toBe("6763c0f1a2b3c4d5e6f70812");
  });

  it("o total é somado em cêntimos (0.1 + 0.2 = 0.3)", async () => {
    const a = await criarProduto("Autocolante", 0.1, 5);
    const b = await criarProduto("Marcador", 0.2, 5);

    const res = await encomendar({
      itens: [
        { produto: a.id, qtd: 1 },
        { produto: b.id, qtd: 1 },
      ],
    });

    expect(res.body.encomenda.total).toBe(0.3);
  });

  it("não desconta o stock (só no pagamento)", async () => {
    await encomendar({ itens: [{ produto: postais, qtd: 2 }] });

    expect((await Produto.findById(postais))?.stock).toBe(2);
  });

  it("se o produto mudar depois, a encomenda fica igual", async () => {
    await encomendar({});
    await Produto.updateOne({ _id: espada }, { nome: "Outro nome", preco: 99 });

    const guardada = await Encomenda.findOne();
    expect(guardada?.itens[0]).toMatchObject({ nome: "Mini espada longa", precoUnit: 24.9 });
  });
});

describe("Validar produtos e stock", () => {
  it("a quantidade igual ao stock é aceite", async () => {
    expect((await encomendar({ itens: [{ produto: postais, qtd: 2 }] })).status).toBe(201);
  });

  it("acima do stock: 409 com o produto em causa e nada é guardado", async () => {
    const res = await encomendar({
      itens: [
        { produto: espada, qtd: 1 },
        { produto: postais, qtd: 3 },
      ],
    });

    expect(res.status).toBe(409);
    expect(res.body.erros).toEqual([
      { campo: "itens.1", mensagem: 'Só há 2 unidades de "Pack de 6 postais" em stock. Ajusta a quantidade.' },
    ]);
    expect(await Encomenda.countDocuments()).toBe(0);
  });

  it("produto esgotado: 409", async () => {
    await Produto.updateOne({ _id: espada }, { stock: 0 });

    const res = await encomendar({});

    expect(res.status).toBe(409);
    expect(res.body.erros[0].mensagem).toBe('"Mini espada longa" está esgotado. Remove-o do carrinho.');
  });

  it("rascunho e produto que não existe dão a mesma resposta", async () => {
    const rascunho = await criarProduto("Mini elmo", 29.9, 5, false);

    const comRascunho = await encomendar({ itens: [{ produto: rascunho.id, qtd: 1 }] });
    const inexistente = await encomendar({ itens: [{ produto: "6763c0f1a2b3c4d5e6f71001", qtd: 1 }] });

    expect(comRascunho.status).toBe(409);
    expect(inexistente.status).toBe(409);
    expect(comRascunho.body).toEqual(inexistente.body);
  });

  it.each([0, -1, 1.5, "2", null])("quantidade inválida (%s): 400", async (qtd) => {
    const res = await encomendar({ itens: [{ produto: espada, qtd }] });

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe("itens.0.qtd");
  });

  it("o mesmo produto em duas linhas não serve para passar do stock: 400", async () => {
    const res = await encomendar({
      itens: [
        { produto: postais, qtd: 2 },
        { produto: postais.toUpperCase(), qtd: 2 },
      ],
    });

    expect(res.status).toBe(400);
    expect(res.body.erros[0].mensagem).toBe("O mesmo produto não pode aparecer duas vezes.");
  });

  it.each([[[]], [undefined], ["texto"], [[{ produto: { $ne: null }, qtd: 1 }]]])(
    "carrinho inválido (%j): 400",
    async (itens) => {
      expect((await encomendar({ itens })).status).toBe(400);
    }
  );
});

describe("Validar nome e email", () => {
  it.each([
    ["nome", ""],
    ["nome", " A "],
    ["nome", "a".repeat(101)],
    ["email", ""],
    ["email", "ana"],
    ["email", undefined],
  ])("%s = %j: 400 com o erro nesse campo", async (campo, valor) => {
    const res = await encomendar({ [campo]: valor });

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe(campo);
  });
});

describe("Sessão do visitante", () => {
  it("sem visita iniciada: 401", async () => {
    const res = await request(app)
      .post("/api/encomendas")
      .send({ nome: "Ana Silva", email: "ana@example.com", itens: [{ produto: espada, qtd: 1 }] });

    expect(res.status).toBe(401);
  });

  it("a sessão do backoffice não serve: 401", async () => {
    await criarUser("gestor", "ativa", "gestor");

    expect((await encomendar({}, await fazerLogin("gestor"))).status).toBe(401);
  });

  it("um novo checkout substitui a encomenda pendente da mesma visita", async () => {
    await encomendar({});
    const segunda = await encomendar({ itens: [{ produto: postais, qtd: 1 }] });

    const guardadas = await Encomenda.find();
    expect(guardadas).toHaveLength(1);
    expect(guardadas[0].id).toBe(segunda.body.encomenda._id);
  });

  it("não mexe nas encomendas já pagas nem nas de outras visitas", async () => {
    const paga = await encomendar({});
    await Encomenda.updateOne({ _id: paga.body.encomenda._id }, { estado: "confirmada" });
    await encomendar({}, await iniciarVisita());

    await encomendar({});

    expect(await Encomenda.countDocuments({ estado: "confirmada" })).toBe(1);
    expect(await Encomenda.countDocuments({ estado: "pendente" })).toBe(2);
  });
});