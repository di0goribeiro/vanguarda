import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import config from "../config/config.ts";
import { EXTENSOES } from "../middlewares/upload.ts";

// Cria a pasta uploads/ se ainda não existir
mkdirSync(config.pastaUploads, { recursive: true });

// POST /api/uploads/imagens e /api/uploads/documentos (o ficheiro já foi validado no middleware)
export async function guardar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ficheiro = req.file as Express.Multer.File;

    // Nome aleatório: nunca usamos o nome enviado pelo utilizador
    const nome = randomUUID() + EXTENSOES[ficheiro.mimetype];
    await writeFile(path.join(config.pastaUploads, nome), ficheiro.buffer);

    res.status(201).json({
      url: `/uploads/${nome}`,
      tipo: ficheiro.mimetype,
      tamanho: ficheiro.size,
    });
  } catch (err) {
    next(err);
  }
}