import type { IUser } from "../models/User.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        perfil: IUser["perfil"];
      };
      // Sessão de visitante (preenchida pelo requireVisitante)
      sessao?: {
        id: string;
      };
    }
  }
}

export {};