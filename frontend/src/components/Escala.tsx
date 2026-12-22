const VALORES = [1, 2, 3, 4, 5];

interface Props {
  legenda: string;
  nome: string; // name dos radios: só um valor escolhido por escala
  valor: number | null; // null = ainda não escolheu
  aoMudar: (valor: number) => void;
  extremos?: [string, string]; // texto por baixo do 1 e do 5
  erro?: string;
}

// Classificação de 1 a 5. São radios: funcionam com o teclado e com o leitor de ecrã.
export default function Escala({ legenda, nome, valor, aoMudar, extremos, erro }: Props) {
  return (
    <fieldset className="escala">
      <legend>{legenda}</legend>
      <div className="escala-valores">
        {VALORES.map((n) => (
          <label key={n} className={n === valor ? "escala-valor escolhido" : "escala-valor"}>
            <input
              type="radio"
              className="so-leitor"
              name={nome}
              value={n}
              checked={n === valor}
              onChange={() => aoMudar(n)}
            />
            {n}
          </label>
        ))}
      </div>
      {extremos && (
        <div className="escala-extremos mut">
          <span>{extremos[0]}</span>
          <span>{extremos[1]}</span>
        </div>
      )}
      {erro && <span className="erro-campo">{erro}</span>}
    </fieldset>
  );
}