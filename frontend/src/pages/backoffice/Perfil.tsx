import { useState, type SubmitEvent } from "react";
import Campo from "../../components/Campo";
import { useAuth } from "../../hooks/useAuth";
import { useTema } from "../../hooks/useTema";
import { NOMES_PERFIS } from "../../types/user";
import { ErroApi, alterarPassword, errosPorCampo, guardarPerfil, mensagemDeErro } from "../../api/auth";

// Sessão expirada (401): a API já não aceita o cookie
function sessaoExpirou(err: unknown) {
  return err instanceof ErroApi && err.status === 401;
}

const MENSAGEM_EXPIROU = "A sessão expirou. Inicia sessão outra vez.";

// "O meu perfil" (mockup bo-perfil): dados pessoais, password e tema
export default function Perfil() {
  return (
    <section className="pagina">
      <h1>O meu perfil</h1>
      <div className="perfil-grelha">
        <DadosPessoais />
        <MudarPassword />
        <EscolherTema />
      </div>
    </section>
  );
}

function DadosPessoais() {
  const { user, atualizarUser, terminarSessao } = useAuth();
  const [nome, setNome] = useState(user?.nome ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  // Esta página só abre com sessão (RotaProtegida)
  if (!user) return null;

  async function enviar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setErros({});
    setErro("");
    setSucesso("");
    setAEnviar(true);
    try {
      const resposta = await guardarPerfil(nome, email);
      atualizarUser(resposta.user); // o nome do menu atualiza logo
      setSucesso(resposta.mensagem);
    } catch (err) {
      if (sessaoExpirou(err)) {
        terminarSessao(MENSAGEM_EXPIROU);
        return;
      }
      setErros(errosPorCampo(err));
      setErro(mensagemDeErro(err));
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <form className="cartao formulario" onSubmit={enviar} noValidate aria-labelledby="titulo-dados">
      <h2 id="titulo-dados">Dados pessoais</h2>
      <div className="grelha-2">
        <Campo
          rotulo="Nome"
          autoComplete="name"
          required
          maxLength={50}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          erro={erros.nome}
        />
        <Campo
          rotulo="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          erro={erros.email}
        />
      </div>
      <p className="mut">
        Username: {user.username} · Perfil: {NOMES_PERFIS[user.perfil]}
      </p>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {sucesso && (
        <p className="sucesso" role="status">
          {sucesso}
        </p>
      )}

      <button className="botao pequeno" type="submit" disabled={aEnviar}>
        {aEnviar ? "A guardar…" : "Guardar"}
      </button>
    </form>
  );
}

function MudarPassword() {
  const { terminarSessao } = useAuth();
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  async function enviar(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setErros({});
    setErro("");

    if (nova !== confirmar) {
      setErros({ confirmar: "As passwords não são iguais." });
      return;
    }

    setAEnviar(true);
    try {
      const resposta = await alterarPassword(atual, nova);
      // A API terminou todas as sessões: é preciso fazer login com a nova password
      terminarSessao(resposta.mensagem);
    } catch (err) {
      if (sessaoExpirou(err)) {
        terminarSessao(MENSAGEM_EXPIROU);
        return;
      }
      setErros(errosPorCampo(err));
      setErro(mensagemDeErro(err));
      setAtual("");
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <form className="cartao formulario" onSubmit={enviar} noValidate aria-labelledby="titulo-password">
      <h2 id="titulo-password">Alterar password</h2>
      <Campo
        rotulo="Password atual"
        type="password"
        autoComplete="current-password"
        required
        value={atual}
        onChange={(e) => setAtual(e.target.value)}
        erro={erros.passwordAtual}
      />
      <div className="grelha-2">
        <Campo
          rotulo="Nova password"
          type="password"
          autoComplete="new-password"
          required
          maxLength={72}
          ajuda="Mínimo 8 caracteres, com letras e números."
          value={nova}
          onChange={(e) => setNova(e.target.value)}
          erro={erros.passwordNova}
        />
        <Campo
          rotulo="Confirmar nova password"
          type="password"
          autoComplete="new-password"
          required
          maxLength={72}
          value={confirmar}
          onChange={(e) => setConfirmar(e.target.value)}
          erro={erros.confirmar}
        />
      </div>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <button className="botao pequeno" type="submit" disabled={aEnviar}>
        {aEnviar ? "A alterar…" : "Alterar password"}
      </button>
    </form>
  );
}

// Botões Claro / Escuro (o mesmo ThemeContext do botão do topo)
function EscolherTema() {
  const { tema, escolherTema } = useTema();

  return (
    <div className="cartao linha">
      <p className="ocupa">
        <b>Tema</b>
        <br />
        <span className="mut">A tua preferência fica guardada.</span>
      </p>
      <button
        type="button"
        className={tema === "claro" ? "chip ativo" : "chip"}
        aria-pressed={tema === "claro"}
        onClick={() => escolherTema("claro")}
      >
        Claro
      </button>
      <button
        type="button"
        className={tema === "escuro" ? "chip ativo" : "chip"}
        aria-pressed={tema === "escuro"}
        onClick={() => escolherTema("escuro")}
      >
        Escuro
      </button>
    </div>
  );
}