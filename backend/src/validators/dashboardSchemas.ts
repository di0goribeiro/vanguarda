import { z } from "zod";

// GET /api/dashboard?de=2026-12-01&ate=2026-12-31&agrupar=semana
export const dashboardSchema = z
  .object({
    de: z.iso.date("A data tem de ser válida (AAAA-MM-DD).").optional(),
    ate: z.iso.date("A data tem de ser válida (AAAA-MM-DD).").optional(),
    agrupar: z.enum(["dia", "semana", "mes"], "O agrupamento tem de ser dia, semana ou mes.").default("semana"),
  })
  // As datas AAAA-MM-DD podem ser comparadas como texto
  .refine((query) => !query.de || !query.ate || query.de <= query.ate, {
    message: "A data final não pode ser antes da inicial.",
    path: ["ate"],
  });

export type DashboardQuery = z.infer<typeof dashboardSchema>;