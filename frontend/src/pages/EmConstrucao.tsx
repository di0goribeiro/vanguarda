interface Props {
  titulo: string;
}

// Página temporária: cada ecrã é feito na sua tarefa
export default function EmConstrucao({ titulo }: Props) {
  return (
    <section className="pagina">
      <h1>{titulo}</h1>
      <p className="mut">Esta página ainda está a ser construída.</p>
    </section>
  );
}