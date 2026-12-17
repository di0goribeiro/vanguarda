import { z } from "zod";
import { linkImagemOpcional } from "./links.js";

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
      // Link http(s) ou imagem nossa de /uploads/ ("" tira a imagem)
      url: linkImagemOpcional,
      creditos: textoOpcional(200),
    })
    // Com imagem, a fonte e a licença são obrigatórias (RNF14)
    .refine((imagem) => !imagem.url || !!imagem.creditos, {
      message: "Indica a fonte e a licença da imagem.",
      path: ["creditos"],
    })
    .optional(),
});
