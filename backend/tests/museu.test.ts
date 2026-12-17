import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Museu from "../src/models/Museu.js";
import { criarUser, fazerLogin } from "./helpers.js";

const DADOS = {
  nome: "Vanguarda · Museu das Armas Antigas",
  descricao: "Armas e armaduras da Idade Média à pólvora.",
  contactos: { email: "geral@vanguarda.pt", telefone: "+351 220 000 000", morada: "Porto" },
  horario: "Terça a domingo, 10h às 18h",
  imagem: { url: "/uploads/museu.jpg", creditos: "Foto de Ana Silva" },
};

describe("API do museu", () => {
  it("GET sem museu configurado: 404", async () => {
    const res = await request(app).get("/api/museu");

    expect(res.status).toBe(404);
  });

  it("GET é público: 200 sem sessão", async () => {
    await Museu.create(DADOS);

    const res = await request(app).get("/api/museu");

    expect(res.status).toBe(200);
    expect(res.body.museu.nome).toBe(DADOS.nome);
    expect(res.body.museu.imagem.creditos).toBe("Foto de Ana Silva");
  });

  it("PUT sem sessão: 401", async () => {
    const res = await request(app).put("/api/museu").send(DADOS);

    expect(res.status).toBe(401);
  });

  it("PUT como utilizador: 403 e nada é gravado", async () => {
    await criarUser("ana", "ativa", "utilizador");
    const cookie = await fazerLogin("ana");

    const res = await request(app).put("/api/museu").set("Cookie", cookie).send(DADOS);

    expect(res.status).toBe(403);
    expect(await Museu.countDocuments()).toBe(0);
  });

  it("PUT como gestor: 403", async () => {
    await criarUser("gil", "ativa", "gestor");
    const cookie = await fazerLogin("gil");

    const res = await request(app).put("/api/museu").set("Cookie", cookie).send(DADOS);

    expect(res.status).toBe(403);
  });

  it("PUT como admin: 200 e fica sempre um só museu", async () => {
    await criarUser("adm", "ativa", "admin");
    const cookie = await fazerLogin("adm");

    await request(app).put("/api/museu").set("Cookie", cookie).send(DADOS);
    const res = await request(app)
      .put("/api/museu")
      .set("Cookie", cookie)
      .send({ ...DADOS, horario: "Todos os dias, 9h às 17h" });

    expect(res.status).toBe(200);
    expect(res.body.museu.horario).toBe("Todos os dias, 9h às 17h");
    expect(await Museu.countDocuments()).toBe(1);
  });

  it("PUT com dados inválidos: 400 com os campos errados", async () => {
    await criarUser("adm", "ativa", "admin");
    const cookie = await fazerLogin("adm");

    const res = await request(app)
      .put("/api/museu")
      .set("Cookie", cookie)
      .send({ nome: "", descricao: "curta", imagem: { url: "javascript:alert(1)" } });

    expect(res.status).toBe(400);
    const campos = res.body.erros.map((e: { campo: string }) => e.campo);
    expect(campos).toEqual(expect.arrayContaining(["nome", "descricao", "imagem.url"]));
  });
    it("PUT com imagem sem créditos: 400 em imagem.creditos (RNF14)", async () => {
    await criarUser("adm", "ativa", "admin");
    const cookie = await fazerLogin("adm");

    const res = await request(app)
      .put("/api/museu")
      .set("Cookie", cookie)
      .send({ ...DADOS, imagem: { url: "/uploads/museu.jpg", creditos: "" } });

    expect(res.status).toBe(400);
    expect(res.body.erros).toEqual([{ campo: "imagem.creditos", mensagem: "Indica a fonte e a licença da imagem." }]);
  });

  it("PUT sem imagem não precisa de créditos e limpa a imagem antiga", async () => {
    await criarUser("adm", "ativa", "admin");
    const cookie = await fazerLogin("adm");
    await request(app).put("/api/museu").set("Cookie", cookie).send(DADOS);

    const res = await request(app)
      .put("/api/museu")
      .set("Cookie", cookie)
      .send({ ...DADOS, imagem: { url: "", creditos: "" } });

    expect(res.status).toBe(200);
    expect(res.body.museu.imagem.url).toBe("");
  });
});