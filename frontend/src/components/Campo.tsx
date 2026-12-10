import { useId, type InputHTMLAttributes } from "react";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string; // texto da label
  erro?: string; // erro deste campo (vem da API ou do formulário)
  ajuda?: string; // texto de ajuda por baixo
}

// Campo de formulário: label + input + ajuda + erro, ligados para leitores de ecrã
export default function Campo({ rotulo, erro, ajuda, ...resto }: Props) {
  const id = useId();
  const idAjuda = `${id}-ajuda`;
  const idErro = `${id}-erro`;

  // O leitor de ecrã lê a ajuda e o erro depois da label
  const descricao = [ajuda && idAjuda, erro && idErro].filter(Boolean).join(" ");

  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        className="entrada"
        aria-invalid={erro ? true : undefined}
        aria-describedby={descricao || undefined}
        {...resto}
      />
      {ajuda && (
        <span id={idAjuda} className="mut">
          {ajuda}
        </span>
      )}
      {erro && (
        <span id={idErro} className="erro-campo">
          {erro}
        </span>
      )}
    </div>
  );
}