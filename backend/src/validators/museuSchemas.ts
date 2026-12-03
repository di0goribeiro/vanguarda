import { z } from "zod";

// Texto opcional: aceita vazio ("") para limpar o campo
const textoOpcional = (max: number) =>
  z.string().trim().max(max, `Pode ter no máximo ${max} caracteres.`).optional();

export const museuSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "O nome tem de ter pelo menos 2 letras.")
    .max(100, "O nome pode ter no máximo 100 caracteres."),
  descricao: z
    .string()
    .trim()
    .min(10, "A descrição tem de ter pelo menos 10 caracteres.")
    .max(2000, "A descrição pode ter no máximo 2000 caracteres."),
  contactos: z
    .object({
      email: z.union([z.literal(""), z.email("Email inválido.")]).optional(),
      telefone: z
        .string()
        .trim()
        .regex(/^[0-9+ ]{0,20}$/, "Telefone inválido (só números, espaços e +).")
        .optional(),
      morada: textoOpcional(200),
    })
    .optional(),
  horario: textoOpcional(300),
  imagem: z
    .object({
      // Só links http(s) ou ficheiros nossos em /uploads/
      url: z
        .string()
        .trim()
        .max(500, "O link pode ter no máximo 500 caracteres.")
        .regex(/^(https?:\/\/|\/uploads\/|$)/, "O link da imagem tem de começar por http(s):// ou /uploads/.")
        .optional(),
      creditos: textoOpcional(200),
    })
    .optional(),
});