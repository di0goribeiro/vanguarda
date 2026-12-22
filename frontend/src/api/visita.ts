import type { DadosVisita, Distincao, Progresso, Resposta, Visita } from "../types/visita";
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

// Lê tudo da visita. Devolve null se ainda não foi iniciada ou se expirou (401).
export async function verVisita(): Promise<DadosVisita | null> {
  try {
    await api.get<unknown>("/api/sessoes/atual", VISITANTE);
  } catch (err) {
    if (err instanceof ErroApi && err.status === 401) return null;
    throw err;
  }

  // Os quatro pedidos ao mesmo tempo
  const [visitas, respostas, progresso, distincoes] = await Promise.all([
    api.get<{ visitas: Visita[] }>("/api/visitas", VISITANTE),
    api.get<{ respostas: Resposta[]; pontuacao: number }>("/api/respostas", VISITANTE),
    api.get<{ progresso: Progresso[] }>("/api/visitas/progresso", VISITANTE),
    api.get<{ distincoes: Distincao[] }>("/api/distincoes", VISITANTE),
  ]);

  return {
    visitas: visitas.visitas,
    respostas: respostas.respostas,
    pontuacao: respostas.pontuacao,
    progresso: progresso.progresso,
    distincoes: distincoes.distincoes,
  };
}