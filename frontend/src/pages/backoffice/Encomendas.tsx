import { useEffect, useState } from "react";
import Carregando from "../../components/Carregando";
import Confirmar from "../../components/Confirmar";
import Mensagem from "../../components/Mensagem";
import Paginacao from "../../components/Paginacao";
import { useApi } from "../../hooks/useApi";
import { useEnvio } from "../../hooks/useEnvio";
import { mudarEstadoEncomenda, urlListaEncomendas, type FiltrosEncomendas } from "../../api/encomendas";
import { socket } from "../../api/socket";
import { NOMES_ESTADOS, numeroEncomenda, type Encomenda, type EstadoEncomenda, type ListaEncomendas } from "../../types/encomenda";
import { textoPreco } from "../../types/produto";

const FILTROS_INICIAIS: FiltrosEncomendas = {
  pagina: 1,
  pesquisa: "",
  de: "",
  ate: "",
  estado: "",
  ordem: "-criadaEm",
};

// Cor da etiqueta de cada estado: por preparar, pronta e entregue
const CORES_ESTADOS: Record<EstadoEncomenda, string> = {
  pendente: "etiqueta",
  confirmada: "etiqueta alerta",
  pronta: "etiqueta ok",
  entregue: "etiqueta",
};

// Ex.: "18/11/26, 15:40"
function textoData(data: string): string {
  return new Date(data).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" });
}

