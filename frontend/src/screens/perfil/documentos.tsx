/** A aba Documentos do perfil: quem mexeu (a auditoria da criança). */
import { useEffect, useState } from 'react';
import { api } from '../../api';
import { dia, maisNovoEmCima } from '../../rotulos';
import { horaCurta } from './comum';

/**
 * O RASTRO DO REGISTRO DESTA CRIANÇA.
 *
 * Quem lê está na §7 e na policy `audit_select`: a coordenação na própria
 * casa, e o Gestor Geral nas oito. O bloco nem aparece para quem não alcança —
 * e não é por discrição: oferecer uma porta que o servidor vai recusar ensina
 * a pessoa a não confiar na tela.
 *
 * O NOME DE QUEM AGIU aparece em cada linha, como aparece em toda tela deste
 * sistema. O que não existe é o caminho inverso: não há busca por pessoa da
 * equipe, e não há contagem de nada. Um total ao lado de um nome é uma
 * avaliação que ninguém assinou.
 */
const LEEM_AUDITORIA = ['coordenador', 'gestor_geral', 'admin_tecnico'];

export function AuditoriaDoAcolhido({ personId, papel }: { personId: string; papel: string }) {
  const [linhas, setLinhas] = useState<{
    id: string; acao: string; codigo: string; quando: string; por: string;
    finalidade: string | null; detalhe: Record<string, unknown> }[] | null>(null);
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!aberto || linhas) return;
    let vivo = true;
    api<{ linhas: any[] }>(`/audit/person/${personId}?dias=90`)
      .then((d) => { if (vivo) setLinhas(d.linhas); })
      .catch((e) => { if (vivo) setErro(e instanceof Error ? e.message : 'Não foi possível abrir.'); });
    return () => { vivo = false; };
  }, [aberto, personId]);

  if (!LEEM_AUDITORIA.includes(papel)) return null;

  return (
    <>
      <div className="eyebrow">Quem mexeu no registro desta criança</div>
      {!aberto && (
        <p className="mutetxt">
          Últimos 90 dias, com o nome de quem agiu e a finalidade declarada, quando houve.{' '}
          Abrir esta lista também fica registrado. Ela mostra o que foi feito com o registro
          desta criança, e não o trabalho de cada colega.
        </p>
      )}
      {!aberto && (
        <button className="btn sec block" style={{ marginBottom: 12 }}
                onClick={() => setAberto(true)}>
          Ver o rastro dos últimos 90 dias
        </button>
      )}

      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {aberto && !linhas && !erro && <p className="mutetxt">Abrindo…</p>}

      {aberto && linhas && linhas.length === 0 && (
        <p className="mutetxt">
          Nada registrado nos últimos 90 dias. A lista vazia quer dizer que ninguém abriu nem
          alterou o registro dela no período — não que a auditoria esteja desligada.
        </p>
      )}

      {aberto && linhas && linhas.length > 0 && (
        <>
          <div className="stack">
            {maisNovoEmCima(linhas, (l) => l.quando).slice(0, 40).map((l) => (
              <div className="card" key={l.id}>
                <div className="row">
                  {/* A finalidade é o que separa "abriu" de "abriu e disse
                      para quê": ela pinta a linha, porque é o que alguém vai
                      procurar seis meses depois. */}
                  <span className={`pill ${l.finalidade ? 'c-med' : 'c-info'}`}>{l.acao}</span>
                  <span className="mutetxt grow">{l.por}</span>
                  <span className="mutetxt">{dia(l.quando)} {horaCurta(l.quando)}</span>
                </div>
                {l.finalidade && (
                  <div className="bloco"><small>Finalidade declarada</small>{l.finalidade}</div>
                )}
              </div>
            ))}
          </div>
          {linhas.length > 40 && (
            <p className="mutetxt">
              Mostrando as 40 mais recentes de {linhas.length}. Há mais atrás delas.
            </p>
          )}
          <button className="btn sec block" style={{ marginBottom: 12 }}
                  onClick={() => setAberto(false)}>Fechar o rastro</button>
        </>
      )}
    </>
  );
}
