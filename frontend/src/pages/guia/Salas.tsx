import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import Miniatura from "../../components/Miniatura";
import Paginacao from "../../components/Paginacao";
import { useApi } from "../../hooks/useApi";
import { useSessao } from "../../hooks/useSessao";
import { URL_SALAS_GUIA } from "../../api/salas";
import { urlPontosGuia } from "../../api/pontos";
import { URL_DESAFIOS_GUIA } from "../../api/desafios";
import { nomePiso, numeroRomano, textoPecas, type ListaSalas, type Sala } from "../../types/sala";
import { NOMES_CATEGORIAS, type ListaPontos } from "../../types/ponto";
import type { ListaDesafios } from "../../types/desafio";
import { foiVisto, respostaAo, vistasNaSala } from "../../types/visita";

// Salas do guia 
// Separadores com as salas publicadas, dados da sala aberta e as suas peças.
// A sala aberta vai no url (/guia/salas?sala=<id>): o Início liga para cá e o "Voltar" do browser funciona.
// A pesquisa procura em todas as salas.
export default function Salas() {
  const { dados, erro, aCarregar, recarregar } = useApi<ListaSalas>(URL_SALAS_GUIA);
  const { dados: visita } = useSessao();
  const [parametros] = useSearchParams();
  const [pesquisa, setPesquisa] = useState(""); // o que está escrito na caixa
  const [termo, setTermo] = useState(""); // o que foi pesquisado

  // Só pesquisa 300 ms depois de parar de escrever (menos pedidos à API)
  useEffect(() => {
    const espera = setTimeout(() => setTermo(pesquisa.trim()), 300);
    return () => clearTimeout(espera);
  }, [pesquisa]);

  if (aCarregar) return <Carregando />;

  if (erro || !dados) {
    return (
      <section className="pagina">
        <h1>Salas</h1>
        <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />
      </section>
    );
  }

  const salas = dados.salas;
  if (salas.length === 0) {
    return (
      <section className="pagina">
        <h1>Salas</h1>
        <p className="mut">Ainda não há salas para visitar. Volta mais tarde.</p>
      </section>
    );
  }

  // Sem ?sala= abre a primeira. Um id que não está na lista (rascunho ou removida) não abre nada.
  const idSala = parametros.get("sala");
  const indice = idSala ? salas.findIndex((s) => s._id === idSala) : 0;
  const sala = indice >= 0 ? salas[indice] : null;

  // Escolher uma sala limpa a pesquisa
  function limparPesquisa() {
    setPesquisa("");
    setTermo("");
  }

  return (
    <section className="pagina guia-salas">
      <nav className="chips-salas" aria-label="Salas do museu">
        {salas.map((s, i) => (
          <Link
            key={s._id}
            className={s._id === sala?._id ? "chip ativo" : "chip"}
            aria-current={s._id === sala?._id ? "page" : undefined}
            to={`/guia/salas?sala=${encodeURIComponent(s._id)}`}
            onClick={limparPesquisa}
          >
            {numeroRomano(i + 1)} · {s.nome}
          </Link>
        ))}
      </nav>

      <div className="campo">
        <label htmlFor="guia-pesquisa">Pesquisar peças em todas as salas</label>
        <input
          id="guia-pesquisa"
          className="entrada"
          type="search"
          placeholder="Ex.: espada"
          maxLength={100}
          value={pesquisa}
          onChange={(e) => setPesquisa(e.target.value)}
        />
      </div>

      {termo ? (
        <>
          <h1>Resultados para “{termo}”</h1>
          {/* key: com outra pesquisa a lista volta à página 1 */}
          <PecasGuia key={`q:${termo}`} sala="" pesquisa={termo} />
        </>
      ) : sala ? (
        <>
          {/* key: ao mudar de sala, a foto começa do zero (esquece se a anterior falhou) */}
          <FotoDaSala key={`foto:${sala._id}`} sala={sala} />
          <div className="linha entre">
            <h1>{sala.nome}</h1>
            <span className="mut">
              Sala {numeroRomano(indice + 1)} · {nomePiso(sala.piso)}
              {visita && ` · vistas ${vistasNaSala(visita, sala)} de ${sala.pontosPublicados ?? 0}`}
            </span>
          </div>
          <p className="descricao-sala">{sala.descricao}</p>
          <PecasGuia key={sala._id} sala={sala._id} pesquisa="" />
          <DesafioDaSala sala={sala} />
        </>
      ) : (
        <>
          <h1>Salas</h1>
          <Mensagem tipo="aviso" texto="Esta sala não existe ou já não está disponível. Escolhe outra sala." />
        </>
      )}
    </section>
  );
}

