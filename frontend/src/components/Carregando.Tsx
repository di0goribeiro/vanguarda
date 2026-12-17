// Indicador de "a carregar" enquanto se espera pela API
export default function Carregando({ texto = "A carregar…" }: { texto?: string }) {
  return (
    <p className="a-carregar" role="status">
      <span className="rodinha" aria-hidden="true" />
      {texto}
    </p>
  );
}