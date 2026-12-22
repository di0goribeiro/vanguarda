import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import type { QueryFilter } from "mongoose";
import Desafio from "../models/Desafio.js";
import type { IDesafio } from "../models/Desafio.js";
import Ponto from "../models/Ponto.js";
import Sala from "../models/Sala.js";
import Resposta from "../models/Resposta.js";
import { responderErroMongoose } from "../utils/errosMongoose.js";
import { paginar, escaparRegex } from "../utils/listagem.js";
import type { ListarDesafiosQuery } from "../validators/desafioSchemas.js";

// O ponto vem com o título, o id da sala e se está publicado (para a tabela do backoffice e para o guia)
const COM_PONTO = { path: "ponto", select: "titulo sala publicado" };

// A equipa (com sessão) vê a opção correta para a poder editar.
// O visitante nunca a recebe: o campo tem select:false no modelo.
const campos = (req: Request) => (req.user ? "+indiceCorreto" : "");

// Ids dos pontos que o visitante pode ver: publicados e de salas publicadas
async function pontosVisiveis() {
  const salas = await Sala.find({ publicado: true }).distinct("_id");
  return Ponto.find({ publicado: true, sala: { $in: salas } }).distinct("_id");
}

// Procura o desafio do :id. Se não existir, responde 404 e devolve null.
async function encontrarDesafio(req: Request, res: Response) {
  const id = req.params.id;
  const desafio = mongoose.isValidObjectId(id) ? await Desafio.findById(id).select(campos(req)) : null;
  if (!desafio) res.status(404).json({ erro: "Desafio não encontrado." });
  return desafio;
}

// Dados que o pedido pode mudar (o "publicado" fica de fora)
function dadosDoPedido(req: Request) {
  const { ponto, pergunta, opcoes, indiceCorreto, pontuacao } = req.body;
  return { ponto, pergunta, opcoes, indiceCorreto, pontuacao };
}

// Confirma que o ponto existe. Se não existir, responde 400 e devolve false.
async function pontoExiste(pontoId: string, res: Response) {
  const existe = await Ponto.exists({ _id: pontoId });
  if (!existe) {
    res.status(400).json({ erro: "Dados inválidos.", erros: [{ campo: "ponto", mensagem: "O ponto não existe." }] });
  }
  return Boolean(existe);
}

// GET /api/desafios (com paginação, pesquisa, filtros e ordenação)
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, q, sort, ponto, publicado } = res.locals.query as ListarDesafiosQuery;

    const filtro: QueryFilter<IDesafio> = {};
    if (q) filtro.pergunta = { $regex: escaparRegex(q), $options: "i" }; // parte da pergunta
    if (ponto) filtro.ponto = ponto;
    if (publicado !== undefined) filtro.publicado = publicado;

    // Visitante: só desafios publicados de pontos que ele pode ver (o filtro "publicado" não conta)
    if (!req.user) {
      const visiveis = await pontosVisiveis();
      filtro.publicado = true;
      filtro.ponto = ponto ? { $in: visiveis.filter((id) => id.equals(ponto)) } : { $in: visiveis };
    }

    const { itens, ...paginas } = await paginar(Desafio, filtro, {
      page,
      limit,
      sort: sort ?? "pergunta",
      populate: COM_PONTO,
      select: campos(req),
    });
    res.json({ desafios: itens, ...paginas });
  } catch (err) {
    next(err);
  }
}

// GET /api/desafios/:id
export async function obter(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const desafio = await encontrarDesafio(req, res);
    if (!desafio) return;

    // Rascunho (do desafio, do ponto ou da sala) é invisível para o visitante: 404
    if (!req.user) {
      const visiveis = await pontosVisiveis();
      if (!desafio.publicado || !visiveis.some((id) => id.equals(desafio.ponto))) {
        res.status(404).json({ erro: "Desafio não encontrado." });
        return;
      }
    }

    await desafio.populate(COM_PONTO);
    res.json({ desafio });
  } catch (err) {
    next(err);
  }
}

// POST /api/desafios (Utilizador+). Fica sempre em rascunho.
export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dados = dadosDoPedido(req);
    if (!(await pontoExiste(dados.ponto, res))) return;

    // O create devolve o documento todo (com a opção correta): só a equipa chega aqui
    const desafio = await Desafio.create(dados);
    await desafio.populate(COM_PONTO);
    res.status(201).json({ desafio });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PUT /api/desafios/:id (Utilizador+). Substitui os dados todos.
export async function atualizar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const desafio = await encontrarDesafio(req, res);
    if (!desafio) return;

    // O Utilizador só mexe em rascunhos
    if (req.user?.perfil === "utilizador" && desafio.publicado) {
      res.status(403).json({ erro: "Só um Gestor pode editar um desafio publicado." });
      return;
    }

    const dados = dadosDoPedido(req);
    if (!(await pontoExiste(dados.ponto, res))) return;

    desafio.set(dados);
    await desafio.save();
    await desafio.populate(COM_PONTO);

    res.json({ desafio });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PATCH /api/desafios/:id/publicacao (Gestor+)
export async function mudarPublicacao(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const desafio = await encontrarDesafio(req, res);
    if (!desafio) return;

    desafio.publicado = req.body.publicado;
    await desafio.save();
    await desafio.populate(COM_PONTO);

    res.json({ desafio });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/desafios/:id (Gestor+). Não remove se já tiver respostas.
export async function remover(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const desafio = await encontrarDesafio(req, res);
    if (!desafio) return;

    // Com respostas não se remove: os pontos que os visitantes ganharam deixavam de bater certo.
    // Para o tirar do guia basta despublicar.
    const temRespostas = await Resposta.exists({ desafio: desafio._id });
    if (temRespostas) {
      res.status(409).json({ erro: "Não é possível remover um desafio que já tem respostas. Despublica-o." });
      return;
    }

    await desafio.deleteOne();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}