import type { DadosEncomenda, Encomenda, MetodoPagamento } from "../types/encomenda";
import { api } from "./cliente";

// Pedidos das encomendas.

const URL_ENCOMENDAS = "/api/encomendas";

// As encomendas da visita atual (guia)
export const URL_MINHAS_ENCOMENDAS = `${URL_ENCOMENDAS}/minhas`;

// Cria a encomenda (fica pendente até ao pagamento).
// avisarSessao: false → um 401 aqui é a visita que acabou, não a sessão do backoffice.
export async function criarEncomenda(dados: DadosEncomenda): Promise<Encomenda> {
  const resposta = await api.post<{ encomenda: Encomenda }>(URL_ENCOMENDAS, dados, { avisarSessao: false });
  return resposta.encomenda;
}

// Pagamento simulado: a API desconta o stock e devolve a encomenda confirmada.
// O telemóvel só é preciso no MB Way (sem ele, o campo não vai no pedido).
export async function pagarEncomenda(id: string, metodo: MetodoPagamento, telemovel?: string): Promise<Encomenda> {
  const resposta = await api.post<{ encomenda: Encomenda }>(
    `${URL_ENCOMENDAS}/${id}/pagamento`,
    { metodo, telemovel },
    { avisarSessao: false },
  );
  return resposta.encomenda;
}

// Backoffice (só Gestor e Administrador) 

export interface FiltrosEncomendas {
  pagina: number;
  limite?: number; // quantas por página (sem ele, a API usa 10)
  pesquisa: string; // número, nome ou email
  de: string; // "AAAA-MM-DD" ("" = sem limite)
  ate: string; // "AAAA-MM-DD" ("" = sem limite)
  estado: string; // "confirmada", "pronta" ou "entregue" ("" = todos)
  ordem: string; // ex.: "-criadaEm"
}

// Monta o url da listagem (só junta os filtros escolhidos)
export function urlListaEncomendas(filtros: FiltrosEncomendas): string {
  const parametros = new URLSearchParams({ page: String(filtros.pagina), sort: filtros.ordem });
  if (filtros.limite) parametros.set("limit", String(filtros.limite));
  if (filtros.pesquisa) parametros.set("q", filtros.pesquisa);
  if (filtros.de) parametros.set("de", filtros.de);
  if (filtros.ate) parametros.set("ate", filtros.ate);
  if (filtros.estado) parametros.set("estado", filtros.estado);
  return `${URL_ENCOMENDAS}?${parametros}`;
}

// Avança a encomenda: confirmada → pronta → entregue
export async function mudarEstadoEncomenda(id: string, estado: "pronta" | "entregue"): Promise<void> {
  await api.patch(`${URL_ENCOMENDAS}/${id}/estado`, { estado });
}