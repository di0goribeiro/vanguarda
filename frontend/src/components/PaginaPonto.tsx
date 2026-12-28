import { Fragment, useState, type ReactNode } from "react";
import { NOMES_CATEGORIAS, NOMES_SECCOES, temConteudo, type Layout, type Ponto, type TipoSeccao } from "../types/ponto";

interface Props {
  ponto: Ponto;
  layout: Layout;
  acoes?: ReactNode; // botões do guia, a seguir à descrição (a pré-visualização não os tem)
}

// Página do ponto de interesse com um layout.
// É usada na pré-visualização do backoffice e no guia : assim as duas são iguais.
export default function PaginaPonto({ ponto, layout, acoes }: Props) {
  const [imagemFalhou, setImagemFalhou] = useState(false); // ficheiro da imagem não existe

  // Só as secções visíveis e com conteúdo, pela ordem do layout
  const seccoes = layout.seccoes.filter((s) => s.visivel && temConteudo(ponto, s.tipo)).map((s) => s.tipo);

  return (
    <div className="ponto-caixa">
      <article className={`ponto-pagina ${layout.modelo}`}>
        {ponto.imagem?.url && !imagemFalhou && (
          <figure className="ponto-imagem">
            <img src={ponto.imagem.url} alt={`Imagem de ${ponto.titulo}`} fetchPriority="high" onError={() => setImagemFalhou(true)} />
            {ponto.imagem.creditos && <figcaption>Fonte: {ponto.imagem.creditos}</figcaption>}
          </figure>
        )}

        <header className="ponto-cabecalho">
          <div className="linha">
            <span className="etiqueta">{NOMES_CATEGORIAS[ponto.categoria]}</span>
            {ponto.sala && <span className="etiqueta">{ponto.sala.nome}</span>}
          </div>
          <h1>{ponto.titulo}</h1>
        </header>

        <div className="ponto-seccoes">
          {seccoes.map((tipo) => (
            <Fragment key={tipo}>
            <Seccao key={tipo} tipo={tipo} ponto={ponto} />
            {tipo === "descricao" && acoes}
            </Fragment>
          ))}
        </div>
      </article>
    </div>
  );
}

// Conteúdo de uma secção
function Seccao({ tipo, ponto }: { tipo: TipoSeccao; ponto: Ponto }) {
  const [galeriaComErro, setGaleriaComErro] = useState<string[]>([]); // links da galeria que não carregaram

  if (tipo === "descricao") {
    return (
      <section className="ponto-seccao">
        <h2 className="so-leitor">{NOMES_SECCOES.descricao}</h2>
        <p className="ponto-descricao">{ponto.descricao}</p>
      </section>
    );
  }

  if (tipo === "galeria") {
    return (
      <section className="ponto-seccao">
        <h2>{NOMES_SECCOES.galeria}</h2>
        <ul className="ponto-galeria">
          {(ponto.galeria ?? [])
            .filter((imagem) => !galeriaComErro.includes(imagem.url)) // as que falharam ficam escondidas
            .map((imagem, i) => (
              <li key={imagem.url}>
                <figure>
                  <img
                    src={imagem.url}
                    alt={`${ponto.titulo}, imagem ${i + 1} da galeria`}
                    loading="lazy"
                    onError={() => setGaleriaComErro((atuais) => [...atuais, imagem.url])}
                  />
                  <figcaption>{imagem.creditos}</figcaption>
                </figure>
              </li>
            ))}
        </ul>
      </section>
    );
  }

  if (tipo === "video") {
    return (
      <section className="ponto-seccao">
        <h2>{NOMES_SECCOES.video}</h2>
        {/* Abre o YouTube noutro separador. noreferrer: o site não sabe de onde veio. */}
        <a className="cartao ponto-ligacao" href={ponto.videoUrl} target="_blank" rel="noopener noreferrer">
          Ver vídeo no YouTube
        </a>
      </section>
    );
  }

  return (
    <section className="ponto-seccao">
      <h2>{NOMES_SECCOES.documentos}</h2>
      <ul className="ponto-documentos">
        {(ponto.documentos ?? []).map((documento) => (
          <li key={documento.url}>
            <a className="cartao ponto-ligacao" href={documento.url}>
              {documento.nome} (PDF)
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}