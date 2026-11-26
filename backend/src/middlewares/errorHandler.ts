import type { Request, Response, NextFunction } from "express";

// Erro com código HTTP opcional (ex.: 400, 404)
interface ErroHttp extends Error {
  status?: number;
}

// 404: nenhuma rota respondeu
export const notFound = (req: Request, res: Response): void => {
  res.status(404).json({ erro: "Rota não encontrada" });
};

// Erros: tem de ter 4 parâmetros
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler = (err: ErroHttp, req: Request, res: Response, next: NextFunction): void => {
  const status = err.status || 500;

  if (status === 500) {
    console.error(err);
  }

  res.status(status).json({
    erro: status === 500 ? "Erro interno do servidor" : err.message,
  });
};