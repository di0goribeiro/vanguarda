import { useEffect, useState } from "react";
import { Link } from "react-router";
import Carregando from "../../components/Carregando";
import Confirmar from "../../components/Confirmar";
import Mensagem from "../../components/Mensagem";
import Paginacao from "../../components/Paginacao";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";
import { useEnvio } from "../../hooks/useEnvio";
import { mudarPublicacaoPonto, removerPonto, urlListaPontos, urlQrCode, type FiltrosPontos } from "../../api/pontos";
import { URL_SALAS } from "../../api/salas";
import { GESTOR_OU_ADMIN } from "../../types/user";
import { CATEGORIAS, NOMES_CATEGORIAS, type ListaPontos, type Ponto } from "../../types/ponto";
import type { ListaSalas } from "../../types/sala";

const FILTROS_INICIAIS: FiltrosPontos = { pagina: 1, pesquisa: "", sala: "", categoria: "", estado: "", ordem: "titulo" };

// Ecrã da lista de pontos de interesse: pesquisa, filtros por sala,
// categoria e estado, ordenação, paginação, QR Code para descarregar e ações.
// O formulário de editar é a T32 (/backoffice/pontos/:id).
// Esconder botões é só para a interface: quem protege é a API.
export default function Pontos() {
  const { user } = useAuth();
  const gestor = !!user && GESTOR_OU_ADMIN.includes(user.perfil);

  const [pesquisa, setPesquisa] = useState(""); // o que está escrito na caixa
  const [filtros, setFiltros] = useState<FiltrosPontos>(FILTROS_INICIAIS);
  const { dados, erro, aCarregar, recarregar } = useApi<ListaPontos>(urlListaPontos(filtros));

  // Salas para o filtro "Sala" (50 é o máximo da API por página)
  const salas = useApi<ListaSalas>(`${URL_SALAS}?limit=50&sort=piso`);

  const [aRemover, setARemover] = useState<Ponto | null>(null);
  const acao = useEnvio(); // publicar e remover

  // Só pesquisa 300 ms depois de parar de escrever (menos pedidos à API)
  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltros((atual) =>
        atual.pesquisa === pesquisa.trim() ? atual : { ...atual, pesquisa: pesquisa.trim(), pagina: 1 },
      );
    }, 300);
    return () => clearTimeout(espera);
  }, [pesquisa]);

  // Muda um filtro e volta à página 1
  function mudarFiltro(campo: "sala" | "categoria" | "estado" | "ordem", valor: string) {
    setFiltros((atual) => ({ ...atual, [campo]: valor, pagina: 1 }));
  }

  function limparFiltros() {
    setPesquisa("");
    setFiltros(FILTROS_INICIAIS);
  }

  async function publicar(ponto: Ponto) {
    await acao.enviar(async () => {
      await mudarPublicacaoPonto(ponto._id, !ponto.publicado);
      recarregar();
      return ponto.publicado ? `“${ponto.titulo}” voltou a rascunho.` : `“${ponto.titulo}” publicado.`;
    });
  }

  async function confirmarRemocao() {
    if (!aRemover) return;
    const ponto = aRemover;

    await acao.enviar(async () => {
      await removerPonto(ponto._id);
      recarregar();
      return `Ponto “${ponto.titulo}” removido.`;
    });
    setARemover(null);
  }

  // O Utilizador só edita rascunhos (a API dá 403 num ponto publicado)
  const podeEditar = (ponto: Ponto) => gestor || !ponto.publicado;

  const temFiltros = filtros.pesquisa || filtros.sala || filtros.categoria || filtros.estado;

  return (
    <section className="pagina">
      <div className="linha entre">
        <h1>Pontos de interesse</h1>
        <Link to="/backoffice/pontos/novo" className="botao pequeno">
          Novo ponto
        </Link>
      </div>

      <Mensagem tipo="erro" texto={acao.erro} />
      <Mensagem tipo="sucesso" texto={acao.sucesso} />

      <div className="filtros">
        <div className="campo ocupa">
          <label htmlFor="pontos-pesquisa">Pesquisar</label>
          <input
            id="pontos-pesquisa"
            className="entrada"
            type="search"
            placeholder="Palavra do título ou da descrição"
            maxLength={100}
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="pontos-sala">Sala</label>
          <select
            id="pontos-sala"
            className="entrada"
            value={filtros.sala}
            onChange={(e) => mudarFiltro("sala", e.target.value)}
          >
            <option value="">Todas</option>
            {salas.dados?.salas.map((sala) => (
              <option key={sala._id} value={sala._id}>
                {sala.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="pontos-categoria">Categoria</label>
          <select
            id="pontos-categoria"
            className="entrada"
            value={filtros.categoria}
            onChange={(e) => mudarFiltro("categoria", e.target.value)}
          >
            <option value="">Todas</option>
            {CATEGORIAS.map((categoria) => (
              <option key={categoria} value={categoria}>
                {NOMES_CATEGORIAS[categoria]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="pontos-estado">Estado</label>
          <select
            id="pontos-estado"
            className="entrada"
            value={filtros.estado}
            onChange={(e) => mudarFiltro("estado", e.target.value)}
          >
            <option value="">Todos</option>
            <option value="true">Publicados</option>
            <option value="false">Rascunhos</option>
          </select>
        </div>
        <div className="campo">
          <label htmlFor="pontos-ordem">Ordenar por</label>
          <select
            id="pontos-ordem"
            className="entrada"
            value={filtros.ordem}
            onChange={(e) => mudarFiltro("ordem", e.target.value)}
          >
            <option value="titulo">Título (A-Z)</option>
            <option value="-titulo">Título (Z-A)</option>
            <option value="categoria">Categoria</option>
            <option value="-updatedAt">Alterados recentemente</option>
            <option value="-createdAt">Criados recentemente</option>
          </select>
        </div>
      </div>
      {salas.erro && <Mensagem tipo="aviso" texto="Não foi possível carregar as salas para o filtro." />}

      {aRemover && (
        <Confirmar
          titulo={`Remover o ponto “${aRemover.titulo}”?`}
          texto="O ponto é apagado de vez e o QR Code impresso deixa de funcionar. Esta ação não pode ser desfeita."
          textoBotao="Sim, remover"
          aEnviar={acao.aEnviar}
          aoConfirmar={confirmarRemocao}
          aoCancelar={() => setARemover(null)}
        />
      )}

      {aCarregar && <Carregando />}
      {erro && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

      {dados && dados.pontos.length === 0 && (
        <div className="linha">
          <p className="mut">{temFiltros ? "Nenhum ponto encontrado." : "Ainda não há pontos."}</p>
          {temFiltros && (
            <button type="button" className="chip" onClick={limparFiltros}>
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {dados && dados.pontos.length > 0 && (
        <>
          <div className="tabela-caixa">
            <table className="tabela">
              <caption className="so-leitor">Pontos de interesse</caption>
              <thead>
                <tr>
                  <th scope="col">Imagem</th>
                  <th scope="col">Título</th>
                  <th scope="col">Sala</th>
                  <th scope="col">Categoria</th>
                  <th scope="col">Estado</th>
                  <th scope="col">QR Code</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {dados.pontos.map((ponto) => (
                  <tr key={ponto._id}>
                    <td>
                      {ponto.imagem?.url ? (
                        <img className="miniatura" src={ponto.imagem.url} alt="" loading="lazy" />
                      ) : (
                        <span className="miniatura vazia" aria-label="Sem imagem" role="img" />
                      )}
                    </td>
                    <td>{ponto.titulo}</td>
                    <td>{ponto.sala?.nome ?? "—"}</td>
                    <td>{NOMES_CATEGORIAS[ponto.categoria] ?? ponto.categoria}</td>
                    <td>
                      <span className={ponto.publicado ? "etiqueta ok" : "etiqueta"}>
                        {ponto.publicado ? "Publicado" : "Rascunho"}
                      </span>
                    </td>
                    <td>
                      <a
                        className="chip"
                        href={urlQrCode(ponto._id)}
                        download
                        aria-label={`Descarregar QR Code de ${ponto.titulo}`}
                      >
                        Descarregar
                      </a>
                    </td>
                    <td>
                      <div className="acoes">
                        {podeEditar(ponto) && (
                          <Link
                            className="chip"
                            to={`/backoffice/pontos/${encodeURIComponent(ponto._id)}`}
                            aria-label={`Editar ${ponto.titulo}`}
                          >
                            Editar
                          </Link>
                        )}
                        {gestor && (
                          <button
                            type="button"
                            className="chip"
                            aria-label={`${ponto.publicado ? "Despublicar" : "Publicar"} ${ponto.titulo}`}
                            disabled={acao.aEnviar}
                            onClick={() => publicar(ponto)}
                          >
                            {ponto.publicado ? "Despublicar" : "Publicar"}
                          </button>
                        )}
                        {gestor && (
                          <button
                            type="button"
                            className="chip"
                            aria-label={`Remover ${ponto.titulo}`}
                            onClick={() => setARemover(ponto)}
                          >
                            Remover
                          </button>
                        )}
                        {!podeEditar(ponto) && <span className="mut">Só um Gestor edita</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mut">
            A mostrar {(dados.pagina - 1) * dados.limite + 1}–{(dados.pagina - 1) * dados.limite + dados.pontos.length} de{" "}
            {dados.total} {dados.total === 1 ? "ponto" : "pontos"}
          </p>
          <Paginacao
            pagina={dados.pagina}
            totalPaginas={dados.totalPaginas}
            aoMudar={(pagina) => setFiltros((atual) => ({ ...atual, pagina }))}
          />
        </>
      )}
    </section>
  );
}