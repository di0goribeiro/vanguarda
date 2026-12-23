import type { DadosEncomenda, Encomenda, MetodoPagamento } from "../types/encomenda";
import { api } from "./cliente";

// Pedidos das encomendas.

// Cria a encomenda (fica pendente até ao pagamento).
// avisarSessao: false → um 401 aqui é a visita que acabou, não a sessão do backoffice.
export async function criarEncomenda(dados: DadosEncomenda): Promise<Encomenda> {
  const resposta = await api.post<{ encomenda: Encomenda }>("/api/encomendas", dados, { avisarSessao: false });
  return resposta.encomenda;
}

// Pagamento simulado: a API desconta o stock e devolve a encomenda confirmada.
// O telemóvel só é preciso no MB Way (sem ele, o campo não vai no pedido).
export async function pagarEncomenda(id: string, metodo: MetodoPagamento, telemovel?: string): Promise<Encomenda> {
  const resposta = await api.post<{ encomenda: Encomenda }>(
    `/api/encomendas/${id}/pagamento`,
    { metodo, telemovel },
    { avisarSessao: false },
  );
  return resposta.encomenda;
}