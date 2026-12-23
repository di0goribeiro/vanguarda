import { z } from "zod";
import { METODOS_PAGAMENTO } from "../models/Encomenda.js";
import { idMongo, ordenacao, paginacao } from "../utils/listagem.js";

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

// Telemóvel português: 9 algarismos, começado por 91, 92, 93 ou 96. O +351 é opcional.
const TELEMOVEL_PT = /^(\+351)?9[1236]\d{7}$/;

// POST /api/encomendas/:id/pagamento. O telemóvel só é obrigatório no MB Way.
export const pagamentoSchema = z
  .object({
    metodo: z.enum(METODOS_PAGAMENTO, "Escolhe cartão ou MB Way."),
    telemovel: z
      .string("O telemóvel é inválido.")
      .transform((texto) => texto.replaceAll(" ", "")) // aceita "912 345 678"
      .optional(),
  })
  .refine((dados) => dados.metodo !== "mbway" || TELEMOVEL_PT.test(dados.telemovel ?? ""), {
    path: ["telemovel"], // o erro aparece neste campo
    message: "Indica um telemóvel português: 9 algarismos, começado por 91, 92, 93 ou 96.",
  });
  
export type DadosPagamento = z.infer<typeof pagamentoSchema>;

// GET /api/encomendas?page=1&limit=10&q=ana&sort=-criadaEm&de=2026-12-01&ate=2026-12-31&estado=confirmada
export const listarEncomendasSchema = z
  .object({
    ...paginacao,
    sort: ordenacao(["criadaEm", "total"]),
    de: z.iso.date("A data tem de ser válida (AAAA-MM-DD).").optional(),
    ate: z.iso.date("A data tem de ser válida (AAAA-MM-DD).").optional(),
    estado: z.enum(["confirmada", "pronta", "entregue"], "O estado tem de ser confirmada, pronta ou entregue.").optional(),
  })
  // As datas AAAA-MM-DD podem ser comparadas como texto
  .refine((query) => !query.de || !query.ate || query.de <= query.ate, {
    message: "A data final não pode ser antes da inicial.",
    path: ["ate"],
  });

export type ListarEncomendasQuery = z.infer<typeof listarEncomendasSchema>;

// PATCH /api/encomendas/:id/estado. A "confirmada" só se chega pelo pagamento.
export const estadoEncomendaSchema = z.object({
  estado: z.enum(["pronta", "entregue"], "O novo estado tem de ser pronta ou entregue."),
});

export type DadosEstado = z.infer<typeof estadoEncomendaSchema>;