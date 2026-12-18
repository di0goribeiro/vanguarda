import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Percurso from "../src/models/Percurso.js";
import Ponto from "../src/models/Ponto.js";
import Sala from "../src/models/Sala.js";
import { criarUser, fazerLogin } from "./helpers.js";

// Cria uma sala e três pontos publicados (Espada, Elmo, Arcabuz)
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
  const arcabuz = await Ponto.create({ ...base, titulo: "Arcabuz", categoria: "armas-de-fogo" });
  return { sala, espada, elmo, arcabuz };
}

// Dados válidos de um percurso com os pontos indicados (pela ordem do array)
function dados(pontos: string[]) {
  return {
    nome: "Cavaleiros medievais",
    descricao: "Conhece as armas e as proteções de um cavaleiro do século XV.",
    duracaoMin: 20,
    pontos,
  };
}

// Títulos dos pontos de uma resposta, pela ordem em que vieram
const titulos = (pontos: { titulo: string }[]) => pontos.map((p) => p.titulo);

// Cria a conta, faz login e devolve o cookie
async function entrar(perfil: "utilizador" | "gestor" | "admin") {
  await criarUser(perfil, "ativa", perfil);
  return fazerLogin(perfil);
}

describe("API dos percursos", () => {
  it("visitante só vê percursos publicados", async () => {
    const { espada } = await criarPontos();
    await Percurso.create({ ...dados([espada.id]), publicado: true });
    await Percurso.create({ ...dados([espada.id]), nome: "Rascunho" });

    const res = await request(app).get("/api/percursos");

    expect(res.status).toBe(200);
    expect(res.body.percursos).toHaveLength(1);
    expect(res.body.total).toBe(1);
  });

  it("visitante não vê pontos em rascunho nem de salas em rascunho, e a ordem mantém-se", async () => {
    const { espada, elmo, arcabuz } = await criarPontos();
    const salaEscondida = await Sala.create({ nome: "Sala 9", descricao: "Sala ainda em preparação.", piso: 1 });
    const pontoEscondido = await Ponto.create({
      titulo: "Besta",
      descricao: "Arma de arremesso com arco montado numa coronha.",
      categoria: "armas-de-arremesso",
      sala: salaEscondida.id,
      publicado: true,
    });
    await Ponto.updateOne({ _id: elmo.id }, { publicado: false });
    const percurso = await Percurso.create({
      ...dados([arcabuz.id, elmo.id, pontoEscondido.id, espada.id]),
      publicado: true,
    });

    const res = await request(app).get(`/api/percursos/${percurso.id}`);

    expect(res.status).toBe(200);
    expect(titulos(res.body.percurso.pontos)).toEqual(["Arcabuz", "Espada longa"]);
  });

  it("rascunho e id inválido dão 404 ao visitante", async () => {
    const { espada } = await criarPontos();
    const percurso = await Percurso.create(dados([espada.id]));

    const rascunho = await request(app).get(`/api/percursos/${percurso.id}`);
    const invalido = await request(app).get("/api/percursos/abc");

    expect(rascunho.status).toBe(404);
    expect(invalido.status).toBe(404);
  });

  it("criar sem sessão: 401", async () => {
    const { espada } = await criarPontos();

    const res = await request(app).post("/api/percursos").send(dados([espada.id]));

    expect(res.status).toBe(401);
  });

  it("utilizador cria percurso: 201, fica em rascunho e guarda a ordem enviada", async () => {
    const { espada, elmo, arcabuz } = await criarPontos();
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/percursos")
      .set("Cookie", cookie)
      .send({ ...dados([elmo.id, arcabuz.id, espada.id]), publicado: true });

    expect(res.status).toBe(201);
    expect(res.body.percurso.publicado).toBe(false);
    expect(titulos(res.body.percurso.pontos)).toEqual(["Elmo de cavaleiro", "Arcabuz", "Espada longa"]);
    expect(res.body.percurso.pontos[0].sala.nome).toBe("Sala 1 · Idade Média");
  });

  it("mudar a ordem: a nova ordem fica guardada e o guia recebe-a igual", async () => {
    const { espada, elmo, arcabuz } = await criarPontos();
    const percurso = await Percurso.create({ ...dados([espada.id, elmo.id, arcabuz.id]), publicado: true });
    const cookie = await entrar("gestor");

    const put = await request(app)
      .put(`/api/percursos/${percurso.id}`)
      .set("Cookie", cookie)
      .send(dados([arcabuz.id, espada.id, elmo.id]));
    const guia = await request(app).get(`/api/percursos/${percurso.id}`); // sem sessão, como no guia

    expect(put.status).toBe(200);
    expect(titulos(guia.body.percurso.pontos)).toEqual(["Arcabuz", "Espada longa", "Elmo de cavaleiro"]);
  });

  it("dados inválidos: 400 com os campos errados", async () => {
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/percursos")
      .set("Cookie", cookie)
      .send({ nome: "", descricao: "curta", duracaoMin: 2.5, pontos: [] });

    expect(res.status).toBe(400);
    const campos = res.body.erros.map((e: { campo: string }) => e.campo);
    expect(campos).toEqual(expect.arrayContaining(["nome", "descricao", "duracaoMin", "pontos"]));
  });

  it("o mesmo ponto duas vezes: 400", async () => {
    const { espada } = await criarPontos();
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/percursos")
      .set("Cookie", cookie)
      .send(dados([espada.id, espada.id]));

    expect(res.status).toBe(400);
    expect(res.body.erros[0].campo).toBe("pontos");
  });

  it("ponto que não existe: 400", async () => {
    const { espada } = await criarPontos();
    const cookie = await entrar("utilizador");

    const res = await request(app)
      .post("/api/percursos")
      .set("Cookie", cookie)
      .send(dados([espada.id, "665f1c2a9b1e8a0012345678"]));

    expect(res.status).toBe(400);
    expect(res.body.erros).toEqual([{ campo: "pontos", mensagem: "Há pontos que não existem." }]);
  });

  it("utilizador não edita um percurso publicado: 403", async () => {
    const { espada } = await criarPontos();
    const percurso = await Percurso.create({ ...dados([espada.id]), publicado: true });
    const cookie = await entrar("utilizador");

    const res = await request(app).put(`/api/percursos/${percurso.id}`).set("Cookie", cookie).send(dados([espada.id]));

    expect(res.status).toBe(403);
  });

  it.each([
    ["publicar", "patch", "/publicacao"],
    ["remover", "delete", ""],
  ] as const)("utilizador não pode %s: 403", async (_acao, metodo, fim) => {
    const { espada } = await criarPontos();
    const percurso = await Percurso.create(dados([espada.id]));
    const cookie = await entrar("utilizador");

    const res = await request(app)[metodo](`/api/percursos/${percurso.id}${fim}`).set("Cookie", cookie).send({ publicado: true });

    expect(res.status).toBe(403);
  });

  it("gestor publica e o visitante passa a ver o percurso", async () => {
    const { espada } = await criarPontos();
    const percurso = await Percurso.create(dados([espada.id]));
    const cookie = await entrar("gestor");

    const res = await request(app)
      .patch(`/api/percursos/${percurso.id}/publicacao`)
      .set("Cookie", cookie)
      .send({ publicado: true });
    const guia = await request(app).get(`/api/percursos/${percurso.id}`);

    expect(res.status).toBe(200);
    expect(res.body.percurso.publicado).toBe(true);
    expect(guia.status).toBe(200);
  });

  it("gestor remove percurso: 204", async () => {
    const { espada } = await criarPontos();
    const percurso = await Percurso.create(dados([espada.id]));
    const cookie = await entrar("gestor");

    const res = await request(app).delete(`/api/percursos/${percurso.id}`).set("Cookie", cookie);

    expect(res.status).toBe(204);
    expect(await Percurso.countDocuments()).toBe(0);
  });

  it("não remove um ponto que faz parte de um percurso: 409", async () => {
    const { espada } = await criarPontos();
    await Percurso.create(dados([espada.id]));
    const cookie = await entrar("gestor");

    const res = await request(app).delete(`/api/pontos/${espada.id}`).set("Cookie", cookie);

    expect(res.status).toBe(409);
    expect(await Ponto.exists({ _id: espada.id })).toBeTruthy();
  });

  it("pesquisa pelo nome", async () => {
    const { espada } = await criarPontos();
    await Percurso.create({ ...dados([espada.id]), publicado: true });
    await Percurso.create({ ...dados([espada.id]), nome: "Da espada à pólvora", publicado: true });

    const res = await request(app).get("/api/percursos?q=pólvora");

    expect(res.body.percursos).toHaveLength(1);
    expect(res.body.percursos[0].nome).toBe("Da espada à pólvora");
  });
});
