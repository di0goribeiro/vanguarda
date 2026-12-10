import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext, type AuthValor } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Perfil, User } from "../src/types/user";

// Conta falsa com o perfil pedido
function conta(perfil: Perfil): User {
  return {
    _id: "1",
    nome: "Conta Teste",
    username: "teste",
    email: "teste@example.com",
    perfil,
    estado: "ativa",
  };
}

// Abre a app num endereço, com ou sem sessão (sem falar com a API)
function abrir(endereco: string, sessao: AuthValor) {
  render(
    <MemoryRouter initialEntries={[endereco]}>
      <AuthContext value={sessao}>
        <AppRoutes />
      </AuthContext>
    </MemoryRouter>
  );
}

const semSessao: AuthValor = { user: null, aCarregar: false };

describe("Rotas protegidas", () => {
  it("rota de Gestor sem sessão redireciona para o login", () => {
    abrir("/backoffice/dashboard", semSessao);

    expect(screen.getByRole("heading", { name: "Iniciar sessão" })).toBeInTheDocument();
    // Guarda a página pedida para voltar a ela depois do login (T27)
    expect(screen.getByText("Inicia sessão para abrir /backoffice/dashboard.")).toBeInTheDocument();
  });

  it.each(["/backoffice", "/backoffice/pontos", "/backoffice/contas"])(
    "%s sem sessão também vai para o login",
    (endereco) => {
      abrir(endereco, semSessao);
      expect(screen.getByRole("heading", { name: "Iniciar sessão" })).toBeInTheDocument();
    }
  );

  it("enquanto verifica a sessão não redireciona", () => {
    abrir("/backoffice/dashboard", { user: null, aCarregar: true });

    expect(screen.getByText("A carregar…")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Iniciar sessão" })).not.toBeInTheDocument();
  });

  it("Utilizador não abre rotas de Gestor", () => {
    abrir("/backoffice/dashboard", { user: conta("utilizador"), aCarregar: false });
    expect(screen.getByRole("heading", { name: "Sem permissão" })).toBeInTheDocument();
  });

  it.each<Perfil>(["gestor", "admin"])("%s abre o dashboard", (perfil) => {
    abrir("/backoffice/dashboard", { user: conta(perfil), aCarregar: false });
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("Gestor não abre rotas de Administrador", () => {
    abrir("/backoffice/contas", { user: conta("gestor"), aCarregar: false });
    expect(screen.getByRole("heading", { name: "Sem permissão" })).toBeInTheDocument();
  });

  it("Administrador abre a gestão de contas", () => {
    abrir("/backoffice/contas", { user: conta("admin"), aCarregar: false });
    expect(screen.getByRole("heading", { name: "Contas" })).toBeInTheDocument();
  });

  it("Utilizador entra no backoffice pelos pontos", () => {
    abrir("/backoffice", { user: conta("utilizador"), aCarregar: false });
    expect(screen.getByRole("heading", { name: "Pontos de interesse" })).toBeInTheDocument();
  });
});

describe("Menu do backoffice", () => {
  it("Utilizador não vê opções de Gestor nem de Administrador", () => {
    abrir("/backoffice/pontos", { user: conta("utilizador"), aCarregar: false });

    expect(screen.getByRole("link", { name: "Salas" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Contas" })).not.toBeInTheDocument();
  });

  it("Gestor vê o Dashboard mas não as Contas", () => {
    abrir("/backoffice/pontos", { user: conta("gestor"), aCarregar: false });

    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Contas" })).not.toBeInTheDocument();
  });
});

describe("Guia do visitante", () => {
  it("abre sem sessão na página do ponto (endereço do QR Code)", () => {
    abrir("/guia/pontos/123", semSessao);

    expect(screen.getByRole("heading", { name: "Ponto de interesse" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Navegação principal" })).toBeInTheDocument();
  });

  it("a raiz do site abre o guia", () => {
    abrir("/", semSessao);
    expect(screen.getByRole("heading", { name: "Início" })).toBeInTheDocument();
  });

  it("endereço inexistente mostra a página 404", () => {
    abrir("/nao-existe", semSessao);
    expect(screen.getByRole("heading", { name: "Página não encontrada" })).toBeInTheDocument();
  });
});