// O que o checkout envia (POST /api/encomendas).
// Não leva preços nem total: quem os calcula é a API, com os dados da BD.
export interface DadosEncomenda {
  nome: string;
  email: string;
  itens: { produto: string; qtd: number }[]; // produto = id
}

export type EstadoEncomenda = "pendente" | "confirmada" | "pronta" | "entregue";

// Encomenda como a API a devolve
export interface Encomenda {
  _id: string;
  nome: string;
  email: string;
  itens: { produto: string; nome: string; precoUnit: number; qtd: number }[];
  total: number;
  estado: EstadoEncomenda;
  criadaEm: string;
}

// Número curto para mostrar ao visitante: os últimos 6 caracteres do id, ex.: "F71101"
export function numeroEncomenda(encomenda: Encomenda): string {
  return encomenda._id.slice(-6).toUpperCase();
}