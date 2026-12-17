// Dados de paginação que vêm em todas as listagens da API.
export interface Paginas {
  total: number; // nº de resultados (todas as páginas)
  pagina: number;
  limite: number;
  totalPaginas: number;
}