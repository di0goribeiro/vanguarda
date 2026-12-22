import { z } from "zod";
import { CATEGORIAS_PRODUTO } from "../models/Produto.js";
import { paginacao, ordenacao, simNao } from "../utils/listagem.js";
import { linkImagemOpcional } from "./links.js";

const categoria = z.enum(CATEGORIAS_PRODUTO, `A categoria tem de ser: ${CATEGORIAS_PRODUTO.join(", ")}.`);

// Criar e editar (o "publicado" não entra aqui: tem rota própria)
export const produtoSchema = z.object({
  nome: z
    .string("O nome é obrigatório.")
    .trim()
    .min(2, "O nome tem de ter pelo menos 2 letras.")
    .max(100, "O nome pode ter no máximo 100 caracteres."),
  descricao: z
    .string("A descrição é obrigatória.")
    .trim()
    .min(10, "A descrição tem de ter pelo menos 10 caracteres.")
    .max(2000, "A descrição pode ter no máximo 2000 caracteres."),
  categoria,
  imagem: z
    .object({
      url: linkImagemOpcional,
      creditos: z.string().trim().max(200, "Os créditos podem ter no máximo 200 caracteres.").optional(),
    })
    // Com imagem, a fonte e a licença são obrigatórias (RNF14)
    .refine((imagem) => !imagem.url || !!imagem.creditos, {
      message: "Indica a fonte e a licença da imagem.",
      path: ["creditos"],
    })
    .optional(),
  preco: z
    .number("O preço tem de ser um número.")
    .min(0, "O preço não pode ser negativo.")
    .max(10000, "O preço máximo é 10000 €.")
    // 24.9 e 24.95 passam, 24.955 não (cêntimos)
    .refine((preco) => Number(preco.toFixed(2)) === preco, "O preço pode ter no máximo 2 casas decimais."),
  stock: z
    .number("O stock tem de ser um número.")
    .int("O stock tem de ser um número inteiro.")
    .min(0, "O stock não pode ser negativo.")
    .max(10000, "O stock máximo é 10000."),
});

// Publicar ou despublicar
export const publicacaoSchema = z.object({
  publicado: z.boolean("O campo publicado tem de ser true ou false."),
});

// GET /api/produtos?page=1&limit=10&q=espada&sort=preco&categoria=replicas&publicado=true
export const listarProdutosSchema = z.object({
  ...paginacao,
  sort: ordenacao(["nome", "preco", "stock", "createdAt", "updatedAt"]),
  categoria: categoria.optional(),
  publicado: simNao.optional(),
});

export type ListarProdutosQuery = z.infer<typeof listarProdutosSchema>;