import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { GESTOR_OU_ADMIN, SO_ADMIN, TODOS_OS_PERFIS } from "../types/user";
import RotaProtegida from "./RotaProtegida";
import { CartProvider } from "../contexts/CartProvider";
import GuiaLayout from "../components/layouts/GuiaLayout";
import BackofficeLayout from "../components/layouts/BackofficeLayout";
import EmConstrucao from "../pages/EmConstrucao";
import NaoEncontrado from "../pages/NaoEncontrado";
import Login from "../pages/backoffice/Login";
import Registo from "../pages/backoffice/Registo";
import Perfil from "../pages/backoffice/Perfil";
import DadosMuseu from "../pages/backoffice/DadosMuseu";
import Inicio from "../pages/guia/Inicio";
import SalasGuia from "../pages/guia/Salas";
import PontoGuia from "../pages/guia/Ponto";
import PercursosGuia from "../pages/guia/Percursos";
import PercursoGuia from "../pages/guia/Percurso";
import DesafiosGuia from "../pages/guia/Desafios";
import MinhaVisita from "../pages/guia/MinhaVisita";
import SatisfacaoGuia from "../pages/guia/Satisfacao";
import Loja from "../pages/guia/Loja";
import ProdutoGuia from "../pages/guia/Produto";
import Carrinho from "../pages/guia/Carrinho";
import Checkout from "../pages/guia/Checkout";
import MinhasEncomendas from "../pages/guia/MinhasEncomendas";
import ChatGuia from "../pages/guia/Chat";
import Salas from "../pages/backoffice/Salas";
import Pontos from "../pages/backoffice/Pontos";
import EditarPonto from "../pages/backoffice/EditarPonto";
import LayoutPonto from "../pages/backoffice/LayoutPonto";
import Percursos from "../pages/backoffice/Percursos";
import Desafios from "../pages/backoffice/Desafios";
import Satisfacao from "../pages/backoffice/Satisfacao";
import Produtos from "../pages/backoffice/Produtos";
import Encomendas from "../pages/backoffice/Encomendas";
import Chat from "../pages/backoffice/Chat";
import Dashboard from "../pages/backoffice/Dashboard";

// Primeira página do backoffice: o Utilizador não tem dashboard
function InicioBackoffice() {
  const { user } = useAuth();
  const destino = user?.perfil === "utilizador" ? "pontos" : "dashboard";
  return <Navigate to={destino} replace />;
}

// Todas as rotas da app. As páginas "EmConstrucao" são trocadas nas próximas tarefas.
export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/guia" replace />} />

      {/* Guia do visitante: público, só mostra conteúdo publicado */}
      {/* O carrinho fica por fora do layout, porque o ícone do topo mostra o nº de artigos */}
      <Route
        path="/guia"
        element={
          <CartProvider>
            <GuiaLayout />
          </CartProvider>
        }
      >
        <Route index element={<Inicio />} />
        <Route path="salas" element={<SalasGuia />} />
        <Route path="pontos/:id" element={<PontoGuia />} />
        <Route path="percursos" element={<PercursosGuia />} />
        <Route path="percursos/:id" element={<PercursoGuia />} />
        <Route path="loja" element={<Loja />} />
        <Route path="loja/:id" element={<ProdutoGuia />} />
        <Route path="carrinho" element={<Carrinho />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="encomendas" element={<MinhasEncomendas />} />
        <Route path="chat" element={<ChatGuia />} />
        <Route path="desafios" element={<DesafiosGuia />} />
        <Route path="visita" element={<MinhaVisita />} />
        <Route path="satisfacao" element={<SatisfacaoGuia />} />
      </Route>

      {/* Backoffice: login e registo são públicos */}
      <Route path="/backoffice/login" element={<Login />} />
      <Route path="/backoffice/registo" element={<Registo />} />

      {/* Backoffice: precisa de sessão (Utilizador, Gestor ou Administrador) */}
      <Route element={<RotaProtegida perfis={TODOS_OS_PERFIS} />}>
        <Route path="/backoffice" element={<BackofficeLayout />}>
          <Route index element={<InicioBackoffice />} />
          <Route path="perfil" element={<Perfil />} />
          <Route path="salas" element={<Salas />} />
          <Route path="pontos" element={<Pontos />} />
          <Route path="pontos/:id" element={<EditarPonto />} />
          <Route path="pontos/:id/layout" element={<LayoutPonto />} />
          <Route path="percursos" element={<Percursos />} />
          <Route path="desafios" element={<Desafios />} />
          <Route path="chat" element={<Chat />} />
          <Route path="chat/:id" element={<Chat />} />

          {/* Só Gestor e Administrador */}
          <Route element={<RotaProtegida perfis={GESTOR_OU_ADMIN} />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="produtos" element={<Produtos />} />
            <Route path="encomendas" element={<Encomendas />} />
            <Route path="satisfacao" element={<Satisfacao />} />
          </Route>

          {/* Só Administrador */}
          <Route element={<RotaProtegida perfis={SO_ADMIN} />}>
            <Route path="museu" element={<DadosMuseu />} />
            <Route path="contas" element={<EmConstrucao titulo="Contas" />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NaoEncontrado />} />
    </Routes>
  );
}