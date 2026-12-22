import type { Distincao } from "../types/visita";

// Distinção ganha por concluir um percurso (escudo, nome e percurso)
export default function CartaoDistincao({ distincao }: { distincao: Distincao }) {
  return (
    <div className="cartao-distincao">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 2l7 3v6c0 5-3 9-7 11-4-2-7-6-7-11V5z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
      <b>{distincao.percurso?.nome ?? "Percurso"}</b>
      <span>Distinção por concluir o percurso</span>
    </div>
  );
}