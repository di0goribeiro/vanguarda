import { z } from "zod";
import { TAMANHO_MAX_MENSAGEM } from "../models/Mensagem.js";
import { paginacao } from "../utils/listagem.js";

// POST /api/mensagens e POST /api/mensagens/conversas/:id
// Só o texto: o autor e a conversa são sempre definidos pelo servidor.
export const mensagemSchema = z.object({
  texto: z
    .string("Escreve uma mensagem.")
    .trim()
    .min(1, "Escreve uma mensagem.")
    .max(TAMANHO_MAX_MENSAGEM, `A mensagem pode ter no máximo ${TAMANHO_MAX_MENSAGEM} caracteres.`),
});

export type DadosMensagem = z.infer<typeof mensagemSchema>;

// GET /api/mensagens/conversas?page=1&limit=10
export const listarConversasSchema = z.object({
  page: paginacao.page,
  limit: paginacao.limit,
});

export type ListarConversasQuery = z.infer<typeof listarConversasSchema>;