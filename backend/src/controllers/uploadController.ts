import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "node:crypto";
import Ficheiro from "../models/Ficheiro.ts";
import { EXTENSOES } from "../middlewares/upload.ts";

// POST /api/uploads/imagens e /api/uploads/documentos (o ficheiro já foi validado no middleware)
export async function guardar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ficheiro = req.file as Express.Multer.File;

    // Nome aleatório: nunca usamos o nome enviado pelo utilizador
    const nome = randomUUID() + EXTENSOES[ficheiro.mimetype];
    await Ficheiro.create({
      nome,
      tipo: ficheiro.mimetype,
      tamanho: ficheiro.size,
      dados: ficheiro.buffer,
    });

    res.status(201).json({
      url: `/uploads/${nome}`,
      tipo: ficheiro.mimetype,
      tamanho: ficheiro.size,
    });
  } catch (err) {
    next(err);
  }
}

// GET /uploads/:nome (ex.: /uploads/abc.jpg)
export async function obter(req: Request<{ nome: string }>, res: Response, next: NextFunction): Promise<void> {
  try {
    const ficheiro = await Ficheiro.findOne({ nome: req.params.nome });
    if (!ficheiro) {
      res.status(404).json({ erro: "Ficheiro não encontrado." });
      return;
    }

    // Deixa o frontend (outro endereço) mostrar as imagens
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
    // O ficheiro nunca muda (nome aleatório), por isso o browser pode guardá-lo 1 ano
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    // PDFs são descarregados, não abertos dentro do nosso site
    if (ficheiro.tipo === "application/pdf") res.attachment();

    res.type(ficheiro.tipo).send(ficheiro.dados);
  } catch (err) {
    next(err);
  }
}