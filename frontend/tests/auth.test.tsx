import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ThemeProvider } from "../src/contexts/ThemeProvider";
import { AuthProvider } from "../src/contexts/AuthProvider";
import AppRoutes from "../src/routes/AppRoutes";
import type { User } from "../src/types/user";

const GESTOR: User = {
  _id: "1",
  nome: "Marta Gomes",
  username: "gestor.demo",
  email: "gestor.demo@example.com",
  perfil: "gestor",
  estado: "ativa",
};

// Respostas falsas da API: "MÉTODO /url" -> [status, corpo]
type Respostas = Record<string, [number, object]>;

// Troca o fetch do browser por um falso. Devolve-o para ver os pedidos feitos.
function apiFalsa(respostas: Respostas) {
  const fetchFalso = vi.fn(async (url: string, opcoes?: RequestInit) => {
    const chave = `${opcoes?.method ?? "GET"} ${url}`;
    const [status, corpo] = respostas[chave] ?? [404, { erro: "Rota não encontrada." }];
    return new Response(JSON.stringify(corpo), { status });
  });
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Corpo JSON enviado num pedido
function corpoDe(fetchFalso: ReturnType<typeof apiFalsa>, chave: string) {
  const chamada = fetchFalso.mock.calls.find(([url, opcoes]) => `${opcoes?.method ?? "GET"} ${url}` === chave);
  return JSON.parse(String(chamada?.[1]?.body));
}

// Abre a app inteira (com o AuthProvider verdadeiro) num endereço
// e espera que o AuthProvider acabe de perguntar à API se há sessão
async function abrir(endereco: string) {
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[endereco]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
  await waitFor(() => expect(screen.queryByText("A carregar…")).not.toBeInTheDocument());
}

// Escreve num campo, procurando-o pela label
function escrever(label: string, valor: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: valor } });
}

const SEM_SESSAO: [number, object] = [401, { erro: "Sessão em falta. Faz login." }];

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Login", () => {
  it("login certo entra no backoffice e envia username e password", async () => {
    const api = apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/login": [200, { mensagem: "Login feito.", user: GESTOR }],
    });
    await abrir("/backoffice/login");

    escrever("Username", "  gestor.demo ");
    escrever("Password", "Password123");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    // Gestor começa no dashboard
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Marta Gomes" })).toBeInTheDocument();
    expect(corpoDe(api, "POST /api/auth/login")).toEqual({ username: "gestor.demo", password: "Password123" });
  });

  it("login errado mostra o erro da API e limpa a password", async () => {
    apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/login": [401, { erro: "Username ou password errados." }],
    });
    await abrir("/backoffice/login");

    escrever("Username", "gestor.demo");
    escrever("Password", "Errada12345");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Username ou password errados.");
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("conta pendente mostra a mensagem da API", async () => {
    apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/login": [403, { erro: "A conta aguarda aprovação do Administrador." }],
    });
    await abrir("/backoffice/login");

    escrever("Username", "novo");
    escrever("Password", "Password123");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("A conta aguarda aprovação do Administrador.");
  });

  it("depois do login volta à página que se tentou abrir", async () => {
    apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/login": [200, { mensagem: "Login feito.", user: GESTOR }],
    });
    await abrir("/backoffice/salas");

    // Sem sessão: foi mandado para o login
    expect(await screen.findByText("Inicia sessão para abrir /backoffice/salas.")).toBeInTheDocument();

    escrever("Username", "gestor.demo");
    escrever("Password", "Password123");
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("heading", { name: "Salas" })).toBeInTheDocument();
  });

  it("API desligada mostra uma mensagem clara", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await abrir("/backoffice/login");

    escrever("Username", "gestor.demo");
    escrever("Password", "Password123");
    fireEvent.click(await screen.findByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível ligar ao servidor.");
  });

  it("com sessão aberta (ex.: depois de F5) o login vai direto para o backoffice", async () => {
    apiFalsa({ "GET /api/me": [200, { user: GESTOR }] });
    await abrir("/backoffice/login");

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });
});

