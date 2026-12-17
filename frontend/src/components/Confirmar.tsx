import { useId, type KeyboardEvent } from "react";

interface Props {
  titulo: string; 
  texto: string; // o que vai acontecer
  textoBotao: string; // ex.: "Sim, remover"
  aEnviar: boolean;
  aoConfirmar: () => void;
  aoCancelar: () => void;
}

// Caixa de confirmação antes de uma ação que não se pode desfazer (ex.: remover).
// O foco vai para "Cancelar" (a opção segura) e a tecla Esc também cancela.
export default function Confirmar({ titulo, texto, textoBotao, aEnviar, aoConfirmar, aoCancelar }: Props) {
  const id = useId();

  function aoCarregarTecla(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") aoCancelar();
  }

  return (
    <div
      className="confirmar"
      role="alertdialog"
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-texto`}
      onKeyDown={aoCarregarTecla}
    >
      <h2 id={`${id}-titulo`}>{titulo}</h2>
      <p id={`${id}-texto`}>{texto}</p>
      <div className="linha">
        <button type="button" className="botao pequeno perigo" disabled={aEnviar} onClick={aoConfirmar}>
          {textoBotao}
        </button>
        <button type="button" className="chip" autoFocus onClick={aoCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}