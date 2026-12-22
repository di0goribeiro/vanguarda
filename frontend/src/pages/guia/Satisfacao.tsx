import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import BotaoIniciarVisita from "../../components/BotaoIniciarVisita";
import CampoTexto from "../../components/CampoTexto";
import Carregando from "../../components/Carregando";
import Escala from "../../components/Escala";
import Mensagem from "../../components/Mensagem";
import { useEnvio } from "../../hooks/useEnvio";
import { useSessao } from "../../hooks/useSessao";

// Avaliar a visita (/guia/satisfacao)
export default function Satisfacao() {
  const { dados, erro, aCarregar, recarregar } = useSessao();

  if (aCarregar) return <Carregando />;

  return (
    <section className="pagina guia-satisfacao">
      <Link className="voltar" to="/guia/visita">
        ← A minha visita
      </Link>
      {dados ? (
        <Avaliacao />
      ) : (
        <>
          <h1>Como correu a visita?</h1>
          {erro ? (
            <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />
          ) : (
            <>
              <p className="mut">Não tens nenhuma visita a decorrer. Inicia a visita para a poderes avaliar.</p>
              <BotaoIniciarVisita />
            </>
          )}
        </>
      )}
    </section>
  );
}

// Formulário ou, se a visita já foi avaliada, a avaliação enviada
function Avaliacao() {
  const { dados, avaliar } = useSessao();
  const { enviar, aEnviar, erro, erros } = useEnvio();
  const [global, setGlobal] = useState<number | null>(null);
  const [clareza, setClareza] = useState<number | null>(null);
  const [comentario, setComentario] = useState("");
  const enviada = dados?.satisfacao;

  function aoSubmeter(evento: FormEvent) {
    evento.preventDefault();
    if (global === null || clareza === null) return;
    enviar(() => avaliar({ global, clareza, comentario }));
  }

  if (enviada) {
    return (
      <div className="cartao formulario" role="status">
        <h1>Obrigado pela tua avaliação!</h1>
        {/* Se já tinha respondido noutro separador (409), o erro explica-o */}
        <Mensagem tipo="aviso" texto={erro} />
        <p>
          Classificação global: <b>{enviada.global} de 5</b>
        </p>
        <p>
          Clareza dos conteúdos: <b>{enviada.clareza} de 5</b>
        </p>
        {enviada.comentario && <p className="satisfacao-comentario">“{enviada.comentario}”</p>}
      </div>
    );
  }

  return (
    <form className="cartao formulario" onSubmit={aoSubmeter}>
      <div>
        <h1>Como correu a visita?</h1>
        <p className="mut">Demora 1 minuto. Só podes responder uma vez por visita.</p>
      </div>
      <Escala
        legenda="Classificação global (1 a 5)"
        nome="global"
        valor={global}
        aoMudar={setGlobal}
        extremos={["Muito má", "Excelente"]}
        erro={erros.global}
      />
      <Escala
        legenda="Clareza dos conteúdos (1 a 5)"
        nome="clareza"
        valor={clareza}
        aoMudar={setClareza}
        erro={erros.clareza}
      />
      <CampoTexto
        rotulo="Comentário (opcional)"
        placeholder="O que gostaste mais? O que podemos melhorar?"
        maxLength={1000}
        value={comentario}
        onChange={(e) => setComentario(e.target.value)}
        erro={erros.comentario}
      />
      <Mensagem tipo="erro" texto={erro} />
      <button type="submit" className="botao" disabled={global === null || clareza === null || aEnviar}>
        {aEnviar ? "A enviar…" : "Enviar avaliação"}
      </button>
    </form>
  );
}