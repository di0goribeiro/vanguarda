import { useState } from "react";
import { Link } from "react-router";
import Mensagem from "./Mensagem";
import NovasDistincoes from "./NovasDistincoes";
import { useApi } from "../hooks/useApi";
import { useEnvio } from "../hooks/useEnvio";
import { useSessao } from "../hooks/useSessao";
import { linkDesafiosDoPonto, urlDesafiosDoPonto } from "../api/desafios";
import type { ListaDesafios } from "../types/desafio";
import { foiVisto, respostaAo, type Distincao } from "../types/visita";

interface Props {
  idPonto: string;
  idPercurso: string | null; // para voltar ao percurso depois do desafio
}

// Botões da página do ponto: "Marcar como visto" e "Responder ao desafio (+10)"
export default function AcoesPonto({ idPonto, idPercurso }: Props) {
  const { dados, aCarregar, marcarVisto } = useSessao();
  const { enviar, aEnviar, erro } = useEnvio();
  const [novas, setNovas] = useState<Distincao[]>([]); // distinções ganhas agora
  const desafios = useApi<ListaDesafios>(urlDesafiosDoPonto(idPonto));

  const visto = foiVisto(dados, idPonto);
  const lista = desafios.dados?.desafios ?? [];
  const porResponder = lista.filter((desafio) => !respostaAo(dados, desafio._id));
  const pontosEmJogo = porResponder.reduce((total, desafio) => total + desafio.pontuacao, 0);

  function aoMarcar() {
    enviar(async () => setNovas(await marcarVisto(idPonto)));
  }

  let textoDesafio = "Ver resultado do desafio";
  if (porResponder.length === 1) textoDesafio = `Responder ao desafio (+${pontosEmJogo})`;
  if (porResponder.length > 1) textoDesafio = `Responder aos desafios (+${pontosEmJogo})`;

  return (
    <div className="acoes-ponto">
      {visto ? (
        <p className="ponto-visto" role="status">
          ✓ Visto
        </p>
      ) : (
        <button type="button" className="botao" disabled={aCarregar || aEnviar} onClick={aoMarcar}>
          {aEnviar ? "A marcar…" : "Marcar como visto"}
        </button>
      )}
      {lista.length > 0 && !aCarregar && (
        <Link className="botao secundario" to={linkDesafiosDoPonto(idPonto, idPercurso)}>
          {textoDesafio}
        </Link>
      )}
      <Mensagem tipo="erro" texto={erro} />
      <Mensagem tipo="erro" texto={desafios.erro} aoTentarOutraVez={desafios.recarregar} />
      <NovasDistincoes distincoes={novas} />
    </div>
  );
}