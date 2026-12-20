import { useId, useState } from "react";
import { Link, useParams } from "react-router";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import PaginaPonto from "../../components/PaginaPonto";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";
import { useEnvio } from "../../hooks/useEnvio";
import { guardarLayout, publicarLayout, urlLayout, urlPonto } from "../../api/pontos";
import { GESTOR_OU_ADMIN } from "../../types/user";
import {
  MODELOS,
  NOMES_MODELOS,
  NOMES_SECCOES,
  temConteudo,
  type Layout,
  type Modelo,
  type Ponto,
  type RespostaLayout,
} from "../../types/ponto";

// Página /backoffice/pontos/:id/layout
export default function LayoutPonto() {
  const { id = "" } = useParams();
  return <CarregarLayout key={id} id={id} />;
}

// Lê o ponto e os layouts da API e só depois abre o editor
function CarregarLayout({ id }: { id: string }) {
  const ponto = useApi<{ ponto: Ponto }>(urlPonto(id));
  const layouts = useApi<RespostaLayout>(urlLayout(id));

  if (ponto.aCarregar || layouts.aCarregar) return <Carregando />;

  if (!ponto.dados || !layouts.dados) {
    const naoExiste = ponto.status === 404 || layouts.status === 404;
    return (
      <section className="pagina">
        <Link className="voltar" to="/backoffice/pontos">
          ← Pontos de interesse
        </Link>
        <h1>Layout da página</h1>
        {naoExiste ? (
          <Mensagem tipo="erro" texto="Este ponto não existe ou foi removido." />
        ) : (
          <Mensagem
            tipo="erro"
            texto={ponto.erro || layouts.erro}
            aoTentarOutraVez={() => {
              ponto.recarregar();
              layouts.recarregar();
            }}
          />
        )}
      </section>
    );
  }

  return <EditorLayout ponto={ponto.dados.ponto} inicial={layouts.dados} />;
}

interface Props {
  ponto: Ponto;
  inicial: RespostaLayout;
}

