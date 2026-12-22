// Barra de progresso (0 a 100). O texto ao lado já diz o valor, por isso o leitor de ecrã salta-a.
export default function BarraProgresso({ percentagem }: { percentagem: number }) {
  return (
    <div className="barra-percurso" aria-hidden="true">
      <div style={{ width: `${percentagem}%` }} />
    </div>
  );
}