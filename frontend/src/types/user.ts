// Perfis que existem na API (models/User.ts do backend)
export type Perfil = "utilizador" | "gestor" | "admin";

// Conta devolvida pela API em GET /api/me (sem password)
export interface User {
  _id: string;
  nome: string;
  username: string;
  email: string;
  perfil: Perfil;
  estado: "pendente" | "ativa" | "desativada";
}

// Grupos de perfis usados nas rotas e no menu (matriz de permissões do PDF de análise)
export const TODOS_OS_PERFIS: Perfil[] = ["utilizador", "gestor", "admin"];
export const GESTOR_OU_ADMIN: Perfil[] = ["gestor", "admin"];
export const SO_ADMIN: Perfil[] = ["admin"];

// Nome de cada perfil para mostrar no ecrã
export const NOMES_PERFIS: Record<Perfil, string> = {
  utilizador: "Utilizador",
  gestor: "Gestor",
  admin: "Administrador",
};