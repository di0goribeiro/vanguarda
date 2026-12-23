import type { DadosSatisfacao, DadosVisita, Distincao, Progresso, Resposta, Satisfacao, Visita } from "../types/visita";
import { api, ErroApi } from "./cliente";

// Pedidos da visita (cookie "visita", sem conta).
// avisarSessao: false → um 401 aqui é a visita que acabou, não a sessão do backoffice.
const VISITANTE = { avisarSessao: false };

// Resposta de marcar um ponto ou responder a um desafio: traz as distinções acabadas de ganhar
interface ComDistincoes {
  distincoes: Distincao[];
}

// Se já houver visita iniciada, a API devolve a mesma
export function iniciarVisita() {
  return api.post<unknown>("/api/sessoes", undefined, VISITANTE);
}

export function marcarPonto(ponto: string) {
  return api.post<ComDistincoes>("/api/visitas", { ponto }, VISITANTE);
}

export function enviarResposta(desafio: string, opcao: number) {
  return api.post<ComDistincoes>("/api/respostas", { desafio, opcao }, VISITANTE);
}

// Só uma avaliação por visita: a segunda dá 409
export function enviarAvaliacao(avaliacao: DadosSatisfacao) {
  return api.post<unknown>("/api/satisfacao", avaliacao, VISITANTE);
}

// Lê tudo da visita. Devolve null se ainda não foi iniciada ou se expirou (401).
export async function verVisita(): Promise<DadosVisita | null> {
  let sessao: string;

  try {
    const atual= await api.get<{ sessao: { _id: string } }>("/api/sessoes/atual", VISITANTE);
    sessao = atual.sessao._id;
  } catch (err) {
    if (err instanceof ErroApi && err.status === 401) return null;
    throw err;
  }

  // Os cinco pedidos ao mesmo tempo
  const [visitas, respostas, progresso, distincoes, satisfacao] = await Promise.all([
    api.get<{ visitas: Visita[] }>("/api/visitas", VISITANTE),
    api.get<{ respostas: Resposta[]; pontuacao: number }>("/api/respostas", VISITANTE),
    api.get<{ progresso: Progresso[] }>("/api/visitas/progresso", VISITANTE),
    api.get<{ distincoes: Distincao[] }>("/api/distincoes", VISITANTE),
    api.get<{ satisfacao: Satisfacao | null }>("/api/satisfacao/minha", VISITANTE),
  ]);

  return {
    sessao,
    visitas: visitas.visitas,
    respostas: respostas.respostas,
    pontuacao: respostas.pontuacao,
    progresso: progresso.progresso,
    distincoes: distincoes.distincoes,
    satisfacao: satisfacao.satisfacao,
  };
}