// Foto da sala com a fonte e a licença. Sem foto, ou se o ficheiro não existir, não aparece nada.
function FotoDaSala({ sala }: { sala: Sala }) {
  const [imagemFalhou, setImagemFalhou] = useState(false);

  if (!sala.imagem?.url || imagemFalhou) return null;

  // Usa o estilo da imagem do Início (museu.css)
  return (
    <figure className="imagem-museu">
      <img src={sala.imagem.url} alt={`Imagem da sala ${sala.nome}`} fetchPriority="high" onError={() => setImagemFalhou(true)} />
      {sala.imagem.creditos && <figcaption>Fonte: {sala.imagem.creditos}</figcaption>}
    </figure>
  );
}

// Caixa "Desafio da sala": as perguntas das peças desta sala. Sem desafios não aparece.
function DesafioDaSala({ sala }: { sala: Sala }) {
  const { dados } = useApi<ListaDesafios>(URL_DESAFIOS_GUIA);
  const { dados: visita } = useSessao();

  // Com sessão (equipa) a API manda também os desafios de peças em rascunho: o guia esconde-os
  const desafios = dados?.desafios.filter((desafio) => desafio.ponto?.publicado && desafio.ponto.sala === sala._id) ?? [];

  if (desafios.length === 0) return null;

  const respondidos = desafios.filter((desafio) => respostaAo(visita, desafio._id)).length;
  const acabou = respondidos === desafios.length;

  return (
    <section className="cartao desafio-sala" aria-labelledby="titulo-desafio-sala">
      <h2 id="titulo-desafio-sala">Desafio da sala</h2>
      <p className="mut">
        {acabou
          ? "Já respondeste a todas as perguntas desta sala."
          : `Responde a ${desafios.length === 1 ? "1 pergunta" : `${desafios.length} perguntas`} sobre ${sala.nome}.`}
      </p>
      <Link className="botao" to={`/guia/desafios?sala=${encodeURIComponent(sala._id)}`}>
        {acabou ? "Ver resultados" : "Responder"}
      </Link>
    </section>
  );
}

interface PropsPecas {
  sala: string; // id da sala ("" = todas)
  pesquisa: string;
}

// Cartões das peças publicadas, com paginação. Cada cartão abre a página do ponto.
function PecasGuia({ sala, pesquisa }: PropsPecas) {
  const [pagina, setPagina] = useState(1);
  const { dados, erro, aCarregar, recarregar } = useApi<ListaPontos>(urlPontosGuia({ sala, pesquisa, pagina }));
  const { dados: visita } = useSessao();

  if (aCarregar) return <Carregando texto="A carregar as peças…" />;
  if (erro || !dados) return <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />;

  if (dados.total === 0) {
    return (
      <p className="mut" role="status">
        {pesquisa ? "Nenhuma peça encontrada. Experimenta outra palavra." : "Esta sala ainda não tem peças para ver."}
      </p>
    );
  }

  return (
    <>
      <p className="mut" role="status">
        {pesquisa
          ? `${textoPecas(dados.total)} ${dados.total === 1 ? "encontrada" : "encontradas"}`
          : textoPecas(dados.total)}
      </p>
      <ul className="pecas">
        {dados.pontos.map((ponto) => (
          <li key={ponto._id}>
            <Link className="peca" to={`/guia/pontos/${encodeURIComponent(ponto._id)}`}>
              {/* alt vazio: o título está logo a seguir */}
              <Miniatura url={ponto.imagem?.url} />
              <b>{ponto.titulo}</b>
              <span className="mut">
                {NOMES_CATEGORIAS[ponto.categoria]}
                {/* Na pesquisa diz em que sala está */}
                {pesquisa && ponto.sala && ` · ${ponto.sala.nome}`}
              </span>
              {foiVisto(visita, ponto._id) && <span className="etiqueta ok">Visto</span>}
            </Link>
          </li>
        ))}
      </ul>
      <Paginacao pagina={dados.pagina} totalPaginas={dados.totalPaginas} aoMudar={setPagina} />
    </>
  );
}