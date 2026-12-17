import { useEffect, useState } from "react";
import Carregando from "../../components/Carregando";
import Confirmar from "../../components/Confirmar";
import Mensagem from "../../components/Mensagem";
import Paginacao from "../../components/Paginacao";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";
import { useEnvio } from "../../hooks/useEnvio";
import { mudarPublicacaoSala, removerSala, urlListaSalas, type FiltrosSalas } from "../../api/salas";
import { GESTOR_OU_ADMIN } from "../../types/user";
import { nomePiso, type ListaSalas, type Sala } from "../../types/sala";
import FormSala from "./FormSala";

// O que está no painel do formulário. A "chave" muda sempre que se abre outra sala,
// para o React criar um formulário novo (com os campos da sala certa).
interface Painel {
  chave: number;
  sala: Sala | null; // null = nova sala
}

// Ecrã das salas: lista com pesquisa à esquerda e formulário à direita (mockup bo-salas).
// Todos os perfis criam e editam rascunhos; publicar e remover é só para Gestor e Administrador.
// Esconder botões é só para a interface: quem protege é a API (RNF02).
export default function Salas() {
  const { user } = useAuth();
  const gestor = !!user && GESTOR_OU_ADMIN.includes(user.perfil);

  const [pesquisa, setPesquisa] = useState(""); // o que está escrito na caixa
  const [filtros, setFiltros] = useState<FiltrosSalas>({ pagina: 1, pesquisa: "", estado: "", ordem: "piso" });
  const { dados, erro, aCarregar, recarregar } = useApi<ListaSalas>(urlListaSalas(filtros));

  const [painel, setPainel] = useState<Painel>({ chave: 0, sala: null });
  const [aRemover, setARemover] = useState<Sala | null>(null);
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
  function mudarFiltro(campo: "estado" | "ordem", valor: string) {
    setFiltros((atual) => ({ ...atual, [campo]: valor, pagina: 1 }));
  }

  function abrir(sala: Sala | null) {
    setPainel((atual) => ({ chave: atual.chave + 1, sala }));
  }

  async function publicar(sala: Sala) {
    await acao.enviar(async () => {
      await mudarPublicacaoSala(sala._id, !sala.publicado);
      recarregar();
      return sala.publicado ? `“${sala.nome}” voltou a rascunho.` : `“${sala.nome}” publicada. Já aparece no guia.`;
    });
  }

  async function confirmarRemocao() {
    if (!aRemover) return;
    const sala = aRemover;

    await acao.enviar(async () => {
      await removerSala(sala._id);
      // Se a sala removida estava aberta no formulário, o painel volta a "Nova sala"
      if (painel.sala?._id === sala._id) abrir(null);
      recarregar();
      return `Sala “${sala.nome}” removida.`;
    });
    // Fecha a caixa. Se a API recusou (ex.: 409, a sala tem pontos), aparece o erro no topo.
    setARemover(null);
  }

  // O Utilizador só edita rascunhos (a API dá 403 numa sala publicada)
  const podeEditar = (sala: Sala) => gestor || !sala.publicado;

  return (
    <section className="pagina">
      <div className="linha entre">
        <h1>Salas</h1>
        <button type="button" className="botao pequeno" onClick={() => abrir(null)}>
          Nova sala
        </button>
      </div>

      <Mensagem tipo="erro" texto={acao.erro} />
      <Mensagem tipo="sucesso" texto={acao.sucesso} />

      <div className="lista-grelha">
        <div className="lista-principal">
          <div className="filtros">
            <div className="campo ocupa">
              <label htmlFor="salas-pesquisa">Pesquisar</label>
              <input
                id="salas-pesquisa"
                className="entrada"
                type="search"
                placeholder="Nome da sala"
                maxLength={100}
                value={pesquisa}
                onChange={(e) => setPesquisa(e.target.value)}
              />
            </div>
            <div className="campo">
              <label htmlFor="salas-estado">Estado</label>
              <select
                id="salas-estado"
                className="entrada"
                value={filtros.estado}
                onChange={(e) => mudarFiltro("estado", e.target.value)}
              >
                <option value="">Todas</option>
                <option value="true">Publicadas</option>
                <option value="false">Rascunhos</option>
              </select>
            </div>
            <div className="campo">
              <label htmlFor="salas-ordem">Ordenar por</label>
              <select
                id="salas-ordem"
                className="entrada"
                value={filtros.ordem}
                onChange={(e) => mudarFiltro("ordem", e.target.value)}
              >
                <option value="piso">Piso</option>
                <option value="nome">Nome (A-Z)</option>
                <option value="-nome">Nome (Z-A)</option>
                <option value="-updatedAt">Alteradas recentemente</option>
              </select>
            </div>
          </div>

          {aRemover && (
            <Confirmar
              titulo={`Remover a sala “${aRemover.nome}”?`}
              texto="A sala é apagada de vez. Esta ação não pode ser desfeita."
              textoBotao="Sim, remover"
              aEnviar={acao.aEnviar}
              aoConfirmar={confirmarRemocao}
              aoCancelar={() => setARemover(null)}
            />
          )}

          {aCarregar && <Carregando />}
          {erro && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

          {dados && dados.salas.length === 0 && (
            <p className="mut">{filtros.pesquisa || filtros.estado ? "Nenhuma sala encontrada." : "Ainda não há salas."}</p>
          )}

          {dados && dados.salas.length > 0 && (
            <>
              <div className="tabela-caixa">
                <table className="tabela">
                  <caption className="so-leitor">Salas do museu</caption>
                  <thead>
                    <tr>
                      <th scope="col">Nome</th>
                      <th scope="col">Piso</th>
                      <th scope="col">Pontos</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.salas.map((sala) => (
                      <tr key={sala._id}>
                        <td>{sala.nome}</td>
                        <td>{nomePiso(sala.piso)}</td>
                        <td>{sala.totalPontos ?? 0}</td>
                        <td>
                          <span className={sala.publicado ? "etiqueta ok" : "etiqueta"}>
                            {sala.publicado ? "Publicada" : "Rascunho"}
                          </span>
                        </td>
                        <td>
                          <div className="acoes">
                            {podeEditar(sala) && (
                              <button
                                type="button"
                                className="chip"
                                aria-label={`Editar ${sala.nome}`}
                                onClick={() => abrir(sala)}
                              >
                                Editar
                              </button>
                            )}
                            {gestor && (
                              <button
                                type="button"
                                className="chip"
                                aria-label={`${sala.publicado ? "Despublicar" : "Publicar"} ${sala.nome}`}
                                disabled={acao.aEnviar}
                                onClick={() => publicar(sala)}
                              >
                                {sala.publicado ? "Despublicar" : "Publicar"}
                              </button>
                            )}
                            {gestor && (
                              <button
                                type="button"
                                className="chip"
                                aria-label={`Remover ${sala.nome}`}
                                disabled={(sala.totalPontos ?? 0) > 0}
                                title={(sala.totalPontos ?? 0) > 0 ? "Tem pontos associados" : undefined}
                                onClick={() => setARemover(sala)}
                              >
                                Remover
                              </button>
                            )}
                            {!podeEditar(sala) && <span className="mut">Só um Gestor edita</span>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mut">
                {dados.total} {dados.total === 1 ? "sala" : "salas"}
                {gestor && " · Só é possível remover salas sem pontos."}
              </p>
              <Paginacao
                pagina={dados.pagina}
                totalPaginas={dados.totalPaginas}
                aoMudar={(pagina) => setFiltros((atual) => ({ ...atual, pagina }))}
              />
            </>
          )}
        </div>

        <FormSala
          key={painel.chave}
          sala={painel.sala}
          focar={painel.chave > 0}
          aoGuardar={recarregar}
          aoFechar={() => abrir(null)}
        />
      </div>
    </section>
  );
}