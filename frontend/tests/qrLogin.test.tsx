import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import jsQR from "jsqr";
import { ThemeProvider } from "../src/contexts/ThemeProvider";
import { AuthProvider } from "../src/contexts/AuthProvider";
import AppRoutes from "../src/routes/AppRoutes";
import type { User } from "../src/types/user";

// Nos testes não há câmara: o jsQR é falso e "lê" o que cada teste mandar
vi.mock("jsqr", () => ({ default: vi.fn() }));

const GESTOR: User = {
  _id: "1",
  nome: "Marta Gomes",
  username: "gestor.demo",
  email: "gestor.demo@example.com",
  perfil: "gestor",
  estado: "ativa",
};
const TOKEN = "a".repeat(43);
const SEM_SESSAO: [number, object] = [401, { erro: "Sessão em falta. Faz login." }];
const IMAGEM = "data:image/png;base64,AAAA";

// Respostas falsas da API: "MÉTODO /url" -> [status, corpo]
function apiFalsa(respostas: Record<string, [number, object]>) {
  const fetchFalso = vi.fn(async (url: string, opcoes?: RequestInit) => {
    const [status, corpo] = respostas[`${opcoes?.method ?? "GET"} ${url}`] ?? [404, { erro: "Rota não encontrada." }];
    return new Response(JSON.stringify(corpo), { status });
  });
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

function pedidosA(fetchFalso: ReturnType<typeof apiFalsa>, url: string) {
  return fetchFalso.mock.calls.filter(([u]) => u === url);
}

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

const pararFaixa = vi.fn(); // chamada quando a câmara é desligada

// Câmara falsa. Com um erro, faz de conta que o browser a recusou.
function camaraFalsa(erro?: string) {
  const getUserMedia = vi.fn(async () => {
    if (erro) throw Object.assign(new Error(), { name: erro });
    return { getTracks: () => [{ stop: pararFaixa }] };
  });
  vi.stubGlobal("navigator", { ...navigator, mediaDevices: { getUserMedia } });
}

// O que o jsQR encontra na imagem (null = nenhum código)
function codigoNaImagem(texto: string | null) {
  vi.mocked(jsQR).mockReturnValue(texto === null ? null : ({ data: texto } as ReturnType<typeof jsQR>));
}

function ativarCamara() {
  fireEvent.click(screen.getByRole("button", { name: "Ativar câmara" }));
}

beforeEach(() => {
  localStorage.clear();
  pararFaixa.mockClear();
  codigoNaImagem(null);

  // O jsdom não tem vídeo nem canvas
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(4);
  vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(4);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: () => {},
    getImageData: () => ({ data: new Uint8ClampedArray(64), width: 4, height: 4 }),
  } as unknown as null);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Entrar com QR Code (login)", () => {
  it("lê o código, entra no backoffice e desliga a câmara", async () => {
    const api = apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/qr/login": [200, { mensagem: "Login feito.", user: GESTOR }],
    });
    camaraFalsa();
    codigoNaImagem(TOKEN);
    await abrir("/backoffice/login");

    ativarCamara();

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    const pedidos = pedidosA(api, "/api/auth/qr/login");
    expect(pedidos).toHaveLength(1);
    expect(JSON.parse(String(pedidos[0][1]?.body))).toEqual({ token: TOKEN });
    expect(pararFaixa).toHaveBeenCalled();
  });

  it("código expirado ou já usado: mostra o erro e deixa tentar outra vez", async () => {
    apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/qr/login": [401, { erro: "Código inválido, expirado ou já usado. Gera um novo no Perfil." }],
    });
    camaraFalsa();
    codigoNaImagem(TOKEN);
    await abrir("/backoffice/login");

    ativarCamara();

    expect(await screen.findByRole("alert")).toHaveTextContent("Código inválido, expirado ou já usado.");
    expect(screen.getByRole("button", { name: "Ativar câmara" })).toBeEnabled();
  });

  it("QR Code que não é de login: mostra a mensagem da API", async () => {
    apiFalsa({
      "GET /api/me": SEM_SESSAO,
      "POST /api/auth/qr/login": [
        400,
        { erro: "Dados inválidos.", erros: [{ campo: "token", mensagem: "Este QR Code não é de login." }] },
      ],
    });
    camaraFalsa();
    codigoNaImagem("http://localhost:5173/guia/pontos/1");
    await abrir("/backoffice/login");

    ativarCamara();

    expect(await screen.findByRole("alert")).toHaveTextContent("Este QR Code não é de login.");
  });

  it.each([
    ["NotAllowedError", "Sem permissão para usar a câmara."],
    ["NotFoundError", "Não foi encontrada nenhuma câmara"],
    ["NotReadableError", "Não foi possível abrir a câmara."],
  ])("câmara com %s: explica o que se passou", async (erro, mensagem) => {
    apiFalsa({ "GET /api/me": SEM_SESSAO });
    camaraFalsa(erro);
    await abrir("/backoffice/login");

    ativarCamara();

    expect(await screen.findByRole("alert")).toHaveTextContent(mensagem);
    expect(screen.getByRole("button", { name: "Ativar câmara" })).toBeInTheDocument();
  });

  it("Desligar câmara para a imagem e não envia nada", async () => {
    const api = apiFalsa({ "GET /api/me": SEM_SESSAO });
    camaraFalsa();
    await abrir("/backoffice/login");

    ativarCamara();
    await waitFor(() => expect(jsQR).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Desligar câmara" }));

    expect(pararFaixa).toHaveBeenCalled();
    expect(pedidosA(api, "/api/auth/qr/login")).toHaveLength(0);
  });

  it("sair da página desliga a câmara", async () => {
    apiFalsa({ "GET /api/me": SEM_SESSAO });
    camaraFalsa();
    await abrir("/backoffice/login");

    ativarCamara();
    await waitFor(() => expect(jsQR).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("link", { name: "Pedir registo" }));

    await waitFor(() => expect(pararFaixa).toHaveBeenCalled());
  });
});

