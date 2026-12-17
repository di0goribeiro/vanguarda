import type { Museu } from "../types/museu";
import { api } from "./cliente";

// Pedidos dos dados do museu 

export const URL_MUSEU = "/api/museu";

// Só o Administrador pode guardar (a API devolve 403 aos outros perfis)
export function guardarMuseu(dados: Museu) {
  return api.put<{ museu: Museu }>(URL_MUSEU, dados);
}