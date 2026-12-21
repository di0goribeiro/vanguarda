import type { Paginas } from "./listagem";

// Categorias aceites pela API (models/Ponto.ts), pela mesma ordem
export const CATEGORIAS = ["armas-brancas", "armas-de-arremesso", "armaduras", "armas-de-fogo", "outras"] as const;

export type Categoria = (typeof CATEGORIAS)[number];

// Nome de cada categoria para mostrar no ecrã
export const NOMES_CATEGORIAS: Record<Categoria, string> = {
  "armas-brancas": "Armas brancas",
  "armas-de-arremesso": "Armas de arremesso",
  armaduras: "Armaduras",
  "armas-de-fogo": "Armas de fogo",
  outras: "Outras",
};

// Modelos da página do ponto e secções que se podem ordenar e ocultar.
// Os mesmos valores da API (models/Ponto.ts).
export const MODELOS = ["destaque", "lado-a-lado"] as const;
export const SECCOES = ["descricao", "galeria", "video", "documentos"] as const;

export type Modelo = (typeof MODELOS)[number];
export type TipoSeccao = (typeof SECCOES)[number];

export const NOMES_MODELOS: Record<Modelo, string> = {
  destaque: "Imagem em destaque",
  "lado-a-lado": "Imagem e texto lado a lado",
};

export const NOMES_SECCOES: Record<TipoSeccao, string> = {
  descricao: "Descrição",
  galeria: "Galeria",
  video: "Vídeo",
  documentos: "Documentos",
};

// Configuração da página do ponto. A ordem do array "seccoes" é a ordem na página.
export interface Layout {
  modelo: Modelo;
  seccoes: { tipo: TipoSeccao; visivel: boolean }[];
}

// Layout de um ponto novo, igual ao da API (layoutPorDefeito em models/Ponto.ts):
// imagem em destaque e todas as secções visíveis
export function layoutPorDefeito(): Layout {
  return { modelo: "destaque", seccoes: SECCOES.map((tipo) => ({ tipo, visivel: true })) };
}

// Resposta de GET, PUT /api/pontos/:id/layout e POST .../layout/publicar
export interface RespostaLayout {
  layoutRascunho: Layout;
  layoutPublicado: Layout;
  porPublicar: boolean; // true = o rascunho é diferente do que o visitante vê
}

// Imagem da galeria: a fonte e a licença são obrigatórias
export interface ImagemGaleria {
  url: string;
  creditos: string;
}

// Anexo PDF
export interface Documento {
  nome: string; // ex.: "Ficha da espada"
  url: string; // "/uploads/....pdf" ou link http(s)
}

// Ponto como a API o devolve (a sala vem com nome e piso)
export interface Ponto {
  _id: string;
  titulo: string;
  descricao: string;
  categoria: Categoria;
  sala: { _id: string; nome: string; piso: number; publicado?: boolean } | null; // publicado: só no GET /api/pontos/:id
  imagem?: {
    url?: string;
    creditos?: string;
  };
  galeria?: ImagemGaleria[];
  videoUrl?: string;
  documentos?: Documento[];
  publicado: boolean;
  layoutPublicado?: Layout; // o que o guia mostra (a API nunca manda o rascunho aqui)
}

// Dados que o formulário envia (POST e PUT /api/pontos). A sala vai só com o id.
export interface DadosPonto {
  titulo: string;
  descricao: string;
  categoria: Categoria;
  sala: string;
  imagem: { url: string; creditos: string };
  galeria: ImagemGaleria[];
  videoUrl: string; // "" = sem vídeo
  documentos: Documento[];
}

// Resposta de GET /api/pontos
export interface ListaPontos extends Paginas {
  pontos: Ponto[];
}

// Diz se a secção tem conteúdo. Sem conteúdo, a secção não aparece (nem no guia).
export function temConteudo(ponto: Ponto, tipo: TipoSeccao): boolean {
  if (tipo === "galeria") return (ponto.galeria ?? []).length > 0;
  if (tipo === "video") return !!ponto.videoUrl;
  if (tipo === "documentos") return (ponto.documentos ?? []).length > 0;
  return true; // a descrição é obrigatória
}