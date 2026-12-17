import { useId, type TextareaHTMLAttributes } from "react";

interface Props extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  rotulo: string; 
  erro?: string; 
  ajuda?: string;
}

// Igual ao Campo, mas para textos com várias linhas (<textarea>)
export default function CampoTexto({ rotulo, erro, ajuda, ...resto }: Props) {
  const id = useId();
  const idAjuda = `${id}-ajuda`;
  const idErro = `${id}-erro`;

  // O leitor de ecrã lê a ajuda e o erro depois da label
  const descricao = [ajuda && idAjuda, erro && idErro].filter(Boolean).join(" ");

  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <textarea
        id={id}
        className="entrada area"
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