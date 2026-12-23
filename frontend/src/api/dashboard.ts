import type { Agrupar } from "../types/dashboard";

// Dashboard do backoffice (só Gestor e Administrador).

export interface FiltrosDashboard {
  de: string; // "AAAA-MM-DD" ("" = sem limite)
  ate: string; // "AAAA-MM-DD" ("" = sem limite)
  agrupar: Agrupar;
}

// Monta o url do dashboard (só junta as datas escolhidas)
export function urlDashboard(filtros: FiltrosDashboard): string {
  const parametros = new URLSearchParams({ agrupar: filtros.agrupar });
  if (filtros.de) parametros.set("de", filtros.de);
  if (filtros.ate) parametros.set("ate", filtros.ate);
  return `/api/dashboard?${parametros}`;
}