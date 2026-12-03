import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import Sala from "../models/Sala.js";
import { responderErroMongoose } from "../utils/errosMongoose.js";

// Procura a sala do :id. Se não existir, responde 404 e devolve null.
async function encontrarSala(req: Request, res: Response) {
  const id = req.params.id;
  const sala = mongoose.isValidObjectId(id) ? await Sala.findById(id) : null;
  if (!sala) res.status(404).json({ erro: "Sala não encontrada." });
  return sala;
}

// Visitante (sem sessão) só vê salas publicadas
function filtroVisivel(req: Request) {
  return req.user ? {} : { publicado: true };
}

// GET /api/salas
export async function listar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const salas = await Sala.find(filtroVisivel(req)).sort({ piso: 1, nome: 1 });
    res.json({ salas });
  } catch (err) {
    next(err);
  }
}

// GET /api/salas/:id
export async function obter(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sala = await encontrarSala(req, res);
    if (!sala) return;

    // Rascunho é invisível para o visitante: 404 (não 403, para não dizer que existe)
    if (!req.user && !sala.publicado) {
      res.status(404).json({ erro: "Sala não encontrada." });
      return;
    }
    res.json({ sala });
  } catch (err) {
    next(err);
  }
}

// POST /api/salas (Utilizador+). Fica sempre em rascunho.
export async function criar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { nome, descricao, piso, imagem } = req.body;
    const sala = await Sala.create({ nome, descricao, piso, imagem: imagem ?? {} });
    res.status(201).json({ sala });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PUT /api/salas/:id (Utilizador+). Substitui os dados todos.
export async function atualizar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sala = await encontrarSala(req, res);
    if (!sala) return;

    // O Utilizador só mexe em rascunhos
    if (req.user?.perfil === "utilizador" && sala.publicado) {
      res.status(403).json({ erro: "Só um Gestor pode editar uma sala publicada." });
      return;
    }

    const { nome, descricao, piso, imagem } = req.body;
    sala.set({ nome, descricao, piso, imagem: imagem ?? {} });
    await sala.save();

    res.json({ sala });
  } catch (err) {
    if (!responderErroMongoose(err, res)) next(err);
  }
}

// PATCH /api/salas/:id/publicacao (Gestor+)
export async function mudarPublicacao(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sala = await encontrarSala(req, res);
    if (!sala) return;

    sala.publicado = req.body.publicado;
    await sala.save();

    res.json({ sala });
  } catch (err) {
    next(err);
  }
}

// DELETE /api/salas/:id (Gestor+). Não remove se tiver pontos.
export async function remover(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sala = await encontrarSala(req, res);
    if (!sala) return;

    // O modelo Ponto só chega na T20; até lá conta direto na coleção
    const totalPontos = await mongoose.connection.collection("pontos").countDocuments({ sala: sala._id });
    if (totalPontos > 0) {
      res.status(409).json({ erro: "Não é possível remover uma sala com pontos associados." });
      return;
    }

    await sala.deleteOne();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}