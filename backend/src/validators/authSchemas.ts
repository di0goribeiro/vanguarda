import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "O username é obrigatório."),
  password: z.string().min(1, "A password é obrigatória."),
});

export const registerSchema = z.object({
  nome: z.string().trim().min(2, "O nome tem de ter pelo menos 2 letras.").max(50, "O nome é demasiado longo."),
  username: z.string().trim().min(3, "O username tem de ter pelo menos 3 caracteres.").max(30, "O username é demasiado longo."),
  email: z.string().trim().pipe(z.email("Email inválido.")),
  password: z.string().min(8, "A password tem de ter pelo menos 8 caracteres.").max(72, "A password é demasiado longa."),
});