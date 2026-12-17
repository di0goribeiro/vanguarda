interface Props {
  pagina: number;
  totalPaginas: number;
  aoMudar: (pagina: number) => void;
}

// Botões "Anterior" e "Seguinte" de uma listagem. Com uma só página não mostra nada.
export default function Paginacao({ pagina, totalPaginas, aoMudar }: Props) {
  if (totalPaginas <= 1) return null;

  return (
    <nav className="paginacao" aria-label="Paginação">
      <button type="button" className="chip" disabled={pagina <= 1} onClick={() => aoMudar(pagina - 1)}>
        Anterior
      </button>
      <span>
        Página {pagina} de {totalPaginas}
      </span>
      <button type="button" className="chip" disabled={pagina >= totalPaginas} onClick={() => aoMudar(pagina + 1)}>
        Seguinte
      </button>
    </nav>
  );
}