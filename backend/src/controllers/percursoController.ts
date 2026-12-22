import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import type { HydratedDocument, QueryFilter } from "mongoose";
import Percurso from "../models/Percurso.js";
import type { IPercurso } from "../models/Percurso.js";
import Ponto from "../models/Ponto.js";
import Distincao from "../models/Distincao.js";
import { responderErroMongoose } from "../utils/errosMongoose.js";
import { paginar, escaparRegex } from "../utils/listagem.js";
import type { ListarPercursosQuery } from "../validators/percursoSchemas.js";

// Cada ponto vem com título, categoria, imagem e sala (nome e piso).
// O populate mantém a ordem do array: é a ordem do percurso.
const COM_PONTOS = {
  path: "pontos",
  select: "titulo categoria imagem sala publicado",
  populate: { path: "sala", select: "nome piso publicado" },
};

// Só o que precisamos de um ponto depois do populate
interface PontoDoPercurso {
  publicado: boolean;
  sala: { publicado: boolean } | null;
}

// Prepara o percurso para a resposta.
// O visitante só vê os pontos publicados de salas publicadas (a ordem não muda).
function paraResposta(percurso: HydratedDocument<IPercurso>, visitante: boolean) {
  const dados = percurso.toJSON() as unknown as { pontos: PontoDoPercurso[] };
  if (visitante) {
    dados.pontos = dados.pontos.filter((ponto) => ponto.publicado && ponto.sala?.publicado);
  }
  return dados;
}

// Procura o percurso do :id. Se não existir, responde 404 e devolve null.
async function encontrarPercurso(req: Request, res: Response) {
  const id = req.params.id;
  const percurso = mongoose.isValidObjectId(id) ? await Percurso.findById(id) : null;
  if (!percurso) res.status(404).json({ erro: "Percurso não encontrado." });
  return percurso;
}

// Dados que o pedido pode mudar (o "publicado" fica de fora)
function dadosDoPedido(req: Request) {
  const { nome, descricao, duracaoMin, pontos } = req.body;
  return { nome, descricao, duracaoMin, pontos };
}

// Confirma que todos os pontos existem. Se faltar algum, responde 400 e devolve false.
async function pontosExistem(ids: string[], res: Response) {
  const encontrados = await Ponto.countDocuments({ _id: { $in: ids } });
  if (encontrados !== ids.length) {
    res.status(400).json({ erro: "Dados inválidos.", erros: [{ campo: "pontos", mensagem: "Há pontos que não existem." }] });
    return false;
  }
  return true;
}

// GET /api/percursos (com paginação, pesquisa, filtro e ordenação)
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, q, sort, publicado } = res.locals.query as ListarPercursosQuery;

    const filtro: QueryFilter<IPercurso> = {};
    if (q) filtro.nome = { $regex: escaparRegex(q), $options: "i" }; // parte do nome
    if (publicado !== undefined) filtro.publicado = publicado;

    // Visitante (sem sessão) só vê percursos publicados
    if (!req.user) filtro.publicado = true;

    const { itens, ...paginas } = await paginar(Percurso, filtro, {
      page,
      limit,
      sort: sort ?? "nome",
      populate: COM_PONTOS,
    });

    const percursos = itens.map((percurso) => paraResposta(percurso, !req.user));
    res.json({ percursos, ...paginas });
  } catch (err) {
    next(err);
  }
}

// GET /api/percursos/:id (os pontos vêm pela ordem do percurso)
export async function obter(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const percurso = await encontrarPercurso(req, res);
    if (!percurso) return;

    // Rascunho é invisível para o visitante: 404
    if (!req.user && !percurso.publicado) {
      res.status(404).json({ erro: "Percurso não encontrado." });
      return;
    }

    await percurso.populate(COM_PONTOS);
    res.json({ percurso: paraResposta(percurso, !req.user) });
  } catch (err) {
    next(err);
  }
}

// POST /api/percursos (Utilizador+). Fica sempre em rascunho.
export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dados = dadosDoPedido(req);
    if (!(await pontosExistem(dados.pontos, res))) return;

    const percurso = await Percurso.create(dados);
    await percurso.populate(COM_PONTOS);
    res.status(201).json({ percurso: paraResposta(percurso, false) });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PUT /api/percursos/:id (Utilizador+). Substitui os dados todos, incluindo a ordem dos pontos.
export async function atualizar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const percurso = await encontrarPercurso(req, res);
    if (!percurso) return;

    // O Utilizador só mexe em rascunhos
    if (req.user?.perfil === "utilizador" && percurso.publicado) {
      res.status(403).json({ erro: "Só um Gestor pode editar um percurso publicado." });
      return;
    }

    const dados = dadosDoPedido(req);
    if (!(await pontosExistem(dados.pontos, res))) return;

    percurso.set(dados);
    await percurso.save();
    await percurso.populate(COM_PONTOS);

    res.json({ percurso: paraResposta(percurso, false) });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PATCH /api/percursos/:id/publicacao (Gestor+)
export async function mudarPublicacao(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const percurso = await encontrarPercurso(req, res);
    if (!percurso) return;

    percurso.publicado = req.body.publicado;
    await percurso.save();
    await percurso.populate(COM_PONTOS);

    res.json({ percurso: paraResposta(percurso, false) });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/percursos/:id (Gestor+). Não remove se algum visitante já o concluiu.
export async function remover(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const percurso = await encontrarPercurso(req, res);
    if (!percurso) return;

    // As distinções contam como "percurso concluído" (resumo do visitante e dashboard).
    // Para o tirar do guia basta despublicar.
    const temDistincoes = await Distincao.exists({ percurso: percurso._id });
    if (temDistincoes) {
      res.status(409).json({ erro: "Não é possível remover um percurso que já foi concluído por visitantes. Despublica-o." });
      return;
    }

    await percurso.deleteOne();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
