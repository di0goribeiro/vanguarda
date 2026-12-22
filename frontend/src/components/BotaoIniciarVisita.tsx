import { Link, useNavigate } from "react-router";
import Mensagem from "./Mensagem";
import { useEnvio } from "../hooks/useEnvio";
import { useSessao } from "../hooks/useSessao";

// "Iniciar visita": cria a sessão de visitante e abre as salas.
// Com a visita já iniciada passa a "Continuar visita".
export default function BotaoIniciarVisita() {
  const { dados, iniciar } = useSessao();
  const { enviar, aEnviar, erro } = useEnvio();
  const navigate = useNavigate();

  if (dados && !aEnviar) {
    return (
      <Link className="botao" to="/guia/salas">
        Continuar visita
      </Link>
    );
  }

  async function aoIniciar() {
    if (await enviar(iniciar)) navigate("/guia/salas");
  }

  return (
    <>
      <button type="button" className="botao" disabled={aEnviar} onClick={aoIniciar}>
        {aEnviar ? "A iniciar…" : "Iniciar visita"}
      </button>
      <Mensagem tipo="erro" texto={erro} />
    </>
  );
}