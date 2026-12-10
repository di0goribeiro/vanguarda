import { z } from "zod";
import { paginacao, ordenacao } from "../utils/listagem.js";

const perfil = z.enum(["utilizador", "gestor", "admin"], "Perfil inválido.");
const nome = z.string().trim().min(2, "O nome tem de ter pelo menos 2 letras.").max(50, "O nome é demasiado longo.");
const email = z.string().trim().pipe(z.email("Email inválido."));

// Regras da password (registo, contas criadas pelo Administrador e alterar password)
export const password = z
  .string()
  .min(8, "A password tem de ter pelo menos 8 caracteres.")
  .max(72, "A password é demasiado longa.")
  .regex(/[A-Za-z]/, "A password tem de ter pelo menos uma letra.")
  .regex(/[0-9]/, "A password tem de ter pelo menos um número.");

// POST /api/users
export const createUserSchema = z.object({
  nome,
  username: z.string().trim().min(3, "O username tem de ter pelo menos 3 caracteres.").max(30, "O username é demasiado longo."),
  email,
  password,
  perfil,
});

// PATCH /api/users/:id/perfil
export const changeRoleSchema = z.object({ perfil });

// PUT /api/me
export const updateProfileSchema = z
  .object({ nome: nome.optional(), email: email.optional() })
  .refine((d) => d.nome !== undefined || d.email !== undefined, { error: "Indica o nome ou o email." });

// PUT /api/me/password
export const changePasswordSchema = z
  .object({
    passwordAtual: z.string().min(1, "A password atual é obrigatória."),
    passwordNova: password,
  })
  .refine((d) => d.passwordNova !== d.passwordAtual, {
    error: "A password nova tem de ser diferente da atual.",
    path: ["passwordNova"],
  });

// GET /api/users?page=1&limit=10&q=ana&sort=-createdAt&perfil=gestor&estado=pendente
export const listarUsersSchema = z.object({
  ...paginacao,
  sort: ordenacao(["nome", "username", "createdAt"]),
  perfil: perfil.optional(),
  estado: z.enum(["pendente", "ativa", "desativada"], "Estado inválido.").optional(),
});

export type ListarUsersQuery = z.infer<typeof listarUsersSchema>;