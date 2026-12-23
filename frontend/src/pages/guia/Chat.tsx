import Carregando from "../../components/Carregando";
import Conversa from "../../components/Conversa";
import Mensagem from "../../components/Mensagem";
import { useEnvio } from "../../hooks/useEnvio";
import { useSessao } from "../../hooks/useSessao";

// Chat de apoio do visitante (/guia/chat). Precisa de uma visita iniciada.
export default function Chat() {
  const { dados, aCarregar, erro, recarregar, iniciar } = useSessao();
  const { enviar, aEnviar, erro: erroIniciar } = useEnvio();

  if (aCarregar) return <Carregando />;

  return (
    <section className="pagina guia-chat">
      <h1>Apoio ao visitante</h1>

      {dados && <Conversa key={dados.sessao} lado="visitante" idSessao={dados.sessao} aoPerderSessao={recarregar} />}

      {!dados && erro && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

      {!dados && !erro && (
        <>
          <p className="mut">
            Tens uma dúvida? Inicia a visita para falares com a equipa do museu. A conversa fica guardada até a visita
            terminar.
          </p>
          <button type="button" className="botao" disabled={aEnviar} onClick={() => enviar(iniciar)}>
            {aEnviar ? "A iniciar…" : "Iniciar visita"}
          </button>
          <Mensagem tipo="erro" texto={erroIniciar} />
        </>
      )}
    </section>
  );
}