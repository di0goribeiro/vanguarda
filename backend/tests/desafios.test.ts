import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Desafio from "../src/models/Desafio.js";
import Ponto from "../src/models/Ponto.js";
import Sala from "../src/models/Sala.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Uma sala publicada com dois pontos publicados (Espada e Elmo)
async function criarPontos() {
  const sala = await Sala.create({
    nome: "Sala 1 · Idade Média",
    descricao: "Espadas, machados e armas de haste dos séculos XI a XV.",
    piso: 0,
    publicado: true,
  });
  const base = { descricao: "Peça da coleção do museu, com mais de 500 anos.", sala: sala.id, publicado: true };
  const espada = await Ponto.create({ ...base, titulo: "Espada longa", categoria: "armas-brancas" });
  const elmo = await Ponto.create({ ...base, titulo: "Elmo de cavaleiro", categoria: "armaduras" });
  return { sala, espada, elmo };
}

// Dados válidos de um desafio do ponto indicado
function dados(ponto: string) {
  return {
    ponto,
    pergunta: "Em que período a espada longa foi mais usada?",
    opcoes: ["Séculos X a XII", "Séculos XIV a XVI", "Século XVIII", "Século XIX"],
    indiceCorreto: 1,
    pontuacao: 10,
  };
}

// Cria a conta, faz login e devolve o cookie
async function entrar(perfil: "utilizador" | "gestor" | "admin") {
  await criarUser(perfil, "ativa", perfil);
  return fazerLogin(perfil);
}

// Inicia a visita e devolve o cookie (ex.: "visita=...")
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

