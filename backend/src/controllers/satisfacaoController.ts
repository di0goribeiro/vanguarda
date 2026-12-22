import type { Request, Response, NextFunction } from "express";
import type { QueryFilter } from "mongoose";
import Satisfacao from "../models/Satisfacao.js";
import type { ISatisfacao } from "../models/Satisfacao.js";
import { eDuplicado } from "../utils/errosMongoose.js";
import { paginar } from "../utils/listagem.js";
import type { ListarSatisfacaoQuery } from "../validators/satisfacaoSchemas.js";

// POST /api/satisfacao (visitante). Só uma avaliação por visita.
export async function avaliar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { global, clareza, comentario } = req.body;
    // A sessão vem do cookie, nunca do body. A data é posta pelo modelo.
    const satisfacao = await Satisfacao.create({ sessao: req.sessao?.id, global, clareza, comentario });
    res.status(201).json({ mensagem: "Obrigado pela tua avaliação.", satisfacao });
  } catch (err) {
    // O índice único (sessao) recusou: esta visita já foi avaliada
    if (eDuplicado(err)) {
      res.status(409).json({ erro: "Já avaliaste esta visita. Só podes responder uma vez." });
      return;
    }
    next(err);
  }
}

// GET /api/satisfacao/minha (visitante): a avaliação desta visita, ou null se ainda não avaliou
export async function minha(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const satisfacao = await Satisfacao.findOne({ sessao: req.sessao?.id });
    res.json({ satisfacao });
  } catch (err) {
    next(err);
  }
}

// GET /api/satisfacao (Gestor+): respostas com paginação, pesquisa, filtros e ordenação.
// Os filtros juntam-se: uma resposta só aparece se cumprir todos.
export async function listar(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, q, sort, de, ate, classificacao } = res.locals.query as ListarSatisfacaoQuery;

    const filtro: QueryFilter<ISatisfacao> = {};
    if (q) filtro.$text = { $search: q }; // usa o índice de texto do comentário
    if (classificacao) filtro.global = classificacao;

    // Do início do dia "de" até ao fim do dia "ate"
    const datas: { $gte?: Date; $lte?: Date } = {};
    if (de) datas.$gte = new Date(`${de}T00:00:00.000Z`);
    if (ate) datas.$lte = new Date(`${ate}T23:59:59.999Z`);
    if (de || ate) filtro.data = datas;

    // Com a mesma classificação global, a clareza desempata (5 e 5 fica à frente de 5 e 4)
    let ordem: string = sort ?? "-data";
    if (ordem === "-global") ordem = "-global -clareza";
    if (ordem === "global") ordem = "global clareza";

    const { itens, ...paginas } = await paginar(Satisfacao, filtro, {
      page,
      limit,
      sort: ordem,
      select: "-sessao", // as respostas são anónimas: o id da visita não sai da API
    });

    // Médias de todas as respostas filtradas, não só as desta página
    const [medias] = await Satisfacao.aggregate<{ global: number; clareza: number }>([
      { $match: filtro },
      { $group: { _id: null, global: { $avg: "$global" }, clareza: { $avg: "$clareza" } } },
    ]);

    res.json({
      respostas: itens,
      mediaGlobal: medias?.global ?? null, // null = sem respostas
      mediaClareza: medias?.clareza ?? null,
      ...paginas,
    });
  } catch (err) {
    next(err);
  }
}
