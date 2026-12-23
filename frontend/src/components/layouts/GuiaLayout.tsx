import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import AvisosMensagens from "../AvisosMensagens";
import BotaoTema from "../BotaoTema";
import { SessaoProvider } from "../../contexts/SessaoProvider";
import { useCarrinho } from "../../hooks/useCarrinho";
import { useSessao } from "../../hooks/useSessao";
import { contarArtigos, textoArtigos } from "../../types/carrinho";

// Layout do guia do visitante.
// Telemóvel: separadores no topo. PC (>= 1024 px): menu lateral à esquerda.
export default function GuiaLayout() {
  const [menuAberto, setMenuAberto] = useState(false);
  const { itens } = useCarrinho();
  const artigos = contarArtigos(itens);

  return (
    <div className="guia">
      <aside className="guia-barra">
        <div className="topo">
          <Link className="logo" to="/guia">
            <img src="/logo.svg" alt="" width="32" height="32" />
            Vanguarda
          </Link>
          <div className="topo-acoes">
            <BotaoTema />
            <Link
              className="botao-icone icone-carrinho"
              to="/guia/carrinho"
              aria-label={
                artigos === 0
                  ? "Carrinho"
                  : `Carrinho, ${textoArtigos(artigos)}`
              }
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M5 8h14l-1 12H6z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
              {artigos > 0 && <span className="contador">{artigos}</span>}
            </Link>
            <button
              type="button"
              className="botao-icone so-telemovel"
              aria-label="Mais opções"
              aria-expanded={menuAberto}
              onClick={() => setMenuAberto(!menuAberto)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* "end" no Início: só fica ativo em /guia e não nas outras páginas */}
        <nav className="separadores" aria-label="Navegação principal">
          <NavLink to="/guia" end>
            Início
          </NavLink>
          <NavLink to="/guia/salas">Salas</NavLink>
          <NavLink to="/guia/percursos">Percursos</NavLink>
          <NavLink to="/guia/loja">Loja</NavLink>
        </nav>

        {/* Fecha o menu ao escolher uma opção */}
        <nav
          className={menuAberto ? "menu-extra aberto" : "menu-extra"}
          aria-label="Mais opções"
          onClick={() => setMenuAberto(false)}
        >
          <NavLink to="/guia/chat">Chat</NavLink>
          <NavLink to="/guia/visita">A minha visita</NavLink>
          <NavLink to="/guia/encomendas">As minhas encomendas</NavLink>
        </nav>
      </aside>

      <main className="conteudo">
        {/* A visita só existe no guia: o backoffice não a pede à API */}
        <SessaoProvider>
          <Outlet />
          <AvisosGuia />
        </SessaoProvider>
      </main>
    </div>
  );
}

// Toasts do chat. Fica dentro do SessaoProvider, porque só liga com a visita iniciada.
function AvisosGuia() {
  const { dados } = useSessao();
  return <AvisosMensagens lado="visitante" quem={dados?.sessao} />;
}