describe("API dos desafios: o que o visitante vê", () => {
  it("só vê desafios publicados e nunca a resposta correta", async () => {
    const { espada } = await criarPontos();
    await Desafio.create({ ...dados(espada.id), publicado: true });
    await Desafio.create({ ...dados(espada.id), pergunta: "Pergunta ainda em rascunho?" });

    const res = await request(app).get("/api/desafios");

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.desafios[0].pergunta).toBe("Em que período a espada longa foi mais usada?");
    expect(res.body.desafios[0].opcoes).toHaveLength(4);
    expect(res.body.desafios[0].ponto.titulo).toBe("Espada longa");
    expect(res.body.desafios[0].ponto.sala).toBe(espada.sala.toString()); // para o "Desafio da sala" no guia
    // A resposta correta não vai na resposta (nem com outro nome)
    expect(JSON.stringify(res.body)).not.toContain("indiceCorreto");
  });

  it("ver um desafio: sem a resposta correta, também com a visita iniciada", async () => {
    const { espada } = await criarPontos();
    const desafio = await Desafio.create({ ...dados(espada.id), publicado: true });
    const visita = await iniciarVisita();

    const semCookie = await request(app).get(`/api/desafios/${desafio.id}`);
    const comVisita = await request(app).get(`/api/desafios/${desafio.id}`).set("Cookie", visita);

    for (const res of [semCookie, comVisita]) {
      expect(res.status).toBe(200);
      expect(res.body.desafio.pontuacao).toBe(10);
      expect(res.body.desafio).not.toHaveProperty("indiceCorreto");
    }
  });

  it("o filtro publicado=false não mostra rascunhos ao visitante", async () => {
    const { espada } = await criarPontos();
    await Desafio.create(dados(espada.id));

    const res = await request(app).get("/api/desafios?publicado=false");

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it("não vê desafios de pontos em rascunho nem de salas em rascunho", async () => {
    const { espada, elmo } = await criarPontos();
    const salaEscondida = await Sala.create({ nome: "Sala 9", descricao: "Sala ainda em preparação.", piso: 1 });
    const besta = await Ponto.create({
      titulo: "Besta",
      descricao: "Arma de arremesso com arco montado numa coronha.",
      categoria: "armas-de-arremesso",
      sala: salaEscondida.id,
      publicado: true,
    });
    await Ponto.updateOne({ _id: elmo.id }, { publicado: false });
    await Desafio.create({ ...dados(espada.id), publicado: true });
    const doElmo = await Desafio.create({ ...dados(elmo.id), publicado: true });
    const daBesta = await Desafio.create({ ...dados(besta.id), publicado: true });

    const lista = await request(app).get("/api/desafios");
    const elmoRes = await request(app).get(`/api/desafios/${doElmo.id}`);
    const bestaRes = await request(app).get(`/api/desafios/${daBesta.id}`);

    expect(lista.body.total).toBe(1);
    expect(elmoRes.status).toBe(404);
    expect(bestaRes.status).toBe(404);
  });

  it("rascunho e id inválido dão 404", async () => {
    const { espada } = await criarPontos();
    const desafio = await Desafio.create(dados(espada.id));

    const rascunho = await request(app).get(`/api/desafios/${desafio.id}`);
    const invalido = await request(app).get("/api/desafios/abc");

    expect(rascunho.status).toBe(404);
    expect(rascunho.body.erro).toBe("Desafio não encontrado.");
    expect(invalido.status).toBe(404);
  });

  it("filtra pelos desafios de um ponto", async () => {
    const { espada, elmo } = await criarPontos();
    await Desafio.create({ ...dados(espada.id), publicado: true });
    await Desafio.create({ ...dados(elmo.id), pergunta: "Para que servia a viseira do elmo?", publicado: true });

    const res = await request(app).get(`/api/desafios?ponto=${elmo.id}`);

    expect(res.body.total).toBe(1);
    expect(res.body.desafios[0].pergunta).toBe("Para que servia a viseira do elmo?");
  });
});

describe("API dos desafios: backoffice", () => {
  it("Utilizador cria: 201, em rascunho, com a resposta correta e o ponto", async () => {
    const { espada } = await criarPontos();
    const cookie = await entrar("utilizador");

    const res = await request(app).post("/api/desafios").set("Cookie", cookie).send(dados(espada.id));

    expect(res.status).toBe(201);
    expect(res.body.desafio.publicado).toBe(false);
    expect(res.body.desafio.indiceCorreto).toBe(1);
    expect(res.body.desafio.ponto.titulo).toBe("Espada longa");
    expect(await Desafio.countDocuments()).toBe(1);
  });

  it("a equipa vê os rascunhos e a resposta correta na lista e no desafio", async () => {
    const { espada } = await criarPontos();
    const desafio = await Desafio.create(dados(espada.id));
    const cookie = await entrar("utilizador");

    const lista = await request(app).get("/api/desafios").set("Cookie", cookie);
    const um = await request(app).get(`/api/desafios/${desafio.id}`).set("Cookie", cookie);

    expect(lista.body.total).toBe(1);
    expect(lista.body.desafios[0].indiceCorreto).toBe(1);
    expect(um.body.desafio.indiceCorreto).toBe(1);
  });

  it("a lista diz se o ponto está publicado", async () => {
    const { espada } = await criarPontos();
    await Ponto.updateOne({ _id: espada.id }, { publicado: false });
    await Desafio.create({ ...dados(espada.id), publicado: true });
    const cookie = await entrar("gestor");

    const res = await request(app).get("/api/desafios").set("Cookie", cookie);

    expect(res.body.desafios[0].ponto.publicado).toBe(false);
  });

  it("pesquisa por parte da pergunta", async () => {
    const { espada, elmo } = await criarPontos();
    await Desafio.create(dados(espada.id));
    await Desafio.create({ ...dados(elmo.id), pergunta: "Para que servia a viseira do elmo?" });
    const cookie = await entrar("gestor");

    const res = await request(app).get("/api/desafios?q=VISEIRA").set("Cookie", cookie);

    expect(res.body.total).toBe(1);
    expect(res.body.desafios[0].ponto.titulo).toBe("Elmo de cavaleiro");
  });

  it.each([
    ["só 1 opção", { opcoes: ["Sim"], indiceCorreto: 0 }, "opcoes", "Indica pelo menos 2 opções."],
    ["5 opções", { opcoes: ["A", "B", "C", "D", "E"] }, "opcoes", "Indica no máximo 4 opções."],
    ["opções repetidas", { opcoes: ["Sim", "sim"], indiceCorreto: 0 }, "opcoes", "As opções não podem ser repetidas."],
    ["opção vazia", { opcoes: ["Sim", "  "], indiceCorreto: 0 }, "opcoes.1", "As opções não podem ficar vazias."],
    ["correta fora das opções", { opcoes: ["Sim", "Não"], indiceCorreto: 2 }, "indiceCorreto", "Marca a opção correta."],
    ["sem opção correta", { indiceCorreto: undefined }, "indiceCorreto", "Marca a opção correta."],
    ["pontuação 0", { pontuacao: 0 }, "pontuacao", "A pontuação mínima é 1."],
    ["pontuação decimal", { pontuacao: 2.5 }, "pontuacao", "A pontuação tem de ser um número inteiro."],
    ["pergunta curta", { pergunta: "Hã?" }, "pergunta", "A pergunta tem de ter pelo menos 5 caracteres."],
    ["ponto inválido", { ponto: "abc" }, "ponto", "Escolhe um ponto de interesse."],
  ])("recusa %s: 400", async (_nome, mudanca, campo, mensagem) => {
    const { espada } = await criarPontos();
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/desafios")
      .set("Cookie", cookie)
      .send({ ...dados(espada.id), ...mudanca });

    expect(res.status).toBe(400);
    expect(res.body.erros).toContainEqual({ campo, mensagem });
    expect(await Desafio.countDocuments()).toBe(0);
  });

  it("ponto que não existe: 400", async () => {
    await criarPontos();
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/desafios")
      .set("Cookie", cookie)
      .send(dados("665f1c2a9b1e8a0012345699"));

    expect(res.status).toBe(400);
    expect(res.body.erros).toContainEqual({ campo: "ponto", mensagem: "O ponto não existe." });
  });

  it("sem sessão: 401; com sessão de visitante: 403", async () => {
    const { espada } = await criarPontos();
    const visita = await iniciarVisita();

    const semSessao = await request(app).post("/api/desafios").send(dados(espada.id));
    const visitante = await request(app).post("/api/desafios").set("Cookie", visita).send(dados(espada.id));

    expect(semSessao.status).toBe(401);
    expect(visitante.status).toBe(403);
    expect(await Desafio.countDocuments()).toBe(0);
  });

  it("Utilizador edita rascunhos, mas não um desafio publicado (403)", async () => {
    const { espada } = await criarPontos();
    const rascunho = await Desafio.create(dados(espada.id));
    const publicado = await Desafio.create({ ...dados(espada.id), publicado: true });
    const cookie = await entrar("utilizador");
    const novo = { ...dados(espada.id), opcoes: ["Sim", "Não"], indiceCorreto: 0, pontuacao: 15 };

    const ok = await request(app).put(`/api/desafios/${rascunho.id}`).set("Cookie", cookie).send(novo);
    const proibido = await request(app).put(`/api/desafios/${publicado.id}`).set("Cookie", cookie).send(novo);

    expect(ok.status).toBe(200);
    expect(ok.body.desafio.opcoes).toEqual(["Sim", "Não"]);
    expect(ok.body.desafio.indiceCorreto).toBe(0);
    expect(proibido.status).toBe(403);
    expect(proibido.body.erro).toBe("Só um Gestor pode editar um desafio publicado.");
  });

  it("Utilizador não publica nem remove (403)", async () => {
    const { espada } = await criarPontos();
    const desafio = await Desafio.create(dados(espada.id));
    const cookie = await entrar("utilizador");

    const publicar = await request(app)
      .patch(`/api/desafios/${desafio.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: true });
    const remover = await request(app).delete(`/api/desafios/${desafio.id}`).set("Cookie", cookie);

    expect(publicar.status).toBe(403);
    expect(remover.status).toBe(403);
    expect(await Desafio.countDocuments({ publicado: false })).toBe(1);
  });

  it("Gestor publica (o visitante passa a ver) e remove (204)", async () => {
    const { espada } = await criarPontos();
    const desafio = await Desafio.create(dados(espada.id));
    const cookie = await entrar("gestor");

    const publicar = await request(app)
      .patch(`/api/desafios/${desafio.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: true });
    const visitante = await request(app).get(`/api/desafios/${desafio.id}`);
    const remover = await request(app).delete(`/api/desafios/${desafio.id}`).set("Cookie", cookie);

    expect(publicar.status).toBe(200);
    expect(publicar.body.desafio.publicado).toBe(true);
    expect(visitante.status).toBe(200);
    expect(remover.status).toBe(204);
    expect(await Desafio.countDocuments()).toBe(0);
  });

  it("não remove um ponto que tem desafios (409)", async () => {
    const { espada } = await criarPontos();
    await Desafio.create(dados(espada.id));
    const cookie = await entrar("gestor");

    const res = await request(app).delete(`/api/pontos/${espada.id}`).set("Cookie", cookie);

    expect(res.status).toBe(409);
    expect(res.body.erro).toBe("Não é possível remover um ponto que tem desafios. Remove primeiro os desafios.");
    expect(await Ponto.countDocuments({ _id: espada.id })).toBe(1);
  });
});