import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import Mensagem from "../models/Mensagem.js";
import Sessao from "../models/Sessao.js";
import { emitir, SALA_STAFF, salaSessao } from "../sockets/index.js";
import type { DadosMensagem, ListarConversasQuery } from "../validators/mensagemSchemas.js";

// Mensagens de uma conversa, da mais antiga para a mais recente.
// De quem respondeu só vai o nome (nunca o email ou o perfil).
function lerConversa(sessao: string | undefined) {
  return Mensagem.find({ sessao }).sort("data _id").populate("autor", "nome");
}

// Procura a conversa do endereço (/conversas/:id). Se não existir responde 404 e devolve null.
async function procurarSessao(req: Request, res: Response) {
  const id = req.params.id;
  const sessao = mongoose.isValidObjectId(id) ? await Sessao.findById(id) : null;
  if (!sessao) res.status(404).json({ erro: "Conversa não encontrada." });
  return sessao;
}

// Visitante: a conversa é sempre a da visita do cookie

// POST /api/mensagens
export async function enviar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { texto } = req.body as DadosMensagem;
    const mensagem = await Mensagem.create({
      sessao: req.sessao?.id,
      autorTipo: "visitante",
      texto,
      lidaPeloVisitante: true, // foi ele que a escreveu
    });

    // Primeiro guarda na BD e só depois avisa, para nunca aparecer uma mensagem que não ficou no histórico
    emitir([SALA_STAFF, salaSessao(mensagem.sessao.toString())], "mensagem", mensagem);
    res.status(201).json({ mensagem });
  } catch (err) {
    next(err);
  }
}

// GET /api/mensagens/minhas
export async function minhas(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json({ mensagens: await lerConversa(req.sessao?.id) });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/mensagens/minhas/lidas
export async function marcarMinhasLidas(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await Mensagem.updateMany({ sessao: req.sessao?.id, lidaPeloVisitante: false }, { lidaPeloVisitante: true });
    res.json({ mensagem: "Mensagens marcadas como lidas." });
  } catch (err) {
    next(err);
  }
}

// Equipa: Administrador, Gestor e Utilizador

// GET /api/mensagens/conversas: uma linha por visitante, com a última mensagem e quantas faltam ler
export async function listarConversas(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit } = res.locals.query as ListarConversasQuery;

    const [conversas, sessoes] = await Promise.all([
      Mensagem.aggregate([
        { $sort: { data: 1, _id: 1 } },
        // Junta as mensagens da mesma visita. O $last fica com os dados da mais recente.
        {
          $group: {
            _id: "$sessao",
            ultimaMensagem: { $last: "$texto" },
            ultimoAutorTipo: { $last: "$autorTipo" },
            data: { $last: "$data" },
            porLer: { $sum: { $cond: ["$lidaPeloStaff", 0, 1] } },
          },
        },
        { $sort: { data: -1, _id: 1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
      ]),
      Mensagem.distinct("sessao"), // para saber quantas conversas há ao todo
    ]);

    res.json({
      conversas,
      total: sessoes.length,
      pagina: page,
      limite: limit,
      totalPaginas: Math.ceil(sessoes.length / limit),
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/mensagens/conversas/:id
export async function obterConversa(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessao = await procurarSessao(req, res);
    if (!sessao) return;

    res.json({ sessao, mensagens: await lerConversa(sessao.id) });
  } catch (err) {
    next(err);
  }
}

// POST /api/mensagens/conversas/:id
export async function responder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessao = await procurarSessao(req, res);
    if (!sessao) return;

    // Depois de a visita expirar, o visitante já não consegue ler a resposta
    if (sessao.expiraEm <= new Date()) {
      res.status(409).json({ erro: "Esta visita já terminou. O visitante não ia receber a resposta." });
      return;
    }

    const { texto } = req.body as DadosMensagem;
    const mensagem = await Mensagem.create({
      sessao: sessao._id,
      autorTipo: "staff",
      autor: req.user?.id,
      texto,
      lidaPeloStaff: true,
    });
    await mensagem.populate("autor", "nome");

    emitir([SALA_STAFF, salaSessao(sessao.id)], "mensagem", mensagem);
    res.status(201).json({ mensagem });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/mensagens/conversas/:id/lidas (basta uma pessoa da equipa ler)
export async function marcarConversaLida(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessao = await procurarSessao(req, res);
    if (!sessao) return;

    await Mensagem.updateMany({ sessao: sessao._id, lidaPeloStaff: false }, { lidaPeloStaff: true });
    res.json({ mensagem: "Mensagens marcadas como lidas." });
  } catch (err) {
    next(err);
  }
}