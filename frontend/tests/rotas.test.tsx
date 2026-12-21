import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthContext, type AuthValor } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import type { Perfil, User } from "../src/types/user";
import { sessaoFalsa } from "./sessaoFalsa";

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

const semSessao = sessaoFalsa(null);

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
    abrir("/backoffice/dashboard", sessaoFalsa(null, true));

    expect(screen.getByText("A carregar…")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Iniciar sessão" })).not.toBeInTheDocument();
  });

  it("Utilizador não abre rotas de Gestor", () => {
    abrir("/backoffice/dashboard", sessaoFalsa(conta("utilizador")));
    expect(screen.getByRole("heading", { name: "Sem permissão" })).toBeInTheDocument();
  });

  it.each<Perfil>(["gestor", "admin"])("%s abre o dashboard", (perfil) => {
    abrir("/backoffice/dashboard", sessaoFalsa(conta(perfil)));
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("Gestor não abre rotas de Administrador", () => {
    abrir("/backoffice/contas", sessaoFalsa(conta("gestor")));
    expect(screen.getByRole("heading", { name: "Sem permissão" })).toBeInTheDocument();
  });

  it("Administrador abre a gestão de contas", () => {
    abrir("/backoffice/contas", sessaoFalsa(conta("admin")));
    expect(screen.getByRole("heading", { name: "Contas" })).toBeInTheDocument();
  });

  it("Utilizador entra no backoffice pelos pontos", () => {
    abrir("/backoffice", sessaoFalsa(conta("utilizador")));
    expect(screen.getByRole("heading", { name: "Pontos de interesse" })).toBeInTheDocument();
  });
});

describe("Menu do backoffice", () => {
  it("Utilizador não vê opções de Gestor nem de Administrador", () => {
    abrir("/backoffice/pontos", sessaoFalsa(conta("utilizador")));

    expect(screen.getByRole("link", { name: "Salas" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Contas" })).not.toBeInTheDocument();
  });

  it("Gestor vê o Dashboard mas não as Contas", () => {
    abrir("/backoffice/pontos", sessaoFalsa(conta("gestor")));

    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Contas" })).not.toBeInTheDocument();
  });
});

describe("Guia do visitante", () => {
  it("abre sem sessão na página do ponto (endereço do QR Code)", () => {
    abrir("/guia/pontos/123", semSessao);

     // Não pede login: a página do ponto (T37) começa a carregar dentro do guia
    expect(screen.getByRole("status")).toHaveTextContent("A carregar…");
    expect(screen.getByRole("navigation", { name: "Navegação principal" })).toBeInTheDocument();
  });

    it("a raiz do site abre o guia", () => {
    abrir("/", semSessao);
    // O Início já é a página verdadeira (T29): o separador "Início" fica ativo
    expect(screen.getByRole("link", { name: "Início" })).toHaveAttribute("aria-current", "page");
  });

  it("endereço inexistente mostra a página 404", () => {
    abrir("/nao-existe", semSessao);
    expect(screen.getByRole("heading", { name: "Página não encontrada" })).toBeInTheDocument();
  });
});