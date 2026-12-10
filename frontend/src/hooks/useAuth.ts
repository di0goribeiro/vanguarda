import { useContext } from "react";
import { AuthContext } from "../contexts/AuthContext";

// Atalho para ler a sessão em qualquer componente
export function useAuth() {
  return useContext(AuthContext);
}