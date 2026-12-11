import type { User } from "../types/user";
import { api } from "./cliente";

// Pedidos da autenticação e do perfil.
// Os 3 primeiros não avisam de "sessão expirada": um 401 aqui é normal
// (sem sessão ao abrir a app, password errada no login, sessão já terminada no logout).

export function verSessao() {
  return api.get<{ user: User }>("/api/me", { avisarSessao: false });
}

export function pedirLogin(username: string, password: string) {
  return api.post<{ user: User }>("/api/auth/login", { username, password }, { avisarSessao: false });
}

export function pedirLogout() {
  return api.post<{ mensagem: string }>("/api/auth/logout", undefined, { avisarSessao: false });
}

export interface DadosRegisto {
  nome: string;
  email: string;
  username: string;
  password: string;
}

export function pedirRegisto(dados: DadosRegisto) {
  return api.post<{ mensagem: string }>("/api/auth/register", dados);
}

export function guardarPerfil(nome: string, email: string) {
  return api.put<{ mensagem: string; user: User }>("/api/me", { nome, email });
}

export function alterarPassword(passwordAtual: string, passwordNova: string) {
  return api.put<{ mensagem: string }>("/api/me/password", { passwordAtual, passwordNova });
}