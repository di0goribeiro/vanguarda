// Cliente da API: todos os pedidos da app passam por aqui.
// Trata o cookie da sessão, o JSON, os erros e a sessão expirada num só sítio.

// Erro de um campo, como a API o devolve: { campo: "email", mensagem: "Email inválido." }
export interface ErroCampo {
  campo: string;
  mensagem: string;
}

// Erro de um pedido. status 0 = sem ligação ao servidor.
export class ErroApi extends Error {
  status: number;
  erros: ErroCampo[];

  constructor(mensagem: string, status: number, erros: ErroCampo[] = []) {
    super(mensagem);
    this.status = status;
    this.erros = erros;
  }
}

export const MENSAGEM_SEM_LIGACAO = "Não foi possível ligar ao servidor. Tenta outra vez.";
export const MENSAGEM_SESSAO_EXPIRADA = "A sessão expirou. Inicia sessão outra vez.";
const MENSAGEM_GERAL = "Ocorreu um erro. Tenta outra vez.";

// Mensagens usadas quando a API não manda a sua (ex.: proxy sem backend, resposta sem JSON)
const MENSAGENS_POR_ESTADO: Record<number, string> = {
  400: "Os dados enviados não são válidos.",
  401: MENSAGEM_SESSAO_EXPIRADA,
  403: "Não tens permissão para esta operação.",
  404: "Não encontrado.",
  409: "Já existe um registo com estes dados.",
  413: "O ficheiro é demasiado grande.",
  429: "Demasiados pedidos. Espera um pouco e tenta outra vez.",
};

function mensagemPorEstado(status: number): string {
  if (MENSAGENS_POR_ESTADO[status]) return MENSAGENS_POR_ESTADO[status];
  if (status >= 500) return "O servidor teve um problema. Tenta daqui a pouco.";
  return MENSAGEM_GERAL;
}

// O AuthProvider regista aqui o que fazer quando a sessão expira (401)
let aoExpirarSessao: (() => void) | null = null;

export function quandoSessaoExpirar(funcao: (() => void) | null) {
  aoExpirarSessao = funcao;
}

export interface OpcoesPedido {
  corpo?: object | FormData; 
  signal?: AbortSignal; 
  avisarSessao?: boolean; 
}

// Faz um pedido à API e devolve o JSON da resposta. Se falhar, lança um ErroApi.
export async function pedido<T>(metodo: string, url: string, opcoes: OpcoesPedido = {}): Promise<T> {
  const { corpo, signal, avisarSessao = true } = opcoes;
  const ehFicheiro = corpo instanceof FormData;

  let resposta: Response;
  try {
    resposta = await fetch(url, {
      method: metodo,
      headers: corpo && !ehFicheiro ? { "Content-Type": "application/json" } : undefined,
      body: corpo ? (ehFicheiro ? corpo : JSON.stringify(corpo)) : undefined,
      credentials: "same-origin",
      signal,
    });
  } catch (err) {
    if (signal?.aborted) throw err; // cancelado de propósito: não é um erro para mostrar
    throw new ErroApi(MENSAGEM_SEM_LIGACAO, 0);
  }

  // Algumas respostas não trazem JSON (ex.: 204, ou erro do proxy)
  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    if (resposta.status === 401 && avisarSessao && aoExpirarSessao) {
      aoExpirarSessao();
    }
    const mensagem = typeof dados?.erro === "string" ? dados.erro : mensagemPorEstado(resposta.status);
    const erros = Array.isArray(dados?.erros) ? dados.erros : [];
    throw new ErroApi(mensagem, resposta.status, erros);
  }
  return dados as T;
}

// Atalhos para cada método HTTP
export const api = {
  get: <T>(url: string, opcoes?: OpcoesPedido) => pedido<T>("GET", url, opcoes),
  post: <T>(url: string, corpo?: object, opcoes?: OpcoesPedido) => pedido<T>("POST", url, { ...opcoes, corpo }),
  put: <T>(url: string, corpo?: object, opcoes?: OpcoesPedido) => pedido<T>("PUT", url, { ...opcoes, corpo }),
  patch: <T>(url: string, corpo?: object, opcoes?: OpcoesPedido) => pedido<T>("PATCH", url, { ...opcoes, corpo }),
  delete: <T>(url: string, opcoes?: OpcoesPedido) => pedido<T>("DELETE", url, opcoes),
};

// Envia um ficheiro no campo "ficheiro" (é o nome que a API de uploads espera, T22)
export function enviarFicheiro<T>(url: string, ficheiro: File) {
  const formulario = new FormData();
  formulario.append("ficheiro", ficheiro);
  return pedido<T>("POST", url, { corpo: formulario });
}

// Mensagem para mostrar ao utilizador, seja qual for o erro
export function mensagemDeErro(erro: unknown): string {
  return erro instanceof ErroApi ? erro.message : MENSAGEM_GERAL;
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