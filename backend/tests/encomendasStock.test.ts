import { beforeEach, describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Encomenda from "../src/models/Encomenda.js";
import Produto from "../src/models/Produto.js";
import { criarUser, fazerLogin } from "./helpers.js";

let cookie: string;
let espada: string; // 24,90 €, 10 em stock
let postais: string; // 6,50 €, 2 em stock

function criarProduto(nome: string, preco: number, stock: number) {
  return Produto.create({ nome, descricao: "Descrição do produto.", categoria: "outros", preco, stock, publicado: true });
}

async function stockDe(id: string) {
  return (await Produto.findById(id))?.stock;
}

// Inicia a visita e devolve o cookie (ex.: "visita=...")
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

// Faz o checkout. O tipo é "object[]" para se poder enviar dados errados de propósito.
function encomendar(itens: object[], cookieVisita = cookie) {
  return request(app)
    .post("/api/encomendas")
    .set("Cookie", cookieVisita)
    .send({ nome: "Ana Silva", email: "ana@example.com", itens });
}

// Paga com cartão. Em "extra" vão os campos que não deviam ser enviados.
function pagar(id: string, cookieVisita = cookie, extra: object = {}) {
  return request(app)
    .post(`/api/encomendas/${id}/pagamento`)
    .set("Cookie", cookieVisita)
    .send({ metodo: "cartao", ...extra });
}

beforeEach(async () => {
  cookie = await iniciarVisita();
  espada = (await criarProduto("Mini espada longa", 24.9, 10)).id;
  postais = (await criarProduto("Pack de 6 postais", 6.5, 2)).id;
});

describe("Quantidades inválidas", () => {
  it.each([[true], [[2]], [{ $gt: 0 }], ["dez"], [undefined]])("qtd = %j: 400 e nada é guardado", async (qtd) => {
    const res = await encomendar([{ produto: espada, qtd }]);

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe("itens.0.qtd");
    expect(await Encomenda.countDocuments()).toBe(0);
  });

  it("uma linha inválida recusa a encomenda toda, mesmo com as outras certas", async () => {
    const res = await encomendar([
      { produto: espada, qtd: 1 },
      { produto: postais, qtd: -1 },
    ]);

    expect(res.status).toBe(400);
    expect(res.body.erros).toEqual([{ campo: "itens.1.qtd", mensagem: "A quantidade mínima é 1." }]);
    expect(await Encomenda.countDocuments()).toBe(0);
  });

  it("um checkout recusado não apaga a encomenda pendente que já existia", async () => {
    const pendente = await encomendar([{ produto: espada, qtd: 1 }]);

    await encomendar([{ produto: espada, qtd: 0 }]); // 400
    await encomendar([{ produto: espada, qtd: 11 }]); // 409

    const guardadas = await Encomenda.find();
    expect(guardadas).toHaveLength(1);
    expect(guardadas[0].id).toBe(pendente.body.encomenda._id);
  });
});

describe("Acima do stock", () => {
  it("uma quantidade enorme: 409 e o stock não muda", async () => {
    const res = await encomendar([{ produto: espada, qtd: 1000000 }]);

    expect(res.status).toBe(409);
    expect(await stockDe(espada)).toBe(10);
  });

  it("vários produtos com problemas: a resposta indica todos", async () => {
    await Produto.updateOne({ _id: espada }, { stock: 0 });

    const res = await encomendar([
      { produto: espada, qtd: 1 },
      { produto: postais, qtd: 3 },
    ]);

    expect(res.status).toBe(409);
    expect(res.body.erros).toEqual([
      { campo: "itens.0", mensagem: '"Mini espada longa" está esgotado. Remove-o do carrinho.' },
      { campo: "itens.1", mensagem: 'Só há 2 unidades de "Pack de 6 postais" em stock. Ajusta a quantidade.' },
    ]);
  });

  it("comprar várias vezes na mesma visita não passa do stock", async () => {
    const primeira = await encomendar([{ produto: postais, qtd: 2 }]);
    await pagar(primeira.body.encomenda._id);

    const segunda = await encomendar([{ produto: postais, qtd: 1 }]);

    expect(segunda.status).toBe(409);
    expect(await stockDe(postais)).toBe(0);
  });

  it("depois de o stock ser reposto, a mesma encomenda já pode ser paga", async () => {
    const res = await encomendar([{ produto: postais, qtd: 2 }]);
    const id = res.body.encomenda._id;

    await Produto.updateOne({ _id: postais }, { stock: 1 });
    expect((await pagar(id)).status).toBe(409);

    await Produto.updateOne({ _id: postais }, { stock: 5 });
    expect((await pagar(id)).status).toBe(200);
    expect(await stockDe(postais)).toBe(3);
  });

  it("uma encomenda substituída por outra já não pode ser paga", async () => {
    const antiga = await encomendar([{ produto: espada, qtd: 5 }]);
    await encomendar([{ produto: espada, qtd: 1 }]);

    expect((await pagar(antiga.body.encomenda._id)).status).toBe(404);
    expect(await stockDe(espada)).toBe(10);
  });
});

describe("Preço manipulado", () => {
  it.each([[0], [-24.9], ["grátis"], [null]])("preço enviado = %j: conta o da base de dados", async (preco) => {
    const res = await encomendar([{ produto: espada, qtd: 2, preco, precoUnit: preco }]);

    expect(res.status).toBe(201);
    expect(res.body.encomenda.itens[0].precoUnit).toBe(24.9);
    expect(res.body.encomenda.total).toBe(49.8);
  });

  it("no pagamento também não dá para mudar o total, os produtos nem o estado", async () => {
    const res = await encomendar([{ produto: espada, qtd: 2 }]);

    const paga = await pagar(res.body.encomenda._id, cookie, {
      total: 0.01,
      estado: "entregue",
      itens: [{ produto: espada, qtd: 1, precoUnit: 0.01 }],
    });

    expect(paga.status).toBe(200);
    const guardada = await Encomenda.findOne();
    expect(guardada?.total).toBe(49.8);
    expect(guardada?.estado).toBe("confirmada");
    expect(guardada?.itens[0]).toMatchObject({ precoUnit: 24.9, qtd: 2 });
    expect(await stockDe(espada)).toBe(8);
  });

  it("se o museu mudar o preço depois do checkout, paga-se o preço que o visitante viu", async () => {
    const res = await encomendar([{ produto: espada, qtd: 1 }]);
    await Produto.updateOne({ _id: espada }, { preco: 99 });

    const paga = await pagar(res.body.encomenda._id);
    const nova = await encomendar([{ produto: espada, qtd: 1 }]);

    expect(paga.body.encomenda.total).toBe(24.9);
    expect(nova.body.encomenda.total).toBe(99); // a encomenda seguinte já tem o preço novo
  });

  it("o visitante não consegue mudar o preço nem o stock do produto", async () => {
    const res = await request(app).put(`/api/produtos/${espada}`).set("Cookie", cookie).send({
      nome: "Mini espada longa",
      descricao: "Descrição do produto.",
      categoria: "outros",
      preco: 0.01,
      stock: 999,
    });

    expect(res.status).toBe(403);
    expect(await Produto.findById(espada)).toMatchObject({ preco: 24.9, stock: 10 });
  });
});

describe("Compra completa", () => {
  it("do checkout à entrega, o stock só é descontado uma vez", async () => {
    await criarUser("gestor1", "ativa", "gestor");
    const gestor = await fazerLogin("gestor1");

    const res = await encomendar([
      { produto: espada, qtd: 3 },
      { produto: postais, qtd: 1 },
    ]);
    const id = res.body.encomenda._id;
    expect(res.body.encomenda.total).toBe(81.2); // 3 x 24,90 + 6,50
    expect(await stockDe(espada)).toBe(10); // ainda por pagar

    await pagar(id);
    for (const estado of ["pronta", "entregue"]) {
      const mudou = await request(app).patch(`/api/encomendas/${id}/estado`).set("Cookie", gestor).send({ estado });
      expect(mudou.status).toBe(200);
    }

    const minhas = await request(app).get("/api/encomendas/minhas").set("Cookie", cookie);
    expect(minhas.body.encomendas).toHaveLength(1);
    expect(minhas.body.encomendas[0]).toMatchObject({ estado: "entregue", total: 81.2 });
    expect(await stockDe(espada)).toBe(7);
    expect(await stockDe(postais)).toBe(1);
  });

  it("dois visitantes com os mesmos produtos por ordem contrária: só um compra e nada fica a meio", async () => {
    await Produto.updateOne({ _id: espada }, { stock: 2 });
    const outra = await iniciarVisita();
    const linhaEspada = { produto: espada, qtd: 2 };
    const linhaPostais = { produto: postais, qtd: 2 };
    const minha = await encomendar([linhaEspada, linhaPostais]);
    const dela = await encomendar([linhaPostais, linhaEspada], outra);

    const respostas = await Promise.all([
      pagar(minha.body.encomenda._id),
      pagar(dela.body.encomenda._id, outra),
    ]);

    expect(respostas.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await stockDe(espada)).toBe(0);
    expect(await stockDe(postais)).toBe(0);
  });
});