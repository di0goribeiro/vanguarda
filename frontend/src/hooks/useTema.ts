import { useContext } from "react";
import { ThemeContext } from "../contexts/ThemeContext";

// Atalho para ler e mudar o tema em qualquer componente
export function useTema() {
  return useContext(ThemeContext);
}