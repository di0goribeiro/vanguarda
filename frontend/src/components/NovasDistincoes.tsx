import { Link } from "react-router";
import CartaoDistincao from "./CartaoDistincao";
import type { Distincao } from "../types/visita";

// Aviso logo a seguir a ganhar uma distinção (ao marcar um ponto ou responder a um desafio).
// role="status": o leitor de ecrã anuncia-o sem ser preciso procurar.
export default function NovasDistincoes({ distincoes }: { distincoes: Distincao[] }) {
  return (
    <div role="status">
      {distincoes.length > 0 && (
        <div className="novas-distincoes">
          <b>Ganhaste uma distinção!</b>
          {distincoes.map((distincao) => (
            <CartaoDistincao key={distincao._id} distincao={distincao} />
          ))}
          <Link to="/guia/visita">Ver a minha visita</Link>
        </div>
      )}
    </div>
  );
}