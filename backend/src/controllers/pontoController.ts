import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import QRCode from "qrcode";
import type { HydratedDocument, QueryFilter } from "mongoose";
import Ponto from "../models/Ponto.js";
import type { IPonto } from "../models/Ponto.js";
import Sala from "../models/Sala.js";
import Percurso from "../models/Percurso.js";
import Visita from "../models/Visita.js"; 
import Desafio from "../models/Desafio.js";
import config from "../config/config.js";
import { responderErroMongoose } from "../utils/errosMongoose.js";
import { paginar } from "../utils/listagem.js";
import type { ListarPontosQuery } from "../validators/pontoSchemas.js";

// Procura o ponto do :id. Se não existir, responde 404 e devolve null.
// comRascunho: traz também o layoutRascunho (que por defeito não vem, ver o modelo)
async function encontrarPonto(req: Request, res: Response, comRascunho = false) {
  const id = req.params.id;
  const consulta = Ponto.findById(id);
  if (comRascunho) consulta.select("+layoutRascunho");
  const ponto = mongoose.isValidObjectId(id) ? await consulta : null;
  if (!ponto) res.status(404).json({ erro: "Ponto não encontrado." });
  return ponto;
}

// Dados que o pedido pode mudar (o "publicado" fica de fora)
function dadosDoPedido(req: Request) {
  const { titulo, descricao, categoria, sala, imagem, galeria, videoUrl, documentos } = req.body;
  return {
    titulo,
    descricao,
    categoria,
    sala,
    imagem: imagem ?? {},
    galeria: galeria ?? [],
    videoUrl: videoUrl ?? "",
    documentos: documentos ?? [],
  };
}

// Confirma que a sala existe. Se não existir, responde 400 e devolve false.
async function salaExiste(salaId: string, res: Response) {
  const existe = await Sala.exists({ _id: salaId });
  if (!existe) {
    res.status(400).json({ erro: "Dados inválidos.", erros: [{ campo: "sala", mensagem: "A sala não existe." }] });
  }
  return Boolean(existe);
}

// GET /api/pontos (com paginação, pesquisa, filtros e ordenação)
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, q, sort, sala, categoria, publicado } = res.locals.query as ListarPontosQuery;

    const filtro: QueryFilter<IPonto> = {};
    if (q) filtro.$text = { $search: q }; // usa o índice de texto (título e descrição)
    if (sala) filtro.sala = sala;
    if (categoria) filtro.categoria = categoria;
    if (publicado !== undefined) filtro.publicado = publicado;

    // Visitante: só pontos publicados de salas publicadas (o filtro "publicado" não conta)
    if (!req.user) {
      const filtroSalas = sala ? { _id: sala, publicado: true } : { publicado: true };
      const salasPublicadas = await Sala.find(filtroSalas).distinct("_id");
      filtro.publicado = true;
      filtro.sala = { $in: salasPublicadas };
    }

    const { itens, ...paginas } = await paginar(Ponto, filtro, {
      page,
      limit,
      sort: sort ?? "titulo",
      populate: { path: "sala", select: "nome piso" },
    });
    res.json({ pontos: itens, ...paginas });
  } catch (err) {
    next(err);
  }
}

// GET /api/pontos/:id
export async function obter(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ponto = await encontrarPonto(req, res);
    if (!ponto) return;

    // Rascunho (do ponto ou da sala) é invisível para o visitante: 404
    if (!req.user) {
      const salaPublicada = await Sala.exists({ _id: ponto.sala, publicado: true });
      if (!ponto.publicado || !salaPublicada) {
        res.status(404).json({ erro: "Ponto não encontrado." });
        return;
      }
    }

    // "publicado" da sala: o guia esconde rascunhos também a quem tem sessão (equipa)
    await ponto.populate("sala", "nome piso publicado");
    res.json({ ponto });
  } catch (err) {
    next(err);
  }
}

// POST /api/pontos (Utilizador+). Fica sempre em rascunho.
export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dados = dadosDoPedido(req);

    if (!(await salaExiste(dados.sala, res))) return;

    const ponto = await Ponto.create(dados);
    await ponto.populate("sala", "nome piso"); // igual ao GET: a sala vem com nome e piso
    res.status(201).json({ ponto });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PUT /api/pontos/:id (Utilizador+). Substitui os dados todos.
