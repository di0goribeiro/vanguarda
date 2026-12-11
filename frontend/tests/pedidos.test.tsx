import { describe, it, expect, afterEach, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { useApi } from "../src/hooks/useApi";
import { useEnvio } from "../src/hooks/useEnvio";
import { api } from "../src/api/cliente";
import { AuthProvider } from "../src/contexts/AuthProvider";
import Carregando from "../src/components/Carregando";
import Mensagem from "../src/components/Mensagem";
import Login from "../src/pages/backoffice/Login";
import RotaProtegida from "../src/routes/RotaProtegida";
import { TODOS_OS_PERFIS } from "../src/types/user";

// Respostas falsas da API: "MÉTODO /url" -> [status, corpo]
type Respostas = Record<string, [number, object]>;

function apiFalsa(respostas: Respostas) {
  const fetchFalso = vi.fn(async (url: string, opcoes?: RequestInit) => {
    const [status, corpo] = respostas[`${opcoes?.method ?? "GET"} ${url}`] ?? [404, { erro: "Rota não encontrada" }];
    return new Response(JSON.stringify(corpo), { status });
  });
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// Página de teste que lê salas com o useApi (como vão fazer as páginas do backoffice)
function ListaSalas() {
  const { dados, erro, aCarregar, recarregar } = useApi<{ salas: { nome: string }[] }>("/api/salas");

  if (aCarregar) return <Carregando />;
  if (erro) return <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />;
  return (
    <ul>
      {dados?.salas.map((sala) => (
        <li key={sala.nome}>{sala.nome}</li>
      ))}
    </ul>
  );
}

// Formulário de teste que guarda com o useEnvio
function FormSala() {
  const { enviar, aEnviar, erro, erros, sucesso } = useEnvio();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        enviar(async () => {
          await api.post("/api/salas", { nome: "" });
          return "Sala guardada.";
        });
      }}
    >
      {erros.nome && <span>{erros.nome}</span>}
      <Mensagem tipo="erro" texto={erro} />
      <Mensagem tipo="sucesso" texto={sucesso} />
      <button type="submit" disabled={aEnviar}>
        {aEnviar ? "A guardar…" : "Guardar"}
      </button>
    </form>
  );
}

describe("useApi (ler dados)", () => {
  it("mostra 'A carregar…' e depois os dados", async () => {
    apiFalsa({ "GET /api/salas": [200, { salas: [{ nome: "Idade Média" }] }] });
    render(<ListaSalas />);

    expect(screen.getByRole("status")).toHaveTextContent("A carregar…");
    expect(await screen.findByText("Idade Média")).toBeInTheDocument();
    expect(screen.queryByText("A carregar…")).not.toBeInTheDocument();
  });

  it("erro da API aparece ao utilizador e 'Tentar outra vez' repete o pedido", async () => {
    const fetchFalso = apiFalsa({ "GET /api/salas": [500, { erro: "Erro interno do servidor" }] });
    render(<ListaSalas />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno do servidor");

    // A API volta a responder bem
    apiFalsa({ "GET /api/salas": [200, { salas: [{ nome: "Pólvora" }] }] });
    fireEvent.click(screen.getByRole("button", { name: "Tentar outra vez" }));

    expect(await screen.findByText("Pólvora")).toBeInTheDocument();
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it("API desligada: mostra a mensagem de falta de ligação", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    render(<ListaSalas />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível ligar ao servidor.");
  });

  it("ao sair da página o pedido é cancelado", async () => {
    const fetchFalso = apiFalsa({ "GET /api/salas": [200, { salas: [] }] });
    const { unmount } = render(<ListaSalas />);
    unmount();

    const opcoes = fetchFalso.mock.calls[0][1] as RequestInit;
    expect(opcoes.signal?.aborted).toBe(true);
  });
});

describe("useEnvio (enviar dados)", () => {
  it("desativa o botão enquanto envia e mostra o sucesso", async () => {
    apiFalsa({ "POST /api/salas": [201, { mensagem: "Sala criada." }] });
    render(<FormSala />);

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(screen.getByRole("button", { name: "A guardar…" })).toBeDisabled();

    expect(await screen.findByRole("status")).toHaveTextContent("Sala guardada.");
    expect(screen.getByRole("button", { name: "Guardar" })).toBeEnabled();
  });

  it("erro da API aparece: mensagem geral e erro do campo", async () => {
    apiFalsa({
      "POST /api/salas": [400, { erro: "Dados inválidos.", erros: [{ campo: "nome", mensagem: "O nome é obrigatório." }] }],
    });
    render(<FormSala />);

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Dados inválidos.");
    expect(screen.getByText("O nome é obrigatório.")).toBeInTheDocument();
  });

  it("403 mostra a mensagem de falta de permissão da API", async () => {
    apiFalsa({ "POST /api/salas": [403, { erro: "Não tens permissão para esta operação." }] });
    render(<FormSala />);

    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Não tens permissão para esta operação.");
  });
});

describe("Mensagem", () => {
  it("sem texto não mostra nada", () => {
    const { container } = render(<Mensagem tipo="erro" texto="" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("aviso é lido como status (não interrompe o leitor de ecrã)", () => {
    render(<Mensagem tipo="aviso" texto="Há alterações por guardar." />);
    expect(screen.getByRole("status")).toHaveClass("mensagem", "aviso");
  });
});

describe("Sessão expirada em qualquer pedido", () => {
  // App mínima: AuthProvider verdadeiro, a lista de salas (no backoffice e no guia) e o login
  function abrir(endereco: string) {
    render(
      <MemoryRouter initialEntries={[endereco]}>
        <AuthProvider>
          <Routes>
            <Route element={<RotaProtegida perfis={TODOS_OS_PERFIS} />}>
              <Route path="/backoffice/salas" element={<ListaSalas />} />
            </Route>
            <Route path="/guia/salas" element={<ListaSalas />} />
            <Route path="/backoffice/login" element={<Login />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );
  }

  it("com sessão: um 401 volta ao login com 'A sessão expirou.'", async () => {
    apiFalsa({
      "GET /api/me": [200, { user: { _id: "1", nome: "Marta", username: "gestor.demo", email: "g@example.com", perfil: "gestor", estado: "ativa" } }],
      "GET /api/salas": [401, { erro: "Sessão inválida ou expirada." }],
    });
    abrir("/backoffice/salas");

    expect(await screen.findByRole("heading", { name: "Iniciar sessão" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("A sessão expirou. Inicia sessão outra vez.");
  });

  it("sem sessão (visitante): um 401 só mostra o erro, não muda de página", async () => {
    apiFalsa({
      "GET /api/me": [401, { erro: "Sessão em falta. Faz login." }],
      "GET /api/salas": [401, { erro: "Sessão em falta. Faz login." }],
    });
    abrir("/guia/salas");

    expect(await screen.findByRole("alert")).toHaveTextContent("Sessão em falta. Faz login.");
    expect(screen.queryByRole("heading", { name: "Iniciar sessão" })).not.toBeInTheDocument();
  });
});