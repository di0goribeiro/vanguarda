import type { Paginas } from "./listagem";

// O que o checkout envia (POST /api/encomendas).
// Não leva preços nem total: quem os calcula é a API, com os dados da BD.
export interface DadosEncomenda {
  nome: string;
  email: string;
  itens: { produto: string; qtd: number }[]; // produto = id
}

export type EstadoEncomenda = "pendente" | "confirmada" | "pronta" | "entregue";

// Textos dos estados para mostrar no ecrã
export const NOMES_ESTADOS: Record<EstadoEncomenda, string> = {
  pendente: "Por pagar",
  confirmada: "Confirmada",
  pronta: "Pronta para levantamento",
  entregue: "Entregue",
};

// Cor da etiqueta de cada estado: por preparar, pronta e entregue
export const CORES_ESTADOS: Record<EstadoEncomenda, string> = {
  pendente: "etiqueta",
  confirmada: "etiqueta alerta",
  pronta: "etiqueta ok",
  entregue: "etiqueta",
};

// Métodos do pagamento simulado, com o texto a mostrar
export const METODOS_PAGAMENTO = [
  { valor: "cartao", texto: "Cartão (simulação)" },
  { valor: "mbway", texto: "MB Way (simulação)" },
] as const;

export type MetodoPagamento = (typeof METODOS_PAGAMENTO)[number]["valor"]; // "cartao" | "mbway"

// Encomenda como a API a devolve
export interface Encomenda {
  _id: string;
  nome: string;
  email: string;
  itens: { produto: string; nome: string; precoUnit: number; qtd: number }[];
  total: number;
  estado: EstadoEncomenda;
  pagamento: { metodo?: MetodoPagamento; simulado: boolean }; // sem método enquanto está pendente
  criadaEm: string;
}

// Resposta da API: GET /api/encomendas (só Gestor e Administrador)
export interface ListaEncomendas extends Paginas {
  encomendas: Encomenda[];
}

// Eventos do Socket.io
export interface EncomendaNova {
  _id: string;
  nome: string;
  total: number;
}

export interface EncomendaPronta {
  _id: string;
}

// Número curto para mostrar ao visitante: os últimos 6 caracteres do id, ex.: "F71101"
export function numeroEncomenda(encomenda: { _id: string }): string {
  return encomenda._id.slice(-6).toUpperCase();
}