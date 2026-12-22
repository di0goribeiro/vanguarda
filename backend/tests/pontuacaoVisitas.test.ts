import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Sala from "../src/models/Sala.js";
import Ponto from "../src/models/Ponto.js";
import Desafio from "../src/models/Desafio.js";
import Percurso from "../src/models/Percurso.js";
import Sessao from "../src/models/Sessao.js";
import Visita from "../src/models/Visita.js";
import Resposta from "../src/models/Resposta.js";
import Distincao from "../src/models/Distincao.js";

// Garante que os índices únicos já existem antes do primeiro teste
beforeAll(async () => {
  await Visita.init();
  await Resposta.init();
  await Distincao.init();
});

// Inicia a visita e devolve o cookie (ex.: "visita=...")
async function iniciarVisita() {
  const res = await request(app).post("/api/sessoes");
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0].split(";")[0];
}

// Um percurso com 2 pontos. Cada ponto tem 1 desafio (10 e 20 pontos) e a opção certa é sempre a 1.
async function criarDados() {
  const sala = await Sala.create({
    nome: "Sala 1 · Idade Média",
    descricao: "Espadas, machados e armas de haste dos séculos XI a XV.",
    piso: 0,
    publicado: true,
  });

  const ponto = {
    descricao: "Peça da coleção do museu, com mais de 500 anos.",
    sala: sala.id,
    publicado: true,
  };
  const espada = await Ponto.create({ ...ponto, titulo: "Espada longa", categoria: "armas-brancas" });
  const machado = await Ponto.create({ ...ponto, titulo: "Machado de guerra", categoria: "armas-brancas" });

  const desafio = { opcoes: ["Bronze", "Aço"], indiceCorreto: 1, publicado: true };
  const desafioEspada = await Desafio.create({
    ...desafio,
    ponto: espada.id,
    pergunta: "De que material era feita a lâmina da espada?",
    pontuacao: 10,
  });
  const desafioMachado = await Desafio.create({
    ...desafio,
    ponto: machado.id,
    pergunta: "De que material era feita a lâmina do machado?",
    pontuacao: 20,
  });

  await Percurso.create({
    nome: "Cavaleiros medievais",
    descricao: "Percurso de teste pela coleção do museu.",
    duracaoMin: 20,
    pontos: [espada.id, machado.id],
    publicado: true,
  });

  return { espada, machado, desafioEspada, desafioMachado };
}

// Pedidos do visitante, sempre com o cookie da visita
function marcar(cookie: string, ponto: string) {
  return request(app).post("/api/visitas").set("Cookie", cookie).send({ ponto });
}
function responder(cookie: string, desafio: string, opcao: number) {
  return request(app).post("/api/respostas").set("Cookie", cookie).send({ desafio, opcao });
}
function consultar(cookie: string, caminho: string) {
  return request(app).get(caminho).set("Cookie", cookie);
}

describe("Pontuação sem duplicação", () => {
  it("acertar e depois errar não tira os pontos ganhos", async () => {
    const { desafioEspada } = await criarDados();
    const cookie = await iniciarVisita();

    await responder(cookie, desafioEspada.id, 1); // certa
    const segunda = await responder(cookie, desafioEspada.id, 0); // errada, já não conta

    expect(segunda.status).toBe(409);
    expect(segunda.body.pontuacao).toBe(10);
  });

  it("repetir um desafio não mexe nos pontos dos outros", async () => {
    const { desafioEspada, desafioMachado } = await criarDados();
    const cookie = await iniciarVisita();

    await responder(cookie, desafioEspada.id, 1);
    await responder(cookie, desafioMachado.id, 1);
    await responder(cookie, desafioEspada.id, 1); // repetida

    const res = await consultar(cookie, "/api/respostas");
    expect(res.body).toMatchObject({ total: 2, certas: 2, pontuacao: 30 });
  });

  it("os pontos enviados pelo visitante são ignorados: quem calcula é a API", async () => {
    const { desafioEspada } = await criarDados();
    const cookie = await iniciarVisita();

    const res = await request(app)
      .post("/api/respostas")
      .set("Cookie", cookie)
      .send({ desafio: desafioEspada.id, opcao: 0, correta: true, pontos: 9999 });

    expect(res.status).toBe(201);
    expect(res.body.resposta).toMatchObject({ correta: false, pontos: 0 });
    expect(res.body.pontuacao).toBe(0);
  });

  it("iniciar a visita outra vez não deixa repetir o desafio", async () => {
    const { desafioEspada } = await criarDados();
    const cookie = await iniciarVisita();
    await responder(cookie, desafioEspada.id, 1);

    await request(app).post("/api/sessoes").set("Cookie", cookie);
    const segunda = await responder(cookie, desafioEspada.id, 1);

    expect(segunda.status).toBe(409);
    expect(segunda.body.pontuacao).toBe(10);
    expect(await Sessao.countDocuments()).toBe(1);
  });

  it("despublicar e voltar a publicar o desafio não deixa responder outra vez", async () => {
    const { desafioEspada } = await criarDados();
    const cookie = await iniciarVisita();
    await responder(cookie, desafioEspada.id, 1);

    await Desafio.updateOne({ _id: desafioEspada.id }, { publicado: false });
    const escondido = await consultar(cookie, "/api/respostas");
    await Desafio.updateOne({ _id: desafioEspada.id }, { publicado: true });
    const segunda = await responder(cookie, desafioEspada.id, 1);

    expect(escondido.body.pontuacao).toBe(10); // os pontos já ganhos ficam
    expect(segunda.status).toBe(409);
    expect(segunda.body.pontuacao).toBe(10);
  });
});

