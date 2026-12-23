import { useState, type SubmitEvent } from "react";
import Campo from "../../components/Campo";
import GerarQrLogin from "../../components/GerarQrLogin";
import Mensagem from "../../components/Mensagem";
import { useAuth } from "../../hooks/useAuth";
import { useEnvio } from "../../hooks/useEnvio";
import { useTema } from "../../hooks/useTema";
import { NOMES_PERFIS } from "../../types/user";
import { alterarPassword, guardarPerfil } from "../../api/auth";

// Sessão expirada (401) não precisa de nada aqui: o cliente da API avisa o AuthProvider,
// que volta ao login com "A sessão expirou."

// "O meu perfil" (mockup bo-perfil): dados pessoais, password, tema e QR Code de login
export default function Perfil() {
  return (
    <section className="pagina">
      <h1>O meu perfil</h1>
      <div className="perfil-grelha">
        <DadosPessoais />
        <MudarPassword />
        <EscolherTema />
        <GerarQrLogin />
      </div>
    </section>
  );
}

function DadosPessoais() {
  const { user, atualizarUser } = useAuth();
  const [nome, setNome] = useState(user?.nome ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const { enviar, aEnviar, erro, erros, sucesso } = useEnvio();

  // Esta página só abre com sessão (RotaProtegida)
  if (!user) return null;

  async function aoSubmeter(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    await enviar(async () => {
      const resposta = await guardarPerfil(nome, email);
      atualizarUser(resposta.user); // o nome do menu atualiza logo
      return resposta.mensagem;
    });
  }

  return (
    <form className="cartao formulario" onSubmit={aoSubmeter} noValidate aria-labelledby="titulo-dados">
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

      <Mensagem tipo="erro" texto={erro} />
      <Mensagem tipo="sucesso" texto={sucesso} />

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
  const { enviar, aEnviar, erro, erros, mostrarErroCampo } = useEnvio();

  async function aoSubmeter(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();

    if (nova !== confirmar) {
      mostrarErroCampo("confirmar", "As passwords não são iguais.");
      return;
    }

    const correuBem = await enviar(async () => {
      const resposta = await alterarPassword(atual, nova);
      // A API terminou todas as sessões: é preciso fazer login com a nova password
      terminarSessao(resposta.mensagem);
    });
    if (!correuBem) setAtual("");
  }

  return (
    <form className="cartao formulario" onSubmit={aoSubmeter} noValidate aria-labelledby="titulo-password">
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

      <Mensagem tipo="erro" texto={erro} />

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