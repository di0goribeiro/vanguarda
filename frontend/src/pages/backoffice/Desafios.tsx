import { useEffect, useState } from "react";
import Carregando from "../../components/Carregando";
import Confirmar from "../../components/Confirmar";
import Mensagem from "../../components/Mensagem";
import Paginacao from "../../components/Paginacao";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";
import { useEnvio } from "../../hooks/useEnvio";
import { mudarPublicacaoDesafio, removerDesafio, urlListaDesafios, type FiltrosDesafios } from "../../api/desafios";
import { URL_PONTOS } from "../../api/pontos";
import { GESTOR_OU_ADMIN } from "../../types/user";
import type { ListaPontos } from "../../types/ponto";
import type { Desafio, ListaDesafios } from "../../types/desafio";
import FormDesafio from "./FormDesafio";

// Todos os pontos para as listas "Ponto" (a API dá no máximo 50 por página)
const URL_TODOS_PONTOS = `${URL_PONTOS}?limit=50&sort=titulo`;

// O que está no painel do formulário. A "chave" muda sempre que se abre outro desafio,
// para o React criar um formulário novo (com os campos do desafio certo).
interface Painel {
  chave: number;
  desafio: Desafio | null; // null = novo desafio
}

// Ecrã dos desafios: lista à esquerda e formulário à direita.
// Todos os perfis criam e editam rascunhos; publicar e remover é só para Gestor e Administrador.
// Esconder botões é só para a interface: quem protege é a API .
export default function Desafios() {
  const { user } = useAuth();
  const gestor = !!user && GESTOR_OU_ADMIN.includes(user.perfil);

  const [pesquisa, setPesquisa] = useState(""); // o que está escrito na caixa
  const [filtros, setFiltros] = useState<FiltrosDesafios>({
    pagina: 1,
    pesquisa: "",
    ponto: "",
    estado: "",
    ordem: "pergunta",
  });
  const { dados, erro, aCarregar, recarregar } = useApi<ListaDesafios>(urlListaDesafios(filtros));
  const pontos = useApi<ListaPontos>(URL_TODOS_PONTOS);

  const [painel, setPainel] = useState<Painel>({ chave: 0, desafio: null });
  const [aRemover, setARemover] = useState<Desafio | null>(null);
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
  function mudarFiltro(campo: "ponto" | "estado" | "ordem", valor: string) {
    setFiltros((atual) => ({ ...atual, [campo]: valor, pagina: 1 }));
  }

  function abrir(desafio: Desafio | null) {
    setPainel((atual) => ({ chave: atual.chave + 1, desafio }));
  }

  async function publicar(desafio: Desafio) {
    await acao.enviar(async () => {
      await mudarPublicacaoDesafio(desafio._id, !desafio.publicado);
      recarregar();
      return desafio.publicado ? "O desafio voltou a rascunho." : "Desafio publicado. Já aparece no guia.";
    });
  }

  async function confirmarRemocao() {
    if (!aRemover) return;
    const desafio = aRemover;

    await acao.enviar(async () => {
      await removerDesafio(desafio._id);
      // Se o desafio removido estava aberto no formulário, o painel volta a "Novo desafio"
      if (painel.desafio?._id === desafio._id) abrir(null);
      recarregar();
      return "Desafio removido.";
    });
    setARemover(null);
  }

  // O Utilizador só edita rascunhos (a API dá 403 num desafio publicado)
  const podeEditar = (desafio: Desafio) => gestor || !desafio.publicado;
  const listaPontos = pontos.dados?.pontos ?? [];

  return (
    <section className="pagina">
      <div className="linha entre">
        <h1>Desafios</h1>
        <button type="button" className="botao pequeno" onClick={() => abrir(null)}>
          Novo desafio
        </button>
      </div>

      <Mensagem tipo="erro" texto={acao.erro} />
      <Mensagem tipo="sucesso" texto={acao.sucesso} />

      <div className="lista-grelha">
        <div className="lista-principal">
          <div className="filtros">
            <div className="campo ocupa">
              <label htmlFor="desafios-pesquisa">Pesquisar</label>
              <input
                id="desafios-pesquisa"
                className="entrada"
                type="search"
                placeholder="Parte da pergunta"
                maxLength={100}
                value={pesquisa}
                onChange={(e) => setPesquisa(e.target.value)}
              />
            </div>
            <div className="campo">
              <label htmlFor="desafios-ponto">Ponto</label>
              <select
                id="desafios-ponto"
                className="entrada"
                value={filtros.ponto}
                onChange={(e) => mudarFiltro("ponto", e.target.value)}
              >
                <option value="">Todos</option>
                {listaPontos.map((ponto) => (
                  <option key={ponto._id} value={ponto._id}>
                    {ponto.titulo}
                  </option>
                ))}
              </select>
            </div>
            <div className="campo">
              <label htmlFor="desafios-estado">Estado</label>
              <select
                id="desafios-estado"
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
              <label htmlFor="desafios-ordem">Ordenar por</label>
              <select
                id="desafios-ordem"
                className="entrada"
                value={filtros.ordem}
                onChange={(e) => mudarFiltro("ordem", e.target.value)}
              >
                <option value="pergunta">Pergunta (A-Z)</option>
                <option value="-pontuacao">Mais pontos</option>
                <option value="pontuacao">Menos pontos</option>
                <option value="-updatedAt">Alterados recentemente</option>
              </select>
            </div>
          </div>

          {aRemover && (
            <Confirmar
              titulo="Remover este desafio?"
              texto={`“${aRemover.pergunta}” é apagado de vez. Esta ação não pode ser desfeita.`}
              textoBotao="Sim, remover"
              aEnviar={acao.aEnviar}
              aoConfirmar={confirmarRemocao}
              aoCancelar={() => setARemover(null)}
            />
          )}

          {aCarregar && <Carregando />}
          {erro && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

          {dados && dados.desafios.length === 0 && (
            <p className="mut">
              {filtros.pesquisa || filtros.ponto || filtros.estado ? "Nenhum desafio encontrado." : "Ainda não há desafios."}
            </p>
          )}

          {dados && dados.desafios.length > 0 && (
            <>
              <div className="tabela-caixa">
                <table className="tabela">
                  <caption className="so-leitor">Desafios do museu</caption>
                  <thead>
                    <tr>
                      <th scope="col">Pergunta</th>
                      <th scope="col">Ponto</th>
                      <th scope="col">Pontos</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.desafios.map((desafio) => (
                      <tr key={desafio._id} className={painel.desafio?._id === desafio._id ? "aberta" : undefined}>
                        <td>{desafio.pergunta}</td>
                        <td>{desafio.ponto?.titulo ?? "—"}</td>
                        <td>{desafio.pontuacao}</td>
                        <td>
                          <span className={desafio.publicado ? "etiqueta ok" : "etiqueta"}>
                            {desafio.publicado ? "Publicado" : "Rascunho"}
                          </span>
                        </td>
                        <td>
                          <div className="acoes">
                            {podeEditar(desafio) && (
                              <button
                                type="button"
                                className="chip"
                                aria-label={`Editar desafio: ${desafio.pergunta}`}
                                onClick={() => abrir(desafio)}
                              >
                                Editar
                              </button>
                            )}
                            {gestor && (
                              <button
                                type="button"
                                className="chip"
                                aria-label={`${desafio.publicado ? "Despublicar" : "Publicar"} desafio: ${desafio.pergunta}`}
                                disabled={acao.aEnviar}
                                onClick={() => publicar(desafio)}
                              >
                                {desafio.publicado ? "Despublicar" : "Publicar"}
                              </button>
                            )}
                            {gestor && (
                              <button
                                type="button"
                                className="chip"
                                aria-label={`Remover desafio: ${desafio.pergunta}`}
                                onClick={() => setARemover(desafio)}
                              >
                                Remover
                              </button>
                            )}
                            {!podeEditar(desafio) && <span className="mut">Só um Gestor edita</span>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mut">
                {dados.total} {dados.total === 1 ? "desafio" : "desafios"}
              </p>
              <Paginacao
                pagina={dados.pagina}
                totalPaginas={dados.totalPaginas}
                aoMudar={(pagina) => setFiltros((atual) => ({ ...atual, pagina }))}
              />
            </>
          )}
        </div>

        <FormDesafio
          key={painel.chave}
          desafio={painel.desafio}
          pontos={listaPontos}
          aCarregarPontos={pontos.aCarregar}
          focar={painel.chave > 0}
          aoGuardar={recarregar}
          aoFechar={() => abrir(null)}
        />
      </div>
    </section>
  );
}