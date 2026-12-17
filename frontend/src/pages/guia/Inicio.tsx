import { useState } from "react";
import Carregando from "../../components/Carregando";
import Mensagem from "../../components/Mensagem";
import { useApi } from "../../hooks/useApi";
import { URL_MUSEU } from "../../api/museu";
import type { Museu } from "../../types/museu";

// Início do guia: apresentação do museu.
// Mostra o que o Administrador guardou em "Dados do museu".
// As salas, a pesquisa e o "Iniciar visita" entram na T36.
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
            <img src={imagem.url} alt={`Imagem de apresentação do ${nome}`} onError={() => setImagemFalhou(true)} />
            {imagem.creditos && <figcaption>Fonte: {imagem.creditos}</figcaption>}
          </figure>
        )}
        <h1 className="titulo-museu">{nome}</h1>
        <p className="descricao-museu">{descricao}</p>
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