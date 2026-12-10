import type { Request, Response, NextFunction } from "express";
import type { ZodType } from "zod";

// Valida o body (por defeito) ou a query (?page=1&q=...)
export function validate(esquema: ZodType, origem: "body" | "query" = "body") {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = esquema.safeParse(req[origem]);
    if (!result.success) {
      const erros = result.error.issues.map((i) => ({
        campo: i.path.join("."),
        mensagem: i.message,
      }));
      res.status(400).json({ erro: "Dados inválidos.", erros });
      return;
    }

    // No Express 5 o req.query não pode ser substituído: a query validada fica em res.locals.query
    if (origem === "query") res.locals.query = result.data;
    else req.body = result.data;

    next();
  };
}