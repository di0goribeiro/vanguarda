import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import BarraProgresso from "../../components/BarraProgresso";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import NovasDistincoes from "../../components/NovasDistincoes";
import { useApi } from "../../hooks/useApi";
import { useEnvio } from "../../hooks/useEnvio";
import { useSessao } from "../../hooks/useSessao";
import { linkDesafiosDoPonto, URL_DESAFIOS_GUIA } from "../../api/desafios";
import { URL_SALAS_GUIA } from "../../api/salas";
import { textoPontuacao, type Desafio, type ListaDesafios } from "../../types/desafio";
import { numeroRomano, type ListaSalas, type Sala } from "../../types/sala";
import { respostaAo, type Distincao } from "../../types/visita";

const LETRAS = ["A", "B", "C", "D"];

// Desafios do guia (/guia/desafios).
// ?ponto=<id> só os da peça; ?sala=<id> só os da sala; sem nada mostra todos.
export default function Desafios() {
  const [parametros] = useSearchParams();
  const idPonto = parametros.get("ponto");
  const idSala = parametros.get("sala");
  const idPercurso = parametros.get("percurso"); // para voltar à peça dentro do percurso
  const { aCarregar } = useSessao();
  const desafios = useApi<ListaDesafios>(URL_DESAFIOS_GUIA);
  const listaSalas = useApi<ListaSalas>(URL_SALAS_GUIA);

  if (aCarregar || desafios.aCarregar || listaSalas.aCarregar) return <Carregando />;

  if (!desafios.dados || !listaSalas.dados) {
    return (
      <section className="pagina">
        <h1>Desafios</h1>
        <Mensagem
          tipo="erro"
          texto={desafios.erro || listaSalas.erro}
          aoTentarOutraVez={() => {
            desafios.recarregar();
            listaSalas.recarregar();
          }}
        />
      </section>
    );
  }

  const salas = listaSalas.dados.salas;
  
  // Com sessão (equipa) a API manda também os desafios de peças ou salas em rascunho: o guia esconde-os
  const todos = desafios.dados.desafios.filter(
    (desafio) => desafio.ponto?.publicado && salas.some((sala) => sala._id === desafio.ponto?.sala),
  );

  const escolhidos = todos.filter(
    (desafio) => (!idPonto || desafio.ponto?._id === idPonto) && (!idSala || desafio.ponto?.sala === idSala),
  );

  // Para onde se volta: a peça, a sala ou a visita
  let voltar = { para: "/guia/visita", nome: "A minha visita", botao: "Ver a minha visita" };
  if (idPonto) {
    const percurso = idPercurso ? `?percurso=${encodeURIComponent(idPercurso)}` : "";
    voltar = {
      para: `/guia/pontos/${encodeURIComponent(idPonto)}${percurso}`,
      nome: escolhidos[0]?.ponto?.titulo ?? "Peça",
      botao: "Voltar à peça",
    };
  } else if (idSala) {
    const indice = salas.findIndex((sala) => sala._id === idSala);
    voltar = {
      para: `/guia/salas?sala=${encodeURIComponent(idSala)}`,
      nome: indice >= 0 ? `Sala ${numeroRomano(indice + 1)} · ${salas[indice].nome}` : "Salas",
      botao: "Voltar à sala",
    };
  }

  return (
    <div className="guia-desafio-grelha">
      <section className="pagina guia-desafio">
        <Link className="voltar" to={voltar.para}>
          ← {voltar.nome}
        </Link>
        {escolhidos.length === 0 ? (
          <>
            <h1>Sem desafios</h1>
            <p className="mut">Não há desafios para responder aqui.</p>
          </>
        ) : (
          // key: ao mudar de peça ou sala começa de novo
          <Perguntas key={`${idPonto}-${idSala}`} desafios={escolhidos} voltar={voltar} />
        )}
      </section>
      <Pontuacao desafios={todos} salas={salas} />
    </div>
  );
}

interface PropsPerguntas {
  desafios: Desafio[];
  voltar: { para: string; botao: string };
}

// Uma pergunta de cada vez. Abre na primeira por responder.
function Perguntas({ desafios, voltar }: PropsPerguntas) {
  const { dados } = useSessao();
  const [indice, setIndice] = useState(() =>
    Math.max(
      desafios.findIndex((desafio) => !respostaAo(dados, desafio._id)),
      0,
    ),
  );
  const desafio = desafios[indice];
  const posicao = `Pergunta ${indice + 1} de ${desafios.length}`;

  function seguinte() {
    setIndice(indice + 1);
    window.scrollTo(0, 0);
  }

  return (
    <>
      <div className="passos-desafio" aria-hidden="true">
        {desafios.map((d, i) => (
          <span key={d._id} className={i <= indice ? "feito" : ""} />
        ))}
      </div>
      <p className="mut">
        {posicao} · {desafio.ponto?.titulo} · vale {textoPontuacao(desafio.pontuacao)}
      </p>
      {/* key: cada pergunta começa sem opção escolhida */}
      <Pergunta key={desafio._id} desafio={desafio} />
      <div className="linha">
        {indice < desafios.length - 1 && respostaAo(dados, desafio._id) && (
          <button type="button" className="botao" onClick={seguinte}>
            Pergunta seguinte
          </button>
        )}
        <Link className="botao secundario" to={voltar.para}>
          {voltar.botao}
        </Link>
      </div>
    </>
  );
}

