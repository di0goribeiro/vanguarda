import { z } from "zod";
import type { Model, PopulateOptions, QueryFilter } from "mongoose";

// page, limit e q: iguais em todas as listagens
export const paginacao = {
  page: z.coerce
    .number("A página tem de ser um número.")
    .int("A página tem de ser um número inteiro.")
    .min(1, "A página mínima é 1.")
    .default(1),
  limit: z.coerce
    .number("O limite tem de ser um número.")
    .int("O limite tem de ser um número inteiro.")
    .min(1, "O limite mínimo é 1.")
    .max(50, "O limite máximo é 50.")
    .default(10),
  q: z.string("A pesquisa tem de ser texto.").trim().max(100, "A pesquisa pode ter no máximo 100 caracteres.").optional(),
};

// sort: "campo" (crescente) ou "-campo" (decrescente). Só aceita os campos da lista.
export function ordenacao(campos: string[]) {
  const permitidos = campos.flatMap((campo) => [campo, `-${campo}`]);
  return z.enum(permitidos, `A ordenação tem de ser: ${permitidos.join(", ")}.`).optional();
}

// Na query tudo chega como texto: "true" ou "false" passa a boolean
export const simNao = z.enum(["true", "false"], "Tem de ser true ou false.").transform((v) => v === "true");

// Id do MongoDB (24 caracteres hexadecimais)
export const idMongo = (mensagem: string) => z.string().regex(/^[a-f\d]{24}$/i, mensagem);

// Tira o significado especial a . * + ? etc., para a pesquisa ser só texto
export function escaparRegex(texto: string) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface OpcoesPaginar {
  page: number;
  limit: number;
  sort: string;
  populate?: PopulateOptions;
  select?: string; // ex.: "+indiceCorreto" (traz um campo que por defeito não vem)
}

// Faz a consulta de uma página e conta o total de resultados
export async function paginar<T>(modelo: Model<T>, filtro: QueryFilter<T>, opcoes: OpcoesPaginar) {
  const { page, limit, sort, populate, select } = opcoes;

  // O _id no fim desempata, para a mesma ordem em todas as páginas
  const consulta = modelo
    .find(filtro)
    .sort(`${sort} _id`)
    .skip((page - 1) * limit)
    .limit(limit);
  if (populate) consulta.populate(populate);
  if (select) consulta.select(select);

  const [itens, total] = await Promise.all([consulta, modelo.countDocuments(filtro)]);

  return {
    itens,
    total,
    pagina: page,
    limite: limit,
    totalPaginas: Math.ceil(total / limit),
  };
}