import { describe, it, expect, afterEach, vi } from "vitest";
import {
  ErroApi,
  MENSAGEM_SEM_LIGACAO,
  api,
  enviarFicheiro,
  errosPorCampo,
  mensagemDeErro,
  quandoSessaoExpirar,
} from "../src/api/cliente";

// Troca o fetch por um falso que responde sempre o mesmo
function respostaFalsa(status: number, corpo: string | null) {
  const fetchFalso = vi.fn(async () => new Response(corpo, { status }));
  vi.stubGlobal("fetch", fetchFalso);
  return fetchFalso;
}

// Opções (2.º argumento) com que o fetch foi chamado
function opcoesDe(fetchFalso: ReturnType<typeof respostaFalsa>): RequestInit {
  return (fetchFalso.mock.calls[0] as unknown[])[1] as RequestInit;
}

// Corre o pedido e devolve o erro que ele lançou
async function erroDe(promessa: Promise<unknown>): Promise<ErroApi> {
  try {
    await promessa;
  } catch (err) {
    return err as ErroApi;
  }
  throw new Error("O pedido devia ter falhado");
}

afterEach(() => {
  vi.unstubAllGlobals();
  quandoSessaoExpirar(null);
});

describe("Pedidos", () => {
  it("GET devolve o JSON e envia o cookie da sessão (credentials)", async () => {
    const fetchFalso = respostaFalsa(200, JSON.stringify({ salas: [] }));

    const dados = await api.get("/api/salas");

    expect(dados).toEqual({ salas: [] });
    expect(fetchFalso).toHaveBeenCalledWith("/api/salas", expect.objectContaining({ method: "GET" }));
    expect(opcoesDe(fetchFalso).credentials).toBe("same-origin");
    expect(opcoesDe(fetchFalso).body).toBeUndefined();
  });

  it("POST envia o corpo em JSON", async () => {
    const fetchFalso = respostaFalsa(201, JSON.stringify({ mensagem: "Sala criada." }));

    await api.post("/api/salas", { nome: "Idade Média" });

    const opcoes = opcoesDe(fetchFalso);
    expect(opcoes.method).toBe("POST");
    expect(opcoes.headers).toEqual({ "Content-Type": "application/json" });
    expect(opcoes.body).toBe(JSON.stringify({ nome: "Idade Média" }));
  });

  it("resposta sem corpo (204) não dá erro", async () => {
    respostaFalsa(204, null);
    await expect(api.delete("/api/salas/1")).resolves.toBeNull();
  });

  it("enviarFicheiro manda o ficheiro no campo 'ficheiro', sem Content-Type JSON", async () => {
    const fetchFalso = respostaFalsa(201, JSON.stringify({ url: "/uploads/a.png" }));
    const ficheiro = new File(["png"], "espada.png", { type: "image/png" });

    await enviarFicheiro("/api/uploads/imagens", ficheiro);

    const opcoes = opcoesDe(fetchFalso);
    expect(opcoes.headers).toBeUndefined(); // o browser escreve o Content-Type com o boundary
    expect((opcoes.body as FormData).get("ficheiro")).toBeInstanceOf(File);
  });
});

describe("Erros", () => {
  it("erro da API: fica com a mensagem, o estado e os erros por campo", async () => {
    respostaFalsa(
      400,
      JSON.stringify({ erro: "Dados inválidos.", erros: [{ campo: "nome", mensagem: "O nome é obrigatório." }] })
    );

    const erro = await erroDe(api.post("/api/salas", {}));

    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro.status).toBe(400);
    expect(mensagemDeErro(erro)).toBe("Dados inválidos.");
    expect(errosPorCampo(erro)).toEqual({ nome: "O nome é obrigatório." });
  });

  it.each([
    [403, "Não tens permissão para esta operação."],
    [404, "Não encontrado."],
    [429, "Demasiados pedidos. Espera um pouco e tenta outra vez."],
    [502, "O servidor teve um problema. Tenta daqui a pouco."],
  ])("%i sem JSON (ex.: proxy sem backend) mostra uma mensagem clara", async (status, mensagem) => {
    respostaFalsa(status, "Bad Gateway");

    const erro = await erroDe(api.get("/api/salas"));

    expect(erro.status).toBe(status);
    expect(erro.message).toBe(mensagem);
  });

  it("sem ligação ao servidor: status 0 e mensagem clara", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    const erro = await erroDe(api.get("/api/salas"));

    expect(erro.status).toBe(0);
    expect(erro.message).toBe(MENSAGEM_SEM_LIGACAO);
  });

  it("pedido cancelado não é mostrado como erro da API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("Cancelado", "AbortError")));
    const controlo = new AbortController();
    controlo.abort();

    const erro = await erroDe(api.get("/api/salas", { signal: controlo.signal }));

    expect(erro).not.toBeInstanceOf(ErroApi);
  });

  it("errosPorCampo fica só com o primeiro erro de cada campo", () => {
    const erro = new ErroApi("Dados inválidos.", 400, [
      { campo: "email", mensagem: "Email inválido." },
      { campo: "email", mensagem: "Outro erro." },
    ]);
    expect(errosPorCampo(erro)).toEqual({ email: "Email inválido." });
  });

  it("erro que não veio da API dá uma mensagem geral", () => {
    expect(mensagemDeErro(new Error("x"))).toBe("Ocorreu um erro. Tenta outra vez.");
    expect(errosPorCampo(new Error("x"))).toEqual({});
  });
});

describe("Sessão expirada (401)", () => {
  it("avisa quem estiver registado", async () => {
    respostaFalsa(401, JSON.stringify({ erro: "Sessão inválida ou expirada." }));
    const aviso = vi.fn();
    quandoSessaoExpirar(aviso);

    await erroDe(api.get("/api/users"));

    expect(aviso).toHaveBeenCalledTimes(1);
  });

  it("pedidos com avisarSessao: false (login, /api/me, logout) não avisam", async () => {
    respostaFalsa(401, JSON.stringify({ erro: "Username ou password errados." }));
    const aviso = vi.fn();
    quandoSessaoExpirar(aviso);

    const erro = await erroDe(api.post("/api/auth/login", {}, { avisarSessao: false }));

    expect(erro.message).toBe("Username ou password errados.");
    expect(aviso).not.toHaveBeenCalled();
  });
});