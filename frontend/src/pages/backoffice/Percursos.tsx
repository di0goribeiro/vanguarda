import { useEffect, useState } from "react";
import Carregando from "../../components/Carregando";
import Confirmar from "../../components/Confirmar";
import Mensagem from "../../components/Mensagem";
import Paginacao from "../../components/Paginacao";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../hooks/useAuth";
import { useEnvio } from "../../hooks/useEnvio";
import {
  mudarPublicacaoPercurso,
  removerPercurso,
  urlListaPercursos,
  type FiltrosPercursos,
} from "../../api/percursos";
import { GESTOR_OU_ADMIN } from "../../types/user";
import type { ListaPercursos, Percurso } from "../../types/percurso";
import FormPercurso from "./FormPercurso";

// O que está no painel do formulário. A "chave" muda sempre que se abre outro percurso,
// para o React criar um formulário novo (com os campos do percurso certo).
interface Painel {
  chave: number;
  percurso: Percurso | null; // null = novo percurso
}

// Ecrã dos percursos: cartões à esquerda e formulário com a ordem dos pontos à direita (mockup bo-percursos).
// Todos os perfis criam e editam rascunhos; publicar e remover é só para Gestor e Administrador.
// Esconder botões é só para a interface: quem protege é a API.
export default function Percursos() {
  const { user } = useAuth();
  const gestor = !!user && GESTOR_OU_ADMIN.includes(user.perfil);

  const [pesquisa, setPesquisa] = useState(""); // o que está escrito na caixa
  const [filtros, setFiltros] = useState<FiltrosPercursos>({ pagina: 1, pesquisa: "", estado: "" });
  const { dados, erro, aCarregar, recarregar } = useApi<ListaPercursos>(urlListaPercursos(filtros));

  const [painel, setPainel] = useState<Painel>({ chave: 0, percurso: null });
  const [aRemover, setARemover] = useState<Percurso | null>(null);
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

  function abrir(percurso: Percurso | null) {
    setPainel((atual) => ({ chave: atual.chave + 1, percurso }));
  }

  async function publicar(percurso: Percurso) {
    await acao.enviar(async () => {
      await mudarPublicacaoPercurso(percurso._id, !percurso.publicado);
      recarregar();
      return percurso.publicado
        ? `“${percurso.nome}” voltou a rascunho.`
        : `“${percurso.nome}” publicado. Já aparece no guia.`;
    });
  }

  async function confirmarRemocao() {
    if (!aRemover) return;
    const percurso = aRemover;

    await acao.enviar(async () => {
      await removerPercurso(percurso._id);
      // Se o percurso removido estava aberto no formulário, o painel volta a "Novo percurso"
      if (painel.percurso?._id === percurso._id) abrir(null);
      recarregar();
      return `Percurso “${percurso.nome}” removido.`;
    });
    setARemover(null);
  }

  // O Utilizador só edita rascunhos (a API dá 403 num percurso publicado)
  const podeEditar = (percurso: Percurso) => gestor || !percurso.publicado;

  return (
    <section className="pagina">
      <div className="linha entre">
        <h1>Percursos</h1>
        <button type="button" className="botao pequeno" onClick={() => abrir(null)}>
          Novo percurso
        </button>
      </div>

      <Mensagem tipo="erro" texto={acao.erro} />
      <Mensagem tipo="sucesso" texto={acao.sucesso} />

      <div className="lista-grelha">
        <div className="lista-principal percursos-lista">
          <div className="filtros">
            <div className="campo ocupa">
              <label htmlFor="percursos-pesquisa">Pesquisar</label>
              <input
                id="percursos-pesquisa"
                className="entrada"
                type="search"
                placeholder="Nome do percurso"
                maxLength={100}
                value={pesquisa}
                onChange={(e) => setPesquisa(e.target.value)}
              />
            </div>
            <div className="campo">
              <label htmlFor="percursos-estado">Estado</label>
              <select
                id="percursos-estado"
                className="entrada"
                value={filtros.estado}
                onChange={(e) =>
                  setFiltros((atual) => ({ ...atual, estado: e.target.value as FiltrosPercursos["estado"], pagina: 1 }))
                }
              >
                <option value="">Todos</option>
                <option value="true">Publicados</option>
                <option value="false">Rascunhos</option>
              </select>
            </div>
          </div>

          {aRemover && (
            <Confirmar
              titulo={`Remover o percurso “${aRemover.nome}”?`}
              texto="O percurso é apagado de vez (os pontos ficam). Esta ação não pode ser desfeita."
              textoBotao="Sim, remover"
              aEnviar={acao.aEnviar}
              aoConfirmar={confirmarRemocao}
              aoCancelar={() => setARemover(null)}
            />
          )}

          {aCarregar && <Carregando />}
          {erro && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

          {dados && dados.percursos.length === 0 && (
            <p className="mut">
              {filtros.pesquisa || filtros.estado ? "Nenhum percurso encontrado." : "Ainda não há percursos."}
            </p>
          )}

          {dados && dados.percursos.length > 0 && (
            <>
              <ul className="cartoes-percurso" aria-label="Percursos do museu">
                {dados.percursos.map((percurso) => (
                  <li
                    key={percurso._id}
                    className={painel.percurso?._id === percurso._id ? "cartao cartao-percurso aberto" : "cartao cartao-percurso"}
                  >
                    <div className="linha entre">
                      <h2>{percurso.nome}</h2>
                      <span className={percurso.publicado ? "etiqueta ok" : "etiqueta"}>
                        {percurso.publicado ? "Publicado" : "Rascunho"}
                      </span>
                    </div>
                    <span className="mut">
                      {percurso.pontos.length} {percurso.pontos.length === 1 ? "ponto" : "pontos"} · {percurso.duracaoMin} min
                    </span>
                    <div className="acoes">
                      {podeEditar(percurso) && (
                        <button
                          type="button"
                          className="chip"
                          aria-label={`Editar ${percurso.nome}`}
                          onClick={() => abrir(percurso)}
                        >
                          Editar
                        </button>
                      )}
                      {gestor && (
                        <button
                          type="button"
                          className="chip"
                          aria-label={`${percurso.publicado ? "Despublicar" : "Publicar"} ${percurso.nome}`}
                          disabled={acao.aEnviar}
                          onClick={() => publicar(percurso)}
                        >
                          {percurso.publicado ? "Despublicar" : "Publicar"}
                        </button>
                      )}
                      {gestor && (
                        <button
                          type="button"
                          className="chip"
                          aria-label={`Remover ${percurso.nome}`}
                          onClick={() => setARemover(percurso)}
                        >
                          Remover
                        </button>
                      )}
                      {!podeEditar(percurso) && <span className="mut">Só um Gestor edita</span>}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mut">
                {dados.total} {dados.total === 1 ? "percurso" : "percursos"}
              </p>
              <Paginacao
                pagina={dados.pagina}
                totalPaginas={dados.totalPaginas}
                aoMudar={(pagina) => setFiltros((atual) => ({ ...atual, pagina }))}
              />
            </>
          )}
        </div>

        <FormPercurso
          key={painel.chave}
          percurso={painel.percurso}
          focar={painel.chave > 0}
          aoGuardar={recarregar}
          aoFechar={() => abrir(null)}
        />
      </div>
    </section>
  );
}