// Ecrã das encomendas pagas: consultar, filtrar e avançar o estado.
// Só o Gestor e o Administrador chegam aqui (AppRoutes); quem protege é a API.
export default function Encomendas() {
  const [pesquisa, setPesquisa] = useState(""); // o que está escrito na caixa
  const [filtros, setFiltros] = useState<FiltrosEncomendas>(FILTROS_INICIAIS);
  const { dados, erro, aCarregar, recarregar } = useApi<ListaEncomendas>(urlListaEncomendas(filtros));

  const [aMudar, setAMudar] = useState<Encomenda | null>(null); // à espera de confirmação
  const acao = useEnvio();

  // Só pesquisa 300 ms depois de parar de escrever (menos pedidos à API)
  useEffect(() => {
    const espera = setTimeout(() => {
      setFiltros((atual) =>
        atual.pesquisa === pesquisa.trim() ? atual : { ...atual, pesquisa: pesquisa.trim(), pagina: 1 },
      );
    }, 300);
    return () => clearTimeout(espera);
  }, [pesquisa]);

  // Quando chega uma encomenda nova, a lista atualiza-se sozinha
  useEffect(() => {
    socket.on("encomenda-nova", recarregar);
    return () => {
      socket.off("encomenda-nova", recarregar);
    };
  }, [recarregar]);
  
  // Muda um filtro e volta à página 1
  function mudarFiltro(campo: "de" | "ate" | "estado" | "ordem", valor: string) {
    setFiltros((atual) => ({ ...atual, [campo]: valor, pagina: 1 }));
  }

  function limparFiltros() {
    setPesquisa("");
    setFiltros(FILTROS_INICIAIS);
  }

  async function confirmarMudanca() {
    if (!aMudar) return;
    const novoEstado = aMudar.estado === "confirmada" ? "pronta" : "entregue";

    await acao.enviar(async () => {
      await mudarEstadoEncomenda(aMudar._id, novoEstado);
      return `Encomenda n.º ${numeroEncomenda(aMudar)}: ${NOMES_ESTADOS[novoEstado].toLowerCase()}.`;
    });
    setAMudar(null);

    // Com filtro de estado, a encomenda sai da lista. Se era a única da página, volta à anterior.
    if (filtros.estado && filtros.pagina > 1 && dados?.encomendas.length === 1) {
      setFiltros((atual) => ({ ...atual, pagina: atual.pagina - 1 }));
    } else {
      recarregar(); // também quando dá erro, porque outro gestor pode já a ter mudado
    }
  }

  const comFiltros = filtros.pesquisa || filtros.de || filtros.ate || filtros.estado;
  const datasTrocadas = filtros.de !== "" && filtros.ate !== "" && filtros.de > filtros.ate;

  // Posição da primeira encomenda desta página, para o texto "A mostrar 11–20 de 57"
  const primeira = dados ? (dados.pagina - 1) * dados.limite + 1 : 0;

  return (
    <section className="pagina">
      <h1>Encomendas</h1>

      <Mensagem tipo="erro" texto={acao.erro} />
      <Mensagem tipo="sucesso" texto={acao.sucesso} />

      <div className="filtros">
        <div className="campo ocupa">
          <label htmlFor="encomendas-pesquisa">Pesquisar</label>
          <input
            id="encomendas-pesquisa"
            className="entrada"
            type="search"
            placeholder="N.º, nome ou email"
            maxLength={100}
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="encomendas-de">De</label>
          <input
            id="encomendas-de"
            className="entrada"
            type="date"
            value={filtros.de}
            onChange={(e) => mudarFiltro("de", e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="encomendas-ate">Até</label>
          <input
            id="encomendas-ate"
            className="entrada"
            type="date"
            value={filtros.ate}
            onChange={(e) => mudarFiltro("ate", e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="encomendas-estado">Estado</label>
          <select
            id="encomendas-estado"
            className="entrada"
            value={filtros.estado}
            onChange={(e) => mudarFiltro("estado", e.target.value)}
          >
            <option value="">Todos</option>
            <option value="confirmada">{NOMES_ESTADOS.confirmada}</option>
            <option value="pronta">{NOMES_ESTADOS.pronta}</option>
            <option value="entregue">{NOMES_ESTADOS.entregue}</option>
          </select>
        </div>
        <div className="campo">
          <label htmlFor="encomendas-ordem">Ordenar por</label>
          <select
            id="encomendas-ordem"
            className="entrada"
            value={filtros.ordem}
            onChange={(e) => mudarFiltro("ordem", e.target.value)}
          >
            <option value="-criadaEm">Mais recentes</option>
            <option value="criadaEm">Mais antigas</option>
            <option value="-total">Total: maior primeiro</option>
            <option value="total">Total: menor primeiro</option>
          </select>
        </div>
      </div>

      {aMudar && (
        <Confirmar
          titulo={
            aMudar.estado === "confirmada"
              ? `Marcar a encomenda n.º ${numeroEncomenda(aMudar)} como pronta?`
              : `Marcar a encomenda n.º ${numeroEncomenda(aMudar)} como entregue?`
          }
          texto={`Cliente: ${aMudar.nome}. Depois não dá para voltar ao estado anterior.`}
          textoBotao={aMudar.estado === "confirmada" ? "Sim, está pronta" : "Sim, foi entregue"}
          aEnviar={acao.aEnviar}
          aoConfirmar={confirmarMudanca}
          aoCancelar={() => setAMudar(null)}
        />
      )}

      {aCarregar && <Carregando />}
      {erro && datasTrocadas && <Mensagem tipo="erro" texto="A data final não pode ser antes da inicial." />}
      {erro && !datasTrocadas && <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />}

      {dados && dados.encomendas.length === 0 && (
        <div className="linha">
          <p className="mut">{comFiltros ? "Nenhuma encomenda encontrada." : "Ainda não há encomendas."}</p>
          {comFiltros && (
            <button type="button" className="chip" onClick={limparFiltros}>
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {dados && dados.encomendas.length > 0 && (
        <>
          <div className="tabela-caixa">
            <table className="tabela">
              <caption className="so-leitor">Encomendas da loja</caption>
              <thead>
                <tr>
                  <th scope="col">N.º</th>
                  <th scope="col">Data</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Artigos</th>
                  <th scope="col">Total</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Mudar estado</th>
                </tr>
              </thead>
              <tbody>
                {dados.encomendas.map((encomenda) => (
                  <tr key={encomenda._id}>
                    <td>{numeroEncomenda(encomenda)}</td>
                    <td>{textoData(encomenda.criadaEm)}</td>
                    <td>
                      {encomenda.nome}
                      <br />
                      <span className="mut">{encomenda.email}</span>
                    </td>
                    <td>
                      <ul className="encomenda-artigos">
                        {encomenda.itens.map((item) => (
                          <li key={item.produto}>
                            {item.qtd} × {item.nome}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="preco">{textoPreco(encomenda.total)}</td>
                    <td>
                      <span className={CORES_ESTADOS[encomenda.estado]}>{NOMES_ESTADOS[encomenda.estado]}</span>
                    </td>
                    <td className="encomenda-mudar">
                      {encomenda.estado === "entregue" ? (
                        <span className="mut">Concluída</span>
                      ) : (
                        <button
                          type="button"
                          className="chip"
                          disabled={acao.aEnviar}
                          onClick={() => setAMudar(encomenda)}
                        >
                          {encomenda.estado === "confirmada" ? "Marcar pronta" : "Marcar entregue"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mut">
            A mostrar {primeira}–{primeira + dados.encomendas.length - 1} de {dados.total}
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