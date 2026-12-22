import type { DadosEncomenda, Encomenda } from "../types/encomenda";
import { api } from "./cliente";

// Pedidos das encomendas.

// Cria a encomenda (fica pendente até ao pagamento).
// avisarSessao: false → um 401 aqui é a visita que acabou, não a sessão do backoffice.
export async function criarEncomenda(dados: DadosEncomenda): Promise<Encomenda> {
  const resposta = await api.post<{ encomenda: Encomenda }>("/api/encomendas", dados, { avisarSessao: false });
  return resposta.encomenda;
}