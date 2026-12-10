import type { Request, Response, NextFunction } from "express";
import multer from "multer";
import config from "../config/config.js";

// Tipos aceites e a extensão com que o ficheiro é guardado
export const EXTENSOES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

const PERMITIDOS = {
  imagem: { tipos: ["image/jpeg", "image/png", "image/webp"], mensagem: "Só são aceites imagens JPG, PNG ou WebP." },
  documento: { tipos: ["application/pdf"], mensagem: "Só são aceites documentos PDF." },
};

// O tipo enviado pelo browser pode ser falso: confirma pelos primeiros bytes do ficheiro
function conteudoCerto(dados: Buffer, tipo: string): boolean {
  switch (tipo) {
    case "image/jpeg":
      return dados.subarray(0, 3).toString("hex") === "ffd8ff";
    case "image/png":
      return dados.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
    case "image/webp":
      return dados.toString("latin1", 0, 4) === "RIFF" && dados.toString("latin1", 8, 12) === "WEBP";
    case "application/pdf":
      return dados.toString("latin1", 0, 5) === "%PDF-";
    default:
      return false;
  }
}

// Fica em memória (no máximo 5 MB, 1 ficheiro); só é gravado no disco depois de verificado
const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMB * 1024 * 1024, files: 1 },
}).single("ficheiro");

function recusar(res: Response, mensagem: string): void {
  res.status(400).json({ erro: "Ficheiro inválido.", erros: [{ campo: "ficheiro", mensagem }] });
}

// Recebe o ficheiro do campo "ficheiro" (multipart/form-data) e valida tamanho e tipo
export function receberFicheiro(categoria: keyof typeof PERMITIDOS) {
  return (req: Request, res: Response, next: NextFunction): void => {
    multerUpload(req, res, (erro: unknown) => {
      if (erro instanceof multer.MulterError) {
        if (erro.code === "LIMIT_FILE_SIZE") recusar(res, `O ficheiro pode ter no máximo ${config.maxUploadMB} MB.`);
        else recusar(res, 'Envia um só ficheiro, no campo "ficheiro".');
        return;
      }
      if (erro) {
        next(erro);
        return;
      }
      if (!req.file) {
        recusar(res, "Escolhe um ficheiro.");
        return;
      }

      const { tipos, mensagem } = PERMITIDOS[categoria];
      if (!tipos.includes(req.file.mimetype) || !conteudoCerto(req.file.buffer, req.file.mimetype)) {
        recusar(res, mensagem);
        return;
      }
      next();
    });
  };
}