// Pergunta com as opções. Depois de responder mostra o resultado, que vem sempre da API.
function Pergunta({ desafio }: { desafio: Desafio }) {
  const { dados, responder } = useSessao();
  const { enviar, aEnviar, erro } = useEnvio();
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const [novas, setNovas] = useState<Distincao[]>([]); // distinções ganhas com esta resposta
  const resposta = respostaAo(dados, desafio._id);

  function aoSubmeter(evento: FormEvent) {
    evento.preventDefault();
    if (escolhida === null) return;
    enviar(async () => setNovas(await responder(desafio._id, escolhida)));
  }

  // Classe e etiqueta de cada opção: a correta a verde, a errada que escolheu a vermelho
  function estadoDaOpcao(i: number) {
    if (resposta && i === resposta.desafio.indiceCorreto) return { classe: "certa", etiqueta: "Correta" };
    if (resposta && i === resposta.opcao) return { classe: "errada", etiqueta: "A tua resposta" };
    if (!resposta && i === escolhida) return { classe: "escolhida", etiqueta: "" };
    return { classe: "", etiqueta: "" };
  }

  return (
    <form className="formulario" onSubmit={aoSubmeter}>
      <h1>{desafio.pergunta}</h1>
      <fieldset className="opcoes-desafio" disabled={!!resposta || aEnviar}>
        <legend className="so-leitor">Escolhe uma opção</legend>
        {desafio.opcoes.map((opcao, i) => {
          const { classe, etiqueta } = estadoDaOpcao(i);
          return (
            <label key={opcao} className={`opcao-desafio ${classe}`}>
              <input
                type="radio"
                className="so-leitor"
                name="opcao"
                checked={(resposta ? resposta.opcao : escolhida) === i}
                onChange={() => setEscolhida(i)}
              />
              <span className="letra" aria-hidden="true">
                {LETRAS[i]}
              </span>
              <span className="ocupa">{opcao}</span>
              {etiqueta && <b>{etiqueta}</b>}
            </label>
          );
        })}
      </fieldset>

      {/* Se já havia resposta (409), o erro explica-o e aparece o resultado anterior */}
      <Mensagem tipo={resposta ? "aviso" : "erro"} texto={erro} />

      <div role="status">
        {resposta && (
          <div className="cartao resultado-desafio">
            <b>
              {resposta.correta ? `Certo! Ganhaste ${textoPontuacao(resposta.pontos)}.` : "Quase! Não ganhaste pontos."}
            </b>
            <span className="mut">
              Pontuação total: {textoPontuacao(dados?.pontuacao ?? 0)}. Só a primeira resposta conta.
            </span>
          </div>
        )}
      </div>
      <NovasDistincoes distincoes={novas} />

      {!resposta && (
        <>
          <p className="mut">Só a primeira resposta conta para a pontuação.</p>
          <button type="submit" className="botao" disabled={escolhida === null || aEnviar}>
            {aEnviar ? "A enviar…" : "Submeter resposta"}
          </button>
        </>
      )}
    </form>
  );
}

// Pontuação e lista de todos os desafios (ao lado no PC, por baixo no telemóvel)
function Pontuacao({ desafios, salas }: { desafios: Desafio[]; salas: Sala[] }) {
  const { dados } = useSessao();
  const respondidos = desafios.filter((desafio) => respostaAo(dados, desafio._id)).length;

  return (
    <aside className="guia-desafio-lado" aria-label="A tua pontuação">
      <div className="cartao caixa-pontuacao">
        <span className="mut">Os teus pontos</span>
        <b className="pontos-grandes">{dados?.pontuacao ?? 0}</b>
        <span className="mut">
          {respondidos} de {desafios.length} desafios respondidos
        </span>
        <BarraProgresso percentagem={desafios.length ? (respondidos * 100) / desafios.length : 0} />
      </div>

      <div className="cartao">
        <h2>Desafios da visita</h2>
        <ul className="lista-desafios">
          {desafios.map((desafio) => {
            const resposta = respostaAo(dados, desafio._id);
            const sala = salas.findIndex((s) => s._id === desafio.ponto?.sala);
            return (
              <li key={desafio._id}>
                <Link to={linkDesafiosDoPonto(desafio.ponto?._id ?? "", null)}>
                  <span className="romano" aria-hidden="true">
                    {sala >= 0 && numeroRomano(sala + 1)}
                  </span>
                  <span className="ocupa">{desafio.ponto?.titulo}</span>
                  <span className={resposta?.correta ? "etiqueta ok" : "etiqueta"}>
                    {resposta ? `+${resposta.pontos}` : "Por fazer"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}