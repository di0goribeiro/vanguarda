import { useState } from "react";
import { Link } from "react-router";
import BotaoIniciarVisita from "../../components/BotaoIniciarVisita";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import { useApi } from "../../hooks/useApi";
import { useSessao } from "../../hooks/useSessao";
import { URL_MUSEU } from "../../api/museu";
import { URL_SALAS_GUIA } from "../../api/salas";
import type { Museu } from "../../types/museu";
import { nomePiso, numeroRomano, textoPecas, type ListaSalas } from "../../types/sala";
import { vistasNaSala } from "../../types/visita";

// Início do guia: apresentação do museu, "Iniciar visita" e as salas.
// Mostra o que o Administrador guardou em "Dados do museu" e as salas publicadas.
export default function Inicio() {
  const { dados, erro, status, aCarregar, recarregar } = useApi<{ museu: Museu }>(URL_MUSEU);
  const [imagemFalhou, setImagemFalhou] = useState(false); // ficheiro da imagem não existe

  if (aCarregar) return <Carregando />;

  if (status === 404) {
    return (
      <section className="pagina">
        <h1>Bem-vindo</h1>
        <p className="mut">O guia do museu ainda está a ser preparado. Volta mais tarde.</p>
      </section>
    );
  }

  if (erro || !dados) {
    return (
      <section className="pagina">
        <h1>Início</h1>
        <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />
      </section>
    );
  }

  const { nome, descricao, contactos, horario, imagem } = dados.museu;
  const temInformacoes = horario || contactos?.morada || contactos?.email || contactos?.telefone;

  return (
    <div className="guia-inicio">
      <section className="guia-inicio-principal">
        {imagem?.url && !imagemFalhou && (
          <figure className="imagem-museu">
            <img src={imagem.url} alt={`Imagem de apresentação do ${nome}`} fetchPriority="high" onError={() => setImagemFalhou(true)} />
            {imagem.creditos && <figcaption>Fonte: {imagem.creditos}</figcaption>}
          </figure>
        )}
        <h1 className="titulo-museu">{nome}</h1>
        <p className="descricao-museu">{descricao}</p>
        <div className="linha">
          <BotaoIniciarVisita />
          <Link className="botao secundario" to="/guia/percursos">
            Ver percursos
          </Link>
        </div>
        <SalasDoMuseu />
      </section>

      {temInformacoes && (
        <aside className="cartao info-museu" aria-label="Informações do museu">
          {horario && (
            <>
              <h2>Horário</h2>
              <p>{horario}</p>
            </>
          )}
          {contactos?.morada && (
            <>
              <h2>Morada</h2>
              <p>{contactos.morada}</p>
            </>
          )}
          {(contactos?.email || contactos?.telefone) && (
            <>
              <h2>Contacto</h2>
              {contactos.email && (
                <p>
                  <a href={`mailto:${contactos.email}`}>{contactos.email}</a>
                </p>
              )}
              {contactos.telefone && (
                <p>
                  <a href={`tel:${contactos.telefone.replace(/\s/g, "")}`}>{contactos.telefone}</a>
                </p>
              )}
            </>
          )}
        </aside>
      )}
    </div>
  );
}

// Lista "As salas": cada sala abre o ecrã Salas já com essa sala escolhida
function SalasDoMuseu() {
  const { dados, erro, aCarregar, recarregar } = useApi<ListaSalas>(URL_SALAS_GUIA);
  const { dados: visita } = useSessao();

  if (aCarregar) return <Carregando texto="A carregar as salas…" />;
  if (erro || !dados) return <Mensagem tipo="erro" texto={erro} aoTentarOutraVez={recarregar} />;
  if (dados.salas.length === 0) return null; // ainda não há salas publicadas

  return (
    <section className="salas-inicio" aria-labelledby="titulo-salas">
      <h2 id="titulo-salas">As salas</h2>
      <ul className="lista-salas">
        {dados.salas.map((sala, i) => (
          <li key={sala._id}>
            <Link to={`/guia/salas?sala=${encodeURIComponent(sala._id)}`}>
              <span className="numero-sala" aria-hidden="true">
                {numeroRomano(i + 1)}
              </span>
              <span className="sala-texto">
                <b>{sala.nome}</b>
                <span className="mut">
                  {nomePiso(sala.piso)} · {textoPecas(sala.pontosPublicados ?? 0)}
                </span>
              </span>
              {/* Com a visita iniciada: peças vistas / total */}
              {visita && (
                <span className="etiqueta">
                  {vistasNaSala(visita, sala)}/{sala.pontosPublicados ?? 0}
                  <span className="so-leitor"> peças vistas</span>
                </span>
              )}
              <span aria-hidden="true">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}