describe("Visita única a cada ponto", () => {
  it("abrir a página do ponto não conta como visita: é preciso marcar", async () => {
    const { espada } = await criarDados();
    const cookie = await iniciarVisita();

    const pagina = await consultar(cookie, `/api/pontos/${espada.id}`);

    expect(pagina.status).toBe(200);
    expect(await Visita.countDocuments()).toBe(0);
  });

  it("marcar outra vez mantém a data da 1.ª visita", async () => {
    const { espada } = await criarDados();
    const cookie = await iniciarVisita();

    const primeira = await marcar(cookie, espada.id);
    const segunda = await marcar(cookie, espada.id);

    expect(segunda.status).toBe(200);
    expect(segunda.body.visita.data).toBe(primeira.body.visita.data);
  });

  it("iniciar a visita outra vez não conta o ponto a dobrar", async () => {
    const { espada } = await criarDados();
    const cookie = await iniciarVisita();
    await marcar(cookie, espada.id);

    await request(app).post("/api/sessoes").set("Cookie", cookie);
    const segunda = await marcar(cookie, espada.id);

    expect(segunda.status).toBe(200);
    expect(await Visita.countDocuments()).toBe(1);
  });

  it("não dá para marcar pontos na visita de outra pessoa", async () => {
    const { espada } = await criarDados();
    const minha = await iniciarVisita();
    const outra = await iniciarVisita();
    const dadosDaOutra = await consultar(outra, "/api/sessoes/atual");
    const idDaOutra = dadosDaOutra.body.sessao._id;

    const res = await request(app)
      .post("/api/visitas")
      .set("Cookie", minha)
      .send({ ponto: espada.id, sessao: idDaOutra });

    expect(res.status).toBe(201);
    expect(res.body.visita.sessao).not.toBe(idDaOutra);
    const visitasDaOutra = await consultar(outra, "/api/visitas");
    expect(visitasDaOutra.body.total).toBe(0);
  });
});

describe("Visita completa com tudo repetido", () => {
  it("o resumo conta cada ponto, cada desafio e a distinção uma só vez", async () => {
    const { espada, machado, desafioEspada, desafioMachado } = await criarDados();
    const cookie = await iniciarVisita();

    // Faz a visita toda duas vezes seguidas
    for (let volta = 1; volta <= 2; volta++) {
      await marcar(cookie, espada.id);
      await responder(cookie, desafioEspada.id, 1);
      await marcar(cookie, machado.id);
      await responder(cookie, desafioMachado.id, 1);
    }

    const visitas = await consultar(cookie, "/api/visitas");
    const respostas = await consultar(cookie, "/api/respostas");
    const progresso = await consultar(cookie, "/api/visitas/progresso");
    const distincoes = await consultar(cookie, "/api/distincoes");

    expect(visitas.body.total).toBe(2);
    expect(respostas.body).toMatchObject({ total: 2, certas: 2, pontuacao: 30 });
    expect(progresso.body.progresso[0]).toMatchObject({
      vistos: 2,
      percentagem: 100,
      desafiosRespondidos: 2,
      concluido: true,
    });
    expect(distincoes.body.total).toBe(1);

    // Na base de dados também só há um registo de cada
    expect(await Visita.countDocuments()).toBe(2);
    expect(await Resposta.countDocuments()).toBe(2);
  });
});