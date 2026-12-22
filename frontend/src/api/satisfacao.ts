// Respostas de satisfação no backoffice (só Gestor e Administrador).

export const URL_SATISFACAO = "/api/satisfacao";

export interface FiltrosSatisfacao {
  pagina: number;
  pesquisa: string; // palavras do comentário
  de: string; // "AAAA-MM-DD" ("" = sem limite)
  ate: string; // "AAAA-MM-DD" ("" = sem limite)
  classificacao: string; // "1" a "5" ("" = todas)
  ordem: string; // ex.: "-data", "global"
}

// Monta o url da listagem (só junta os filtros escolhidos)
export function urlListaSatisfacao(filtros: FiltrosSatisfacao): string {
  const parametros = new URLSearchParams({ page: String(filtros.pagina), sort: filtros.ordem });
  if (filtros.pesquisa) parametros.set("q", filtros.pesquisa);
  if (filtros.de) parametros.set("de", filtros.de);
  if (filtros.ate) parametros.set("ate", filtros.ate);
  if (filtros.classificacao) parametros.set("classificacao", filtros.classificacao);
  return `${URL_SATISFACAO}?${parametros}`;
}