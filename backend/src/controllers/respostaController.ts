import type { Request, Response, NextFunction } from "express";
import Resposta from "../models/Resposta.js";
import Desafio from "../models/Desafio.js";
import { atribuirDistincoes } from "../services/percursoService.js";
import { eDuplicado } from "../utils/errosMongoose.js";

// Só o que precisamos do ponto depois do populate
interface PontoDoDesafio {
  publicado: boolean;
  sala: { publicado: boolean } | null;
}

// Desafio que o visitante pode responder: publicado, de um ponto publicado numa sala publicada.
// Traz o indiceCorreto (select:false no modelo): só o servidor o usa para corrigir.
async function desafioVisivel(id: string) {
  const desafio = await Desafio.findOne({ _id: id, publicado: true })
    .select("+indiceCorreto")
    .populate({ path: "ponto", select: "publicado sala", populate: { path: "sala", select: "publicado" } });

  const ponto = desafio?.ponto as unknown as PontoDoDesafio | null;
  return ponto?.publicado && ponto.sala?.publicado ? desafio : null;
}

// Soma dos pontos de todas as respostas da sessão
async function pontuacaoDaSessao(sessao: string | undefined) {
  const respostas = await Resposta.find({ sessao }).select("pontos");
  return respostas.reduce((total, r) => total + r.pontos, 0);
}

// POST /api/respostas (visitante). Só a 1.ª resposta a cada desafio conta.
export async function responder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessao = req.sessao?.id;
    const { desafio: desafioId, opcao } = req.body;

    const desafio = await desafioVisivel(desafioId);
    if (!desafio) {
      res.status(404).json({ erro: "Desafio não encontrado." });
      return;
    }

    // Ex.: com 3 opções só vale 0, 1 ou 2
    if (opcao >= desafio.opcoes.length) {
      res.status(400).json({ erro: "Dados inválidos.", erros: [{ campo: "opcao", mensagem: "Escolhe uma opção." }] });
      return;
    }

    // A correção é feita aqui, no servidor (o visitante nunca recebeu o indiceCorreto)
    const correta = opcao === desafio.indiceCorreto;
    const pontos = correta ? desafio.pontuacao : 0;

    try {
      const resposta = await Resposta.create({ sessao, desafio: desafio._id, opcao, correta, pontos });
      res.status(201).json({
        mensagem: correta ? `Certo! Ganhaste ${pontos} pontos.` : "Não acertaste. Não ganhaste pontos.",
        resposta,
        // Só depois de responder (a resposta já não pode mudar) é que o guia mostra qual era a correta
        opcaoCorreta: desafio.indiceCorreto,
        pontuacao: await pontuacaoDaSessao(sessao),
        // Esta resposta pode ter completado um percurso
        distincoes: await atribuirDistincoes(sessao, desafio.ponto._id.toString()),
      });
    } catch (err) {
      // O índice único (sessao, desafio) recusou: já tinha respondido. Não soma pontos.
      if (!eDuplicado(err)) throw err;
      const anterior = await Resposta.findOne({ sessao, desafio: desafio._id });
      res.status(409).json({
        erro: "Já respondeste a este desafio. Só a primeira resposta conta.",
        resposta: anterior,
        opcaoCorreta: desafio.indiceCorreto,
        pontuacao: await pontuacaoDaSessao(sessao),
        distincoes: await atribuirDistincoes(sessao, desafio.ponto._id.toString()),
      });
    }
  } catch (err) {
    next(err);
  }
}

// GET /api/respostas (visitante): desafios respondidos nesta visita e pontuação acumulada.
// Aqui o desafio já vem com as opções e o indiceCorreto: já foi respondido, a resposta não muda
// e o guia pode voltar a mostrar o resultado (qual escolheu e qual era a correta).
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const respostas = await Resposta.find({ sessao: req.sessao?.id })
      .sort("data")
      .populate({ path: "desafio", select: "pergunta opcoes indiceCorreto pontuacao ponto", populate: { path: "ponto", select: "titulo" } });

    const pontuacao = respostas.reduce((total, r) => total + r.pontos, 0);
    const certas = respostas.filter((r) => r.correta).length;

    res.json({ respostas, total: respostas.length, certas, pontuacao });
  } catch (err) {
    next(err);
  }
}