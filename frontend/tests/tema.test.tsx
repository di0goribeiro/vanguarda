import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ThemeProvider, CHAVE_TEMA } from "../src/contexts/ThemeProvider";
import { AuthContext, type AuthValor } from "../src/contexts/AuthContext";
import AppRoutes from "../src/routes/AppRoutes";
import { sessaoFalsa } from "./sessaoFalsa";

const semSessao = sessaoFalsa(null);

// Abre a app num endereço, com o ThemeProvider verdadeiro (usa o localStorage do jsdom)
function abrir(endereco: string, sessao: AuthValor = semSessao) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[endereco]}>
        <AuthContext value={sessao}>
          <AppRoutes />
        </AuthContext>
      </MemoryRouter>
    </ThemeProvider>
  );
}

// Tema aplicado ao <html>
function temaAtual() {
  return document.documentElement.dataset.tema;
}

// Cada teste começa sem preferência guardada e sem tema aplicado
beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.tema;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Tema claro/escuro", () => {
  it("sem preferência guardada abre no tema claro", () => {
    abrir("/guia");

    expect(temaAtual()).toBe("claro");
    expect(screen.getByRole("button", { name: "Mudar para tema escuro" })).toBeInTheDocument();
  });

  it("o botão muda para escuro e guarda a preferência", () => {
    abrir("/guia");

    fireEvent.click(screen.getByRole("button", { name: "Mudar para tema escuro" }));

    expect(temaAtual()).toBe("escuro");
    expect(localStorage.getItem(CHAVE_TEMA)).toBe("escuro");
    expect(screen.getByRole("button", { name: "Mudar para tema claro" })).toBeInTheDocument();
  });

  it("clicar outra vez volta ao claro e guarda", () => {
    abrir("/guia");

    fireEvent.click(screen.getByRole("button", { name: "Mudar para tema escuro" }));
    fireEvent.click(screen.getByRole("button", { name: "Mudar para tema claro" }));

    expect(temaAtual()).toBe("claro");
    expect(localStorage.getItem(CHAVE_TEMA)).toBe("claro");
  });

  it("a preferência mantém-se ao recarregar a página", () => {
    const pagina = abrir("/guia");
    fireEvent.click(screen.getByRole("button", { name: "Mudar para tema escuro" }));

    // "Recarregar": fecha a app toda e abre de novo (o localStorage fica)
    pagina.unmount();
    delete document.documentElement.dataset.tema;
    abrir("/guia");

    expect(temaAtual()).toBe("escuro");
    expect(screen.getByRole("button", { name: "Mudar para tema claro" })).toBeInTheDocument();
  });

  it("ignora um valor inválido no localStorage", () => {
    localStorage.setItem(CHAVE_TEMA, "roxo");
    abrir("/guia");

    expect(temaAtual()).toBe("claro");
  });

  it("sem preferência guardada segue o tema escuro do sistema", () => {
    // O jsdom não tem matchMedia: finge um sistema em modo escuro
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    abrir("/guia");

    expect(temaAtual()).toBe("escuro");
  });

  it("a preferência guardada ganha ao tema do sistema", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    localStorage.setItem(CHAVE_TEMA, "claro");
    abrir("/guia");

    expect(temaAtual()).toBe("claro");
  });

  it("o tema escolhido no guia também vale no backoffice", () => {
    const pagina = abrir("/guia");
    fireEvent.click(screen.getByRole("button", { name: "Mudar para tema escuro" }));
    pagina.unmount();

    abrir("/backoffice/login");

    expect(temaAtual()).toBe("escuro");
    expect(screen.getByRole("button", { name: "Mudar para tema claro" })).toBeInTheDocument();
  });

  it("o botão do tema está no backoffice com sessão", () => {
        const sessao = sessaoFalsa({
      _id: "1",
      nome: "Conta Teste",
      username: "teste",
      email: "teste@example.com",
      perfil: "gestor",
      estado: "ativa",
    });
    abrir("/backoffice/dashboard", sessao);

    fireEvent.click(screen.getByRole("button", { name: "Mudar para tema escuro" }));
    expect(temaAtual()).toBe("escuro");
  });
});