describe("Logout", () => {
  it("Sair termina a sessão na API e volta ao login", async () => {
    const api = apiFalsa({
      "GET /api/me": [200, { user: GESTOR }],
      "POST /api/auth/logout": [200, { mensagem: "Sessão terminada." }],
    });
    await abrir("/backoffice/dashboard");

    fireEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("heading", { name: "Iniciar sessão" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Sessão terminada.");
    expect(screen.queryByText(/Inicia sessão para abrir/)).not.toBeInTheDocument();
    expect(api).toHaveBeenCalledWith("/api/auth/logout", expect.objectContaining({ method: "POST" }));
  });

  it("se a sessão já tinha expirado, sai na mesma", async () => {
    apiFalsa({
      "GET /api/me": [200, { user: GESTOR }],
      "POST /api/auth/logout": [401, { erro: "Sessão inválida ou expirada." }],
    });
    await abrir("/backoffice/dashboard");

    fireEvent.click(await screen.findByRole("button", { name: "Sair" }));

    expect(await screen.findByRole("heading", { name: "Iniciar sessão" })).toBeInTheDocument();
  });
});

describe("Registo", () => {
  function preencher(password: string, confirmar: string) {
    escrever("Nome", "João Pereira");
    escrever("Email", "joao@example.com");
    escrever("Username", "joao.pereira");
    escrever("Password", password);
    escrever("Confirmar password", confirmar);
    fireEvent.click(screen.getByRole("button", { name: "Enviar pedido" }));
  }

  it("passwords diferentes: avisa e não chama a API", async () => {
    const api = apiFalsa({ "GET /api/me": SEM_SESSAO });
    await abrir("/backoffice/registo");

    preencher("Password123", "Outra12345");

    expect(await screen.findByText("As passwords não são iguais.")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalledWith("/api/auth/register", expect.anything());
  });

  it("pedido aceite: mostra a confirmação e envia só os 4 campos", async () => {
    const api = apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/register": [201, { mensagem: "Conta criada. Aguarda aprovação do Administrador." }],
    });
    await abrir("/backoffice/registo");

    preencher("Password123", "Password123");

    expect(await screen.findByRole("status")).toHaveTextContent("Pedido enviado.");
    expect(corpoDe(api, "POST /api/auth/register")).toEqual({
      nome: "João Pereira",
      email: "joao@example.com",
      username: "joao.pereira",
      password: "Password123",
    });
    // O formulário fica limpo
    expect(screen.getByLabelText("Nome")).toHaveValue("");
  });

  it("erros da API aparecem junto ao campo certo", async () => {
    apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/register": [
        400,
        { erro: "Dados inválidos.", erros: [{ campo: "email", mensagem: "Email inválido." }] },
      ],
    });
    await abrir("/backoffice/registo");

    preencher("Password123", "Password123");

    expect(await screen.findByText("Email inválido.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Email inválido.");
  });

  it("username repetido (409) mostra a mensagem da API", async () => {
    apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/register": [409, { erro: "Este username já está a ser usado." }],
    });
    await abrir("/backoffice/registo");

    preencher("Password123", "Password123");

    expect(await screen.findByRole("alert")).toHaveTextContent("Este username já está a ser usado.");
  });
});

describe("Perfil", () => {
  it("mostra os dados da conta", async () => {
    apiFalsa({ "GET /api/me": [200, { user: GESTOR }] });
    await abrir("/backoffice/perfil");

    expect(await screen.findByLabelText("Nome")).toHaveValue("Marta Gomes");
    expect(screen.getByText("Username: gestor.demo · Perfil: Gestor")).toBeInTheDocument();
  });

  it("guardar os dados atualiza o nome no menu", async () => {
    const api = apiFalsa({
      "GET /api/me": [200, { user: GESTOR }],
      "PUT /api/me": [200, { mensagem: "Perfil atualizado.", user: { ...GESTOR, nome: "Marta Silva" } }],
    });
    await abrir("/backoffice/perfil");

    escrever("Nome", "Marta Silva");
    fireEvent.click(await screen.findByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Perfil atualizado.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Marta Silva" })).toBeInTheDocument();
    expect(corpoDe(api, "PUT /api/me")).toEqual({ nome: "Marta Silva", email: GESTOR.email });
  });

  it("alterar a password termina a sessão e pede novo login", async () => {
    const api = apiFalsa({
      "GET /api/me": [200, { user: GESTOR }],
      "PUT /api/me/password": [200, { mensagem: "Password alterada. Faz login novamente." }],
    });
    await abrir("/backoffice/perfil");

    escrever("Password atual", "Password123");
    escrever("Nova password", "NovaPassword456");
    escrever("Confirmar nova password", "NovaPassword456");
    fireEvent.click(await screen.findByRole("button", { name: "Alterar password" }));

    expect(await screen.findByRole("heading", { name: "Iniciar sessão" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Password alterada. Faz login novamente.");
    expect(corpoDe(api, "PUT /api/me/password")).toEqual({
      passwordAtual: "Password123",
      passwordNova: "NovaPassword456",
    });
  });

  it("password atual errada mostra o erro e fica no perfil", async () => {
    apiFalsa({
      "GET /api/me": [200, { user: GESTOR }],
      "PUT /api/me/password": [400, { erro: "A password atual está errada." }],
    });
    await abrir("/backoffice/perfil");

    escrever("Password atual", "Errada12345");
    escrever("Nova password", "NovaPassword456");
    escrever("Confirmar nova password", "NovaPassword456");
    fireEvent.click(await screen.findByRole("button", { name: "Alterar password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("A password atual está errada.");
    expect(screen.getByRole("heading", { name: "O meu perfil" })).toBeInTheDocument();
  });

  it("nova password e confirmação diferentes: não chama a API", async () => {
    const api = apiFalsa({ "GET /api/me": [200, { user: GESTOR }] });
    await abrir("/backoffice/perfil");

    escrever("Password atual", "Password123");
    escrever("Nova password", "NovaPassword456");
    escrever("Confirmar nova password", "Outra45678");
    fireEvent.click(await screen.findByRole("button", { name: "Alterar password" }));

    expect(await screen.findByText("As passwords não são iguais.")).toBeInTheDocument();
    expect(api).not.toHaveBeenCalledWith("/api/me/password", expect.anything());
  });

  it("sessão expirada ao guardar: volta ao login", async () => {
    apiFalsa({
      "GET /api/me": [200, { user: GESTOR }],
      "PUT /api/me": [401, { erro: "Sessão inválida ou expirada." }],
    });
    await abrir("/backoffice/perfil");

    fireEvent.click(await screen.findByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("heading", { name: "Iniciar sessão" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("A sessão expirou. Inicia sessão outra vez.");
  });

  it("os botões Claro / Escuro mudam o tema", async () => {
    apiFalsa({ "GET /api/me": [200, { user: GESTOR }] });
    await abrir("/backoffice/perfil");

    fireEvent.click(await screen.findByRole("button", { name: "Escuro" }));

    expect(document.documentElement.dataset.tema).toBe("escuro");
    expect(screen.getByRole("button", { name: "Escuro" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Claro" })).toHaveAttribute("aria-pressed", "false");
  });
});