// Ecrã do layout: modelo, ordem e visibilidade das secções e pré-visualização.
// Guardar muda só o rascunho. O visitante só vê o layout depois de um Gestor o publicar.
// Esconder o botão Publicar é só para a interface: quem protege é a API.
function EditorLayout({ ponto, inicial }: Props) {
  const { user } = useAuth();
  const gestor = !!user && GESTOR_OU_ADMIN.includes(user.perfil);
  const idModelo = useId();
  const idSeccoes = useId();
  const idPrevia = useId();

  // Layout em edição (a pré-visualização mostra-o logo, mesmo antes de guardar)
  const [layout, setLayout] = useState<Layout>(inicial.layoutRascunho);
  // Última resposta da API: rascunho guardado, publicado e se há diferenças
  const [gravado, setGravado] = useState(inicial);
  const [ecra, setEcra] = useState<"telemovel" | "pc">("telemovel");
  const { enviar, aEnviar, erro, sucesso } = useEnvio();

  // Alterações feitas aqui que ainda não foram para a API
  const porGuardar = JSON.stringify(layout) !== JSON.stringify(gravado.layoutRascunho);
  const urlEditar = `/backoffice/pontos/${encodeURIComponent(ponto._id)}`;

  function mudarModelo(modelo: Modelo) {
    setLayout((atual) => ({ ...atual, modelo }));
  }

  // Troca a secção com a de cima (-1) ou a de baixo (+1)
  function mover(indice: number, direcao: -1 | 1) {
    setLayout((atual) => {
      const seccoes = [...atual.seccoes];
      const outro = indice + direcao;
      [seccoes[indice], seccoes[outro]] = [seccoes[outro], seccoes[indice]];
      return { ...atual, seccoes };
    });
  }

  function mudarVisivel(indice: number, visivel: boolean) {
    setLayout((atual) => ({
      ...atual,
      seccoes: atual.seccoes.map((seccao, i) => (i === indice ? { ...seccao, visivel } : seccao)),
    }));
  }

  async function guardar() {
    await enviar(async () => {
      const resposta = await guardarLayout(ponto._id, layout);
      setGravado(resposta);
      setLayout(resposta.layoutRascunho);
      return gestor
        ? "Rascunho guardado. O guia só muda quando publicares o layout."
        : "Rascunho guardado. O guia só muda quando um Gestor publicar o layout.";
    });
  }

  // Só Gestor e Administrador. Se houver alterações por guardar, guarda-as primeiro.
  async function publicar() {
    await enviar(async () => {
      if (porGuardar) {
        const guardado = await guardarLayout(ponto._id, layout);
        setGravado(guardado);
        setLayout(guardado.layoutRascunho);
      }
      const resposta = await publicarLayout(ponto._id);
      setGravado(resposta);
      return "Layout publicado. O visitante já vê a página assim.";
    });
  }

  return (
    <section className="pagina">
      <Link className="voltar" to={urlEditar}>
        ← {ponto.titulo}
      </Link>

      <div className="linha entre">
        <h1>Layout da página</h1>
        <div className="linha">
          {porGuardar ? (
            <span className="etiqueta por-publicar">Alterações por guardar</span>
          ) : gravado.porPublicar ? (
            <span className="etiqueta por-publicar">Rascunho por publicar</span>
          ) : (
            <span className="etiqueta ok">Publicado</span>
          )}
          <button type="button" className="chip" disabled={!porGuardar || aEnviar} onClick={guardar}>
            Guardar rascunho
          </button>
          {gestor && (
            <button
              type="button"
              className="botao pequeno"
              disabled={(!porGuardar && !gravado.porPublicar) || aEnviar}
              onClick={publicar}
            >
              {aEnviar ? "A enviar…" : "Publicar layout"}
            </button>
          )}
        </div>
      </div>

      {!gestor && <p className="mut">Podes guardar o rascunho. Um Gestor ou Administrador publica o layout.</p>}
      <Mensagem tipo="erro" texto={erro} />
      <Mensagem tipo="sucesso" texto={sucesso} />

      <div className="layout-grelha">
        <div className="layout-opcoes">
          <fieldset className="cartao formulario">
            <legend id={idModelo}>Modelo</legend>
            {MODELOS.map((modelo) => (
              <label key={modelo} className="opcao">
                <input
                  type="radio"
                  name={idModelo}
                  value={modelo}
                  checked={layout.modelo === modelo}
                  onChange={() => mudarModelo(modelo)}
                />
                {NOMES_MODELOS[modelo]}
              </label>
            ))}
          </fieldset>

          <section className="cartao formulario" aria-labelledby={idSeccoes}>
            <h2 id={idSeccoes}>Secções (ordem e visibilidade)</h2>
            <ol className="lista-ordem" aria-labelledby={idSeccoes}>
              {layout.seccoes.map((seccao, indice) => {
                const nome = NOMES_SECCOES[seccao.tipo];
                return (
                  <li key={seccao.tipo} className="item-ordem">
                    <span className="seccao-nome">
                      {indice + 1}. {nome}
                      {!temConteudo(ponto, seccao.tipo) && <span className="mut"> · sem conteúdo</span>}
                    </span>
                    <button
                      type="button"
                      className="botao-icone"
                      aria-label={`Subir ${nome}`}
                      disabled={indice === 0}
                      onClick={() => mover(indice, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="botao-icone"
                      aria-label={`Descer ${nome}`}
                      disabled={indice === layout.seccoes.length - 1}
                      onClick={() => mover(indice, 1)}
                    >
                      ↓
                    </button>
                    {seccao.tipo === "descricao" ? (
                      // A descrição não se pode ocultar (a API recusa)
                      <span className="mut visivel">Fixa</span>
                    ) : (
                      <label className="opcao visivel">
                        <input
                          type="checkbox"
                          role="switch"
                          aria-label={`Mostrar ${nome}`}
                          checked={seccao.visivel}
                          onChange={(e) => mudarVisivel(indice, e.target.checked)}
                        />
                        <span aria-hidden="true">{seccao.visivel ? "Visível" : "Oculta"}</span>
                      </label>
                    )}
                  </li>
                );
              })}
            </ol>
            <p className="mut">Uma secção sem conteúdo não aparece no guia, mesmo que esteja visível.</p>
          </section>
        </div>

        <section className="cartao layout-previa" aria-labelledby={idPrevia}>
          <div className="linha entre">
            <h2 id={idPrevia}>Pré-visualização</h2>
            <div className="linha" role="group" aria-label="Tamanho do ecrã">
              <button
                type="button"
                className={ecra === "telemovel" ? "chip ativo" : "chip"}
                aria-pressed={ecra === "telemovel"}
                onClick={() => setEcra("telemovel")}
              >
                Telemóvel
              </button>
              <button
                type="button"
                className={ecra === "pc" ? "chip ativo" : "chip"}
                aria-pressed={ecra === "pc"}
                onClick={() => setEcra("pc")}
              >
                PC
              </button>
            </div>
          </div>
          <p className="mut">
            {porGuardar || gravado.porPublicar
              ? "Mostra o rascunho. O visitante ainda vê o layout publicado."
              : "É assim que o visitante vê a página."}
          </p>
          {/* A moldura do PC é larga: em ecrãs pequenos desliza para o lado */}
          <div className="previa-caixa">
            <div className={`previa ${ecra}`}>
              <PaginaPonto ponto={ponto} layout={layout} />
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}