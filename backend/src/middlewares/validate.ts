import type { Request, Response, NextFunction } from "express";
import type { ZodType } from "zod";

export function validate(esquema: ZodType) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = esquema.safeParse(req.body);
    if (!result.success) {
      const erros = result.error.issues.map((i) => ({
        campo: i.path.join("."),
        mensagem: i.message,
      }));
      res.status(400).json({ erro: "Dados inválidos.", erros });
      return;
    }
    req.body = result.data;
    next();
  };
}