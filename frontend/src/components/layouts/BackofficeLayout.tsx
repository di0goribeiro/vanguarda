import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { useAuth } from "../../hooks/useAuth";
import AvisosMensagens from "../AvisosMensagens";
import BotaoTema from "../BotaoTema";
import { GESTOR_OU_ADMIN, NOMES_PERFIS, SO_ADMIN, TODOS_OS_PERFIS, type Perfil } from "../../types/user";

interface ItemMenu {
  para: string;
  texto: string;
  perfis: Perfil[];
}

// Opções do menu e quem as vê (iguais às rotas em AppRoutes.tsx)
const MENU: ItemMenu[] = [
  { para: "/backoffice/dashboard", texto: "Dashboard", perfis: GESTOR_OU_ADMIN },
  { para: "/backoffice/museu", texto: "Museu", perfis: SO_ADMIN },
  { para: "/backoffice/salas", texto: "Salas", perfis: TODOS_OS_PERFIS },
  { para: "/backoffice/pontos", texto: "Pontos de interesse", perfis: TODOS_OS_PERFIS },
  { para: "/backoffice/percursos", texto: "Percursos", perfis: TODOS_OS_PERFIS },
  { para: "/backoffice/desafios", texto: "Desafios", perfis: TODOS_OS_PERFIS },
  { para: "/backoffice/produtos", texto: "Produtos", perfis: GESTOR_OU_ADMIN },
  { para: "/backoffice/encomendas", texto: "Encomendas", perfis: GESTOR_OU_ADMIN },
  { para: "/backoffice/satisfacao", texto: "Satisfação", perfis: GESTOR_OU_ADMIN },
  { para: "/backoffice/chat", texto: "Chat", perfis: TODOS_OS_PERFIS },
  { para: "/backoffice/contas", texto: "Contas", perfis: SO_ADMIN },
];

// Layout do backoffice.
// PC: menu lateral escuro. Telemóvel: o menu abre com o botão do topo.
export default function BackofficeLayout() {
  const { user, sair } = useAuth();
  const [menuAberto, setMenuAberto] = useState(false);

  // Este layout só aparece com sessão (RotaProtegida), mas o TypeScript não sabe
  if (!user) return null;

  const itens = MENU.filter((item) => item.perfis.includes(user.perfil));

  return (
    <div className="bo">
      <aside className="bo-barra">
        <div className="topo">
          <Link className="logo" to="/backoffice">
            <img src="/logo.svg" alt="" width="32" height="32" />
            Vanguarda
          </Link>
          <div className="topo-acoes">
            <BotaoTema />
            <button
              type="button"
              className="botao-icone so-telemovel"
              aria-label="Menu do backoffice"
              aria-expanded={menuAberto}
              onClick={() => setMenuAberto(!menuAberto)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>

        <nav
          className={menuAberto ? "bo-menu aberto" : "bo-menu"}
          aria-label="Menu do backoffice"
          onClick={() => setMenuAberto(false)}
        >
          {itens.map((item) => (
            <NavLink key={item.para} to={item.para}>
              {item.texto}
            </NavLink>
          ))}

          <div className="bo-conta">
            <NavLink to="/backoffice/perfil">{user.nome}</NavLink>
            <span>
              {NOMES_PERFIS[user.perfil]} ·{" "}
              <button type="button" className="botao-link" onClick={sair}>
                Sair
              </button>
            </span>
          </div>
        </nav>
      </aside>

      <main className="conteudo">
        <Outlet />
      </main>

      <AvisosMensagens lado="staff" quem={user._id} />
    </div>
  );
}