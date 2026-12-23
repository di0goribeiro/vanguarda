import { useEffect, useRef, useState, type FormEvent } from "react";
import Carregando from "./Carregando";
import Mensagem from "./Mensagem";
import { ErroApi } from "../api/cliente";
import { useAuth } from "../hooks/useAuth";
import { useConversa } from "../hooks/useConversa";
import { useEnvio } from "../hooks/useEnvio";
import { nomeVisitante, TAMANHO_MAX_MENSAGEM, textoDia, textoHora, visitaTerminou, type LadoChat, type MensagemChat } from "../types/mensagem";

interface Props {
  lado: LadoChat; // quem está a usar o ecrã
  idSessao: string; // a visita a que pertence a conversa
  aoLer?: () => void;
  aoPerderSessao?: () => void; // a API respondeu 401: a visita acabou
}

// Conversa do chat: mensagens e caixa para escrever. É igual no guia e no backoffice.
export default function Conversa({ lado, idSessao, aoLer, aoPerderSessao }: Props) {
  const { mensagens, sessao, aCarregar, erro, carregar, enviar } = useConversa(lado, idSessao, aoLer);
  const [texto, setTexto] = useState("");
  const envio = useEnvio();
  const caixa = useRef<HTMLDivElement>(null);

  // Desce até à última mensagem sempre que chega uma nova
  useEffect(() => {
    if (caixa.current) caixa.current.scrollTop = caixa.current.scrollHeight;
  }, [mensagens.length]);

  async function aoSubmeter(evento: FormEvent) {
    evento.preventDefault();
    const limpo = texto.trim();
    if (!limpo || envio.aEnviar) return;

    const correuBem = await envio.enviar(async () => {
      try {
        await enviar(limpo);
      } catch (err) {
        if (err instanceof ErroApi && err.status === 401) aoPerderSessao?.();
        throw err;
      }
    });
    if (correuBem) setTexto(""); // se falhou, o texto fica para tentar outra vez
  }

  if (aCarregar) return <Carregando texto="A carregar a conversa…" />;

  const terminou = sessao !== null && visitaTerminou(sessao);
  const podeEscrever = lado === "visitante" || (sessao !== null && !terminou);

  return (
    <div className="conversa">
      {lado === "staff" && sessao && (
        <div className="linha entre conversa-topo">
          <h2>{nomeVisitante(idSessao)}</h2>
          <span className="mut">
            Visita iniciada: {textoDia(sessao.iniciadaEm)}, {textoHora(sessao.iniciadaEm)}
          </span>
        </div>
      )}

      <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={carregar} />

      {/* role="log": o leitor de ecrã lê as mensagens novas. tabIndex: dá para deslizar com o teclado. */}
      <div className="conversa-mensagens" ref={caixa} role="log" aria-label="Mensagens" tabIndex={0}>
        {mensagens.length === 0 && !erro && (
          <p className="mut centro">Ainda não há mensagens. Escreve a primeira.</p>
        )}
        {mensagens.map((mensagem, i) => {
          const dia = textoDia(mensagem.data);
          const mudouDia = i === 0 || dia !== textoDia(mensagens[i - 1].data);
          return (
            <div key={mensagem._id} className="conversa-linha">
              {mudouDia && <span className="mut conversa-dia">{dia}</span>}
              <Balao mensagem={mensagem} lado={lado} />
            </div>
          );
        })}
      </div>

      <Mensagem tipo="erro" texto={envio.erros.texto ?? envio.erro} />
      {terminou && <Mensagem tipo="aviso" texto="Esta visita já terminou. Já não é possível responder." />}

      {podeEscrever && (
        <form className="conversa-escrever" onSubmit={aoSubmeter}>
          <input
            className="entrada"
            aria-label={lado === "visitante" ? "Mensagem" : "Resposta"}
            placeholder={lado === "visitante" ? "Escreve uma mensagem…" : "Escreve a resposta…"}
            maxLength={TAMANHO_MAX_MENSAGEM}
            autoComplete="off"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          <button type="submit" className="botao" disabled={envio.aEnviar || !texto.trim()}>
            Enviar
          </button>
        </form>
      )}
    </div>
  );
}

// Uma mensagem: as do meu lado ficam à direita. O React mostra o texto sem o interpretar como HTML.
function Balao({ mensagem, lado }: { mensagem: MensagemChat; lado: LadoChat }) {
  const { user } = useAuth();
  const minha = mensagem.autorTipo === lado;

  // Quem escreveu. As minhas mensagens de visitante e as que a equipa recebe não precisam de nome.
  let autor = "";
  if (mensagem.autorTipo === "staff") {
    const primeiroNome = mensagem.autor?.nome.split(" ")[0]; // a conta pode já não existir
    if (lado === "visitante") autor = primeiroNome ? `${primeiroNome} · equipa` : "Equipa";
    else autor = mensagem.autor?._id === user?._id ? "Tu" : (primeiroNome ?? "Equipa");
  }

  return (
    <>
      <p className={minha ? "balao meu" : "balao"}>{mensagem.texto}</p>
      <span className={minha ? "mut balao-info meu" : "mut balao-info"}>
        {autor && `${autor} · `}
        {textoHora(mensagem.data)}
      </span>
    </>
  );
}