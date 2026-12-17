interface Props {
  tipo: "erro" | "sucesso" | "aviso";
  texto: string;
  aoTentarOutraVez?: () => void; // mostra o botão "Tentar outra vez"
}

// Mensagem para o utilizador. Sem texto não mostra nada.
// O leitor de ecrã lê logo os erros (alert) e as confirmações (status).
export default function Mensagem({ tipo, texto, aoTentarOutraVez }: Props) {
  if (!texto) return null;

  return (
    <div className={`mensagem ${tipo}`} role={tipo === "erro" ? "alert" : "status"}>
      <span>{texto}</span>
      {aoTentarOutraVez && (
        <button type="button" className="botao pequeno" onClick={aoTentarOutraVez}>
          Tentar outra vez
        </button>
      )}
    </div>
  );
}