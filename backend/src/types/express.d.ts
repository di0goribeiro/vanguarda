import type { IUser } from "../models/User.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        perfil: IUser["perfil"];
      };
    }
  }
}

export {};