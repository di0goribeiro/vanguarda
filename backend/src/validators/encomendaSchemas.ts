import { z } from "zod";
import { METODOS_PAGAMENTO } from "../models/Encomenda.js";
import { idMongo } from "../utils/listagem.js";

// Um produto do carrinho. Só o id e a quantidade: o Zod deita fora o resto (ex.: um preço enviado pelo cliente).
const item = z.object({
  produto: idMongo("O produto é inválido."),
  qtd: z
    .number("A quantidade tem de ser um número.")
    .int("A quantidade tem de ser um número inteiro.")
    .min(1, "A quantidade mínima é 1."),
});

// POST /api/encomendas
export const encomendaSchema = z.object({
  nome: z
    .string("O nome é obrigatório.")
    .trim()
    .min(2, "O nome tem de ter pelo menos 2 letras.")
    .max(100, "O nome pode ter no máximo 100 caracteres."),
  email: z
    .string("O email é obrigatório.")
    .trim()
    .max(254, "O email é demasiado longo.")
    .pipe(z.email("Email inválido.")),
  itens: z
    .array(item, "O carrinho é inválido.")
    .min(1, "O carrinho está vazio.")
    .max(50, "O carrinho pode ter no máximo 50 produtos diferentes.")
    // Repetido em duas linhas, o produto podia passar do stock sem a API dar por isso
    .refine((itens) => new Set(itens.map((i) => i.produto.toLowerCase())).size === itens.length, {
      message: "O mesmo produto não pode aparecer duas vezes.",
    }),
});

export type DadosEncomenda = z.infer<typeof encomendaSchema>;

// POST /api/encomendas/:id/pagamento. Só o método: não se pedem dados de cartão nem telemóvel.
export const pagamentoSchema = z.object({
  metodo: z.enum(METODOS_PAGAMENTO, "Escolhe cartão ou MB Way."),
});

export type DadosPagamento = z.infer<typeof pagamentoSchema>;