describe("Entrar noutro dispositivo (perfil)", () => {
  it("só gera o código quando se carrega no botão", async () => {
    const api = apiFalsa({
      "GET /api/me": [200, { user: GESTOR }],
      "POST /api/auth/qr": [201, { imagem: IMAGEM, segundos: 60 }],
    });
    await abrir("/backoffice/perfil");
    expect(pedidosA(api, "/api/auth/qr")).toHaveLength(0);

    fireEvent.click(await screen.findByRole("button", { name: "Gerar código" }));

    expect(await screen.findByRole("img", { name: "QR Code de login temporário" })).toHaveAttribute("src", IMAGEM);
    expect(screen.getByText("Expira em 1:00")).toBeInTheDocument();
  });

  it("conta os segundos e esconde o código quando expira", async () => {
    apiFalsa({
      "GET /api/me": [200, { user: GESTOR }],
      "POST /api/auth/qr": [201, { imagem: IMAGEM, segundos: 60 }],
    });
    await abrir("/backoffice/perfil");
    const botao = await screen.findByRole("button", { name: "Gerar código" });

    vi.useFakeTimers();
    fireEvent.click(botao);
    await act(() => vi.advanceTimersByTimeAsync(0)); // deixa chegar a resposta da API
    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(screen.getByText("Expira em 0:52")).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(52_000));
    expect(screen.queryByRole("img", { name: "QR Code de login temporário" })).not.toBeInTheDocument();
    expect(screen.getByText("O código expirou. Gera um novo.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gerar novo código" })).toBeInTheDocument();
  });

  it("erro da API aparece no cartão", async () => {
    apiFalsa({
      "GET /api/me": [200, { user: GESTOR }],
      "POST /api/auth/qr": [500, { erro: "Erro interno do servidor" }],
    });
    await abrir("/backoffice/perfil");

    fireEvent.click(await screen.findByRole("button", { name: "Gerar código" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Erro interno do servidor");
  });
});