import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import type { QueryFilter } from "mongoose";
import Produto from "../models/Produto.js";
import type { IProduto } from "../models/Produto.js";
import { responderErroMongoose } from "../utils/errosMongoose.js";
import { paginar } from "../utils/listagem.js";
import type { ListarProdutosQuery } from "../validators/produtoSchemas.js";

// Só o Gestor e o Administrador gerem produtos.
// O Utilizador vê o mesmo que o visitante: só os publicados.
const gereProdutos = (req: Request) => req.user?.perfil === "gestor" || req.user?.perfil === "admin";

// Procura o produto do :id. Se não existir, responde 404 e devolve null.
async function encontrarProduto(req: Request, res: Response) {
  const id = req.params.id;
  const produto = mongoose.isValidObjectId(id) ? await Produto.findById(id) : null;
  if (!produto) res.status(404).json({ erro: "Produto não encontrado." });
  return produto;
}

// Dados que o pedido pode mudar (o "publicado" fica de fora)
function dadosDoPedido(req: Request) {
  const { nome, descricao, categoria, imagem, preco, stock } = req.body;
  return { nome, descricao, categoria, imagem: imagem ?? {}, preco, stock };
}

// GET /api/produtos (com paginação, pesquisa, filtros e ordenação)
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, q, sort, categoria, publicado } = res.locals.query as ListarProdutosQuery;

    const filtro: QueryFilter<IProduto> = {};
    if (q) filtro.$text = { $search: q }; // usa o índice de texto (nome e descrição)
    if (categoria) filtro.categoria = categoria;
    if (publicado !== undefined) filtro.publicado = publicado;

    // Quem não gere produtos só vê os publicados (o filtro "publicado" não conta)
    if (!gereProdutos(req)) filtro.publicado = true;

    const { itens, ...paginas } = await paginar(Produto, filtro, { page, limit, sort: sort ?? "nome" });
    res.json({ produtos: itens, ...paginas });
  } catch (err) {
    next(err);
  }
}

// GET /api/produtos/:id
export async function obter(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const produto = await encontrarProduto(req, res);
    if (!produto) return;

    // Rascunho é invisível para o visitante: 404 (não 403, para não dizer que existe)
    if (!produto.publicado && !gereProdutos(req)) {
      res.status(404).json({ erro: "Produto não encontrado." });
      return;
    }
    res.json({ produto });
  } catch (err) {
    next(err);
  }
}

// POST /api/produtos (Gestor+). Fica sempre em rascunho.
export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const produto = await Produto.create(dadosDoPedido(req));
    res.status(201).json({ produto });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PUT /api/produtos/:id (Gestor+). Substitui os dados todos.
export async function atualizar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const produto = await encontrarProduto(req, res);
    if (!produto) return;

    produto.set(dadosDoPedido(req));
    await produto.save();

    res.json({ produto });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PATCH /api/produtos/:id/publicacao (Gestor+)
export async function mudarPublicacao(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const produto = await encontrarProduto(req, res);
    if (!produto) return;

    produto.publicado = req.body.publicado;
    await produto.save();

    res.json({ produto });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/produtos/:id (Gestor+)
export async function remover(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const produto = await encontrarProduto(req, res);
    if (!produto) return;

    await produto.deleteOne();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}