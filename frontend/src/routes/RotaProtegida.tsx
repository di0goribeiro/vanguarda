import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../hooks/useAuth";
import type { Perfil } from "../types/user";
import SemPermissao from "../pages/SemPermissao";
import Carregando from "../components/Carregando";

interface Props {
  perfis: Perfil[]; // perfis que podem abrir as rotas lá dentro
}

// Protege um grupo de rotas. Só esconde ecrãs: quem decide é sempre a API 
export default function RotaProtegida({ perfis }: Props) {
  const { user, aCarregar } = useAuth();
  const location = useLocation();

  // Ainda não sabemos se há sessão: não redirecionar já
  if (aCarregar) {
    return <Carregando />;
  }

  // Sem sessão: vai para o login e guarda a página que se queria abrir
  if (!user) {
    return <Navigate to="/backoffice/login" replace state={{ de: location.pathname }} />;
  }

  // Com sessão mas sem o perfil certo
  if (!perfis.includes(user.perfil)) {
    return <SemPermissao />;
  }

  return <Outlet />;
}