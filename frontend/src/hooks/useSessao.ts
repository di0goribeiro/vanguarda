import { useContext } from "react";
import { SessaoContext } from "../contexts/SessaoContext";

// Atalho para ler a visita em qualquer página do guia
export function useSessao() {
  return useContext(SessaoContext);
}