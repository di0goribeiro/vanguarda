import type { User } from "../types/user";

// Erro de um campo, como a API o devolve: { campo: "email", mensagem: "Email inválido." }
export interface ErroCampo {
  campo: string;
  mensagem: string;
}

// Erro devolvido pela API (ou falta de ligação, com status 0)
export class ErroApi extends Error {
  status: number;
  erros: ErroCampo[];

  constructor(mensagem: string, status: number, erros: ErroCampo[] = []) {
    super(mensagem);
    this.status = status;
    this.erros = erros;
  }
}

// Faz um pedido JSON à API. O cookie da sessão (httpOnly) vai sozinho no pedido.
// O cliente completo da API (loading, mensagens, etc.) fica para a T28.
async function pedido<T>(metodo: string, url: string, corpo?: object): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(url, {
      method: metodo,
      headers: corpo ? { "Content-Type": "application/json" } : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined,
      credentials: "same-origin",
    });
  } catch {
    throw new ErroApi("Não foi possível ligar ao servidor. Tenta outra vez.", 0);
  }

  // Algumas respostas podem não trazer JSON
  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    throw new ErroApi(dados.erro ?? "Ocorreu um erro. Tenta outra vez.", resposta.status, dados.erros ?? []);
  }
  return dados as T;
}

// Mensagem para mostrar ao utilizador, seja qual for o erro
export function mensagemDeErro(erro: unknown): string {
  return erro instanceof ErroApi ? erro.message : "Ocorreu um erro. Tenta outra vez.";
}

// Erros por campo, ex.: { email: "Email inválido." }
export function errosPorCampo(erro: unknown): Record<string, string> {
  const resultado: Record<string, string> = {};
  if (erro instanceof ErroApi) {
    for (const e of erro.erros) {
      // Fica só o primeiro erro de cada campo
      if (!resultado[e.campo]) resultado[e.campo] = e.mensagem;
    }
  }
  return resultado;
}

// Pedidos da autenticação e do perfil 

export function verSessao() {
  return pedido<{ user: User }>("GET", "/api/me");
}

export function pedirLogin(username: string, password: string) {
  return pedido<{ user: User }>("POST", "/api/auth/login", { username, password });
}

export function pedirLogout() {
  return pedido<{ mensagem: string }>("POST", "/api/auth/logout");
}

export interface DadosRegisto {
  nome: string;
  email: string;
  username: string;
  password: string;
}

export function pedirRegisto(dados: DadosRegisto) {
  return pedido<{ mensagem: string }>("POST", "/api/auth/register", dados);
}

export function guardarPerfil(nome: string, email: string) {
  return pedido<{ mensagem: string; user: User }>("PUT", "/api/me", { nome, email });
}

export function alterarPassword(passwordAtual: string, passwordNova: string) {
  return pedido<{ mensagem: string }>("PUT", "/api/me/password", { passwordAtual, passwordNova });
}