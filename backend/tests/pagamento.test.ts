import { beforeEach, describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Encomenda from "../src/models/Encomenda.js";
import Produto from "../src/models/Produto.js";
import { criarUser, fazerLogin } from "./helpers.js";

let cookie: string;
let espada: string; // 10 em stock
let postais: string; // 2 em stock

function criarProduto(nome: string, preco: number, stock: number) {
  return Produto.create({ nome, descricao: "Descrição.", categoria: "outros", preco, stock, publicado: true });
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

// Faz o checkout e devolve o id da encomenda pendente
async function encomendar(itens: { produto: string; qtd: number }[], cookieVisita = cookie): Promise<string> {
  const res = await request(app)
    .post("/api/encomendas")
    .set("Cookie", cookieVisita)
    .send({ nome: "Ana Silva", email: "ana@example.com", itens });
  return res.body.encomenda._id;
}

function pagar(id: string, cookieVisita = cookie, dados: object = { metodo: "mbway", telemovel: "912345678" }) {
  return request(app).post(`/api/encomendas/${id}/pagamento`).set("Cookie", cookieVisita).send(dados);
}

beforeEach(async () => {
  cookie = await iniciarVisita();
  espada = (await criarProduto("Mini espada longa", 24.9, 10)).id;
  postais = (await criarProduto("Pack de 6 postais", 6.5, 2)).id;
});

describe("Pagar (POST /api/encomendas/:id/pagamento)", () => {
  it("confirma a encomenda, guarda o método e desconta o stock de todos os produtos", async () => {
    const id = await encomendar([
      { produto: espada, qtd: 3 },
      { produto: postais, qtd: 2 },
    ]);

    const res = await pagar(id);

    expect(res.status).toBe(200);
    expect(res.body.encomenda).toMatchObject({
      _id: id,
      estado: "confirmada",
      pagamento: { metodo: "mbway", simulado: true },
    });
    expect(await stockDe(espada)).toBe(7);
    expect(await stockDe(postais)).toBe(0);
  });

  it("pagar duas vezes não desconta o stock duas vezes", async () => {
    const id = await encomendar([{ produto: espada, qtd: 3 }]);
    await pagar(id);

    const segunda = await pagar(id, cookie, { metodo: "cartao" });

    expect(segunda.status).toBe(200);
    expect(segunda.body.encomenda.pagamento.metodo).toBe("mbway");
    expect(await stockDe(espada)).toBe(7);
  });

  it("um novo checkout não apaga a encomenda paga", async () => {
    const id = await encomendar([{ produto: espada, qtd: 1 }]);
    await pagar(id);
    await encomendar([{ produto: espada, qtd: 1 }]);

    expect((await Encomenda.findById(id))?.estado).toBe("confirmada");
  });
});

describe("O stock mudou entre o checkout e o pagamento", () => {
  it("se faltar um produto, nada muda: nem o stock dos outros, nem o estado", async () => {
    const id = await encomendar([
      { produto: espada, qtd: 3 },
      { produto: postais, qtd: 2 },
    ]);
    await Produto.updateOne({ _id: postais }, { stock: 1 });

    const res = await pagar(id);

    expect(res.status).toBe(409);
    expect(res.body.erros).toEqual([
      { campo: "itens.1", mensagem: 'Só há 1 unidade de "Pack de 6 postais" em stock. Ajusta a quantidade.' },
    ]);
    expect(await stockDe(espada)).toBe(10);
    expect(await stockDe(postais)).toBe(1);
    const guardada = await Encomenda.findById(id);
    expect(guardada?.estado).toBe("pendente");
    expect(guardada?.pagamento.metodo).toBeUndefined();
  });

  it("produto esgotado: 409", async () => {
    const id = await encomendar([{ produto: espada, qtd: 1 }]);
    await Produto.updateOne({ _id: espada }, { stock: 0 });

    const res = await pagar(id);

    expect(res.status).toBe(409);
    expect(res.body.erros[0].mensagem).toBe('"Mini espada longa" está esgotado. Remove-o do carrinho.');
  });

  it("produto em rascunho ou removido: 409 com a mesma resposta", async () => {
    const id = await encomendar([{ produto: espada, qtd: 1 }]);

    await Produto.updateOne({ _id: espada }, { publicado: false });
    const rascunho = await pagar(id);
    await Produto.deleteOne({ _id: espada });
    const removido = await pagar(id);

    expect(rascunho.status).toBe(409);
    expect(removido.status).toBe(409);
    expect(rascunho.body).toEqual(removido.body);
  });
});

describe("Pagamentos ao mesmo tempo (critério de aceitação)", () => {
  it("dois visitantes, stock só para um: um paga e o outro recebe 409", async () => {
    const outro = await iniciarVisita();
    const minha = await encomendar([{ produto: postais, qtd: 2 }]);
    const dele = await encomendar([{ produto: postais, qtd: 2 }], outro);

    const respostas = await Promise.all([pagar(minha), pagar(dele, outro)]);

    expect(respostas.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await stockDe(postais)).toBe(0);
    expect(await Encomenda.countDocuments({ estado: "confirmada" })).toBe(1);
  });

  it("6 visitantes e 4 unidades: só 4 encomendas são confirmadas", async () => {
    await Produto.updateOne({ _id: espada }, { stock: 4 });
    const compras: { id: string; visita: string }[] = [];
    for (let i = 0; i < 6; i++) {
      const visita = await iniciarVisita();
      compras.push({ id: await encomendar([{ produto: espada, qtd: 1 }], visita), visita });
    }

    const respostas = await Promise.all(compras.map((c) => pagar(c.id, c.visita)));

    expect(respostas.filter((r) => r.status === 200)).toHaveLength(4);
    expect(respostas.filter((r) => r.status === 409)).toHaveLength(2);
    expect(await stockDe(espada)).toBe(0);
  });

  it("dois cliques em Pagar: a encomenda só desconta o stock uma vez", async () => {
    const id = await encomendar([{ produto: espada, qtd: 3 }]);

    const respostas = await Promise.all([pagar(id), pagar(id)]);

    expect(respostas.map((r) => r.status)).toEqual([200, 200]);
    expect(await stockDe(espada)).toBe(7);
  });
});

describe("Validação e permissões", () => {
  it.each([undefined, "", "paypal", { $ne: null }])("método inválido (%j): 400", async (metodo) => {
    const id = await encomendar([{ produto: espada, qtd: 1 }]);

    const res = await pagar(id, cookie, { metodo });

    expect(res.status).toBe(400);
    expect(res.body.erros[0]).toEqual({ campo: "metodo", mensagem: "Escolhe cartão ou MB Way." });
    expect(await stockDe(espada)).toBe(10);
  });

  it.each(["912345678", "92 123 45 67", "931234567", "+351 961 234 567"])(
    "MB Way com telemóvel português (%s): 200 e o número não é guardado",
    async (telemovel) => {
      const id = await encomendar([{ produto: espada, qtd: 1 }]);

      const res = await pagar(id, cookie, { metodo: "mbway", telemovel });

      expect(res.status).toBe(200);
      const guardada = await Encomenda.findById(id).lean();
      expect(guardada?.pagamento).toEqual({ metodo: "mbway", simulado: true });
    }
  );

  it.each([
    undefined, // não foi enviado
    "",
    "91234567", // 8 algarismos
    "9123456789", // 10 algarismos
    "941234567", // começa por 94
    "222345678", // telefone fixo
    "+34912345678", // Espanha
    "91234567a",
    912345678, // número em vez de texto
  ])("MB Way com telemóvel inválido (%j): 400 e não desconta o stock", async (telemovel) => {
    const id = await encomendar([{ produto: espada, qtd: 1 }]);

    const res = await pagar(id, cookie, { metodo: "mbway", telemovel });

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe("telemovel");
    expect(await stockDe(espada)).toBe(10);
  });

  it("com cartão não é preciso telemóvel: 200", async () => {
    const id = await encomendar([{ produto: espada, qtd: 1 }]);

    expect((await pagar(id, cookie, { metodo: "cartao" })).status).toBe(200);
  });

  it("a encomenda de outra visita: 404 e fica por pagar", async () => {
    const id = await encomendar([{ produto: espada, qtd: 1 }]);

    expect((await pagar(id, await iniciarVisita())).status).toBe(404);
    expect((await Encomenda.findById(id))?.estado).toBe("pendente");
  });

  it.each(["abc", "6763c0f1a2b3c4d5e6f71001"])("encomenda que não existe (%s): 404", async (id) => {
    expect((await pagar(id)).status).toBe(404);
  });

  it("sem visita iniciada, ou só com a sessão do backoffice: 401", async () => {
    const id = await encomendar([{ produto: espada, qtd: 1 }]);
    await criarUser("gestor", "ativa", "gestor");

    expect((await request(app).post(`/api/encomendas/${id}/pagamento`).send({ metodo: "cartao" })).status).toBe(401);
    expect((await pagar(id, await fazerLogin("gestor"))).status).toBe(401);
  });
});