export async function atualizar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ponto = await encontrarPonto(req, res);
    if (!ponto) return;

    // O Utilizador só mexe em rascunhos
    if (req.user?.perfil === "utilizador" && ponto.publicado) {
      res.status(403).json({ erro: "Só um Gestor pode editar um ponto publicado." });
      return;
    }

    const dados = dadosDoPedido(req);

    if (!(await salaExiste(dados.sala, res))) return;

    ponto.set(dados);
    await ponto.save();
    await ponto.populate("sala", "nome piso");

    res.json({ ponto });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PATCH /api/pontos/:id/publicacao (Gestor+)
export async function mudarPublicacao(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ponto = await encontrarPonto(req, res);
    if (!ponto) return;

    ponto.publicado = req.body.publicado;
    await ponto.save();
    await ponto.populate("sala", "nome piso");

    res.json({ ponto });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/pontos/:id (Gestor+). Não remove se fizer parte de um percurso ou tiver desafios.
export async function remover(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ponto = await encontrarPonto(req, res);
    if (!ponto) return;

    // Um percurso só pode ter pontos que existem
    const emPercurso = await Percurso.exists({ pontos: ponto._id });
    if (emPercurso) {
      res.status(409).json({ erro: "Não é possível remover um ponto que faz parte de um percurso." });
      return;
    }

    // Um desafio tem sempre um ponto: primeiro remove-se (ou muda-se) o desafio
    const temDesafios = await Desafio.exists({ ponto: ponto._id });

    if (temDesafios) {
      res.status(409).json({ erro: "Não é possível remover um ponto que tem desafios. Remove primeiro os desafios." });
      return;
    }

    await ponto.deleteOne();
    // As visitas a este ponto deixam de fazer sentido
    await Visita.deleteMany({ ponto: ponto._id });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

// Endereço da página pública do ponto no guia 
export function urlPublicaPonto(id: string) {
  return new URL(`/guia/pontos/${id}`, config.frontendUrl).href;
}

// GET /api/pontos/:id/qrcode (Utilizador+). Devolve o QR Code em PNG para descarregar.
// Também funciona com rascunhos: o QR pode ser impresso antes de o ponto ser publicado.
export async function gerarQrCode(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ponto = await encontrarPonto(req, res);
    if (!ponto) return;

    const png = await QRCode.toBuffer(urlPublicaPonto(ponto.id), {
      type: "png",
      width: 512, // píxeis, chega para imprimir
      margin: 4, // margem branca à volta (ajuda a câmara a ler)
      errorCorrectionLevel: "M", // ainda lê com ~15% do código estragado
    });

    res.attachment(`qrcode-ponto-${ponto.id}.png`); // faz o browser descarregar o ficheiro
    res.type("png").send(png);
  } catch (err) {
    next(err);
  }
}

// Resposta das rotas do layout: os dois layouts e se há alterações por publicar
function respostaLayout(ponto: HydratedDocument<IPonto>) {
  const { layoutRascunho, layoutPublicado } = ponto.toObject();
  return {
    layoutRascunho,
    layoutPublicado,
    porPublicar: JSON.stringify(layoutRascunho) !== JSON.stringify(layoutPublicado),
  };
}

// GET /api/pontos/:id/layout (Utilizador+). O visitante só vê o layoutPublicado, no GET do ponto.
export async function obterLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ponto = await encontrarPonto(req, res, true);
    if (!ponto) return;

    res.json(respostaLayout(ponto));
  } catch (err) {
    next(err);
  }
}

// PUT /api/pontos/:id/layout (Utilizador+). Só muda o rascunho: o guia não muda até publicar.
export async function guardarLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ponto = await encontrarPonto(req, res, true);
    if (!ponto) return;

    ponto.layoutRascunho = req.body;
    await ponto.save();

    res.json(respostaLayout(ponto));
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// POST /api/pontos/:id/layout/publicar (Gestor+). Copia o rascunho para o layout publicado.
export async function publicarLayout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ponto = await encontrarPonto(req, res, true);
    if (!ponto) return;

    ponto.layoutPublicado = ponto.toObject().layoutRascunho;
    await ponto.save();

    res.json(respostaLayout(ponto));
  } catch (err) {
    next(err);
  }
}