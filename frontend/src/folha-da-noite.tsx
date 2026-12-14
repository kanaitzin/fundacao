/**
 * A FOLHA DA NOITE (fase 357, decidido pelo dono em 06/12).
 *
 * Às 3h, quem está sozinho no plantão precisa do telefone do Conselho Tutelar de
 * plantão, do sobreaviso da técnica e da coordenação, e do que fazer quando falta luz
 * ou água. Cada casa escreve a sua folha, sem lista fixa: quem escreve é a equipe
 * técnica e a coordenação da casa, e a Subgerência. Toda a equipe da casa lê aqui, no
 * Dia da Casa, e imprime para a parede (a folha aberta sai no papel, regra da fase 340).
 *
 * À noite o cartão recolhido tem o Ligar do primeiro telefone na linha do título, para
 * ligar com um toque, e o resto em Ver os telefones; de dia, numa linha. Aberto inteiro à noite ele ocupava
 * mais de 700 px no celular e empurrava a linha do dia (achado na fase 358).
 * Cada gravação é uma versão nova; vale a mais nova, e a de antes fica guardada.
 */
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { Icone } from './icones';
import { OQueFalta } from './o-que-falta';
import {
  LIMITES_DA_FOLHA_DA_NOITE as L, numeroParaLigar, oQueFaltaNaFolhaDaNoite,
} from '../../backend/src/modules/houses/folha-da-noite.regra';
import type { OrientacaoDaNoite, TelefoneDaNoite } from '../../backend/src/modules/houses/folha-da-noite.regra';

export interface FolhaDaNoiteDados {
  versao: string | null;
  telefones: TelefoneDaNoite[];
  orientacoes: OrientacaoDaNoite[];
  escritaPor: string | null;
  escritaEm: string | null;
  versoes: number;
  podeEscrever: boolean;
}

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', {
  timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

function ListaDeTelefones({ telefones }: { telefones: TelefoneDaNoite[] }) {
  return (
    <ul className="folha-noite-telefones">
      {telefones.map((t, i) => {
        const ligar = numeroParaLigar(t.numero);
        return (
        <li key={i}>
          <span className="grow">
            <b>{t.nome}</b>
            {t.nota && <small className="mutetxt"> {t.nota}</small>}
          </span>
          {ligar
            ? <a className="folha-noite-numero" href={`tel:${ligar}`}>{t.numero}</a>
            : <span className="folha-noite-numero">{t.numero}</span>}
        </li>
        );
      })}
    </ul>
  );
}

export function FolhaDaNoite({ houseId, noite, casaLabel }: { houseId: string; noite: boolean; casaLabel?: string }) {
  const [dados, setDados] = useState<FolhaDaNoiteDados | null>(null);
  const [carregou, setCarregou] = useState(false);
  const [vendo, setVendo] = useState(false);
  const [escrevendo, setEscrevendo] = useState(false);
  const [aberta, setAberta] = useState(false);

  const carregar = useCallback(() => {
    api<FolhaDaNoiteDados>(`/houses/${houseId}/folha-da-noite`)
      .then((d) => setDados(d)).catch(() => setDados(null)).finally(() => setCarregou(true));
  }, [houseId]);
  useEffect(() => { setCarregou(false); carregar(); }, [carregar]);

  if (!carregou || !dados) return null;
  const vazia = dados.telefones.length + dados.orientacoes.length === 0;
  if (vazia && !dados.podeEscrever) {
    return (
      <section className="card folha-da-noite" aria-labelledby="t-folha-noite">
        <h3 id="t-folha-noite" className="row" style={{ gap: 8, alignItems: 'center' }}>
          <Icone nome="lua" /> A folha da noite
        </h3>
        <p className="mutetxt">A casa ainda não tem a folha da noite. Quem escreve é a equipe técnica e a coordenação.</p>
      </section>
    );
  }

  return (
    <section className={`card folha-da-noite${!vazia && !aberta ? ' recolhida' : ''}`} aria-labelledby="t-folha-noite">
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <h3 id="t-folha-noite" className="grow row" style={{ gap: 8, alignItems: 'center', margin: 0 }}>
          <Icone nome="lua" /> A folha da noite
        </h3>
        {/* À noite, recolhida, o primeiro telefone fica na mesma linha, para ligar
            com um toque sem empurrar a lista do dia (fase 358). */}
        {!vazia && !aberta && noite && dados.telefones[0] && (() => {
          const t = dados.telefones[0];
          const ligar = numeroParaLigar(t.numero);
          return ligar
            ? <a className="btn sm folha-noite-ligar" href={`tel:${ligar}`} title={`${t.nome}: ${t.numero}`}
                aria-label={`Ligar para ${t.nome}, ${t.numero}`}><Icone nome="telefone" /></a>
            : null;
        })()}
        {!vazia && (
          <button className="btn sm sec" aria-expanded={aberta} onClick={() => setAberta(!aberta)}
                  aria-label={aberta ? 'Recolher' : 'Ver os telefones'}>
            {/* A 360 px o título saía cortado, "A folha da noit" (fase 379): no celular
                estreito o botão diz só Telefones, e o título cabe inteiro. */}
            {aberta ? 'Recolher' : <><span className="rotulo-longo">Ver os telefones</span><span className="rotulo-curto" aria-hidden="true">Telefones</span></>}
          </button>
        )}
      </div>
      {vazia
        ? <p className="mutetxt">A casa ainda não tem a folha da noite: os telefones e o que fazer em cada situação, para quem está no plantão.</p>
        : aberta && (
          <>
            {dados.telefones.length > 0 && <ListaDeTelefones telefones={dados.telefones} />}
            {dados.orientacoes.length > 0 && (
              <p className="mutetxt">
                O que fazer: {dados.orientacoes.map((g) => g.titulo).join(', ')}.
              </p>
            )}
          </>
        )}
      {(aberta || dados.podeEscrever) && (
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        {!vazia && aberta && (
          <button data-acolhe-entra="" className="btn sm sec" onClick={() => setVendo(true)}>
            Ver e imprimir
          </button>
        )}
        {dados.podeEscrever && (
          <button data-acolhe-abre="" className="btn sm" onClick={() => setEscrevendo(true)}>
            {vazia ? 'Escrever a folha da noite' : 'Mudar a folha da noite'}
          </button>
        )}
      </div>
      )}
      {vendo && <VerAFolha dados={dados} casaLabel={casaLabel} onFechar={() => setVendo(false)} />}
      {escrevendo && (
        <EscreverAFolha houseId={houseId} dados={dados} onFechar={() => setEscrevendo(false)}
          onGravou={(d) => { setDados(d); setEscrevendo(false); }} />
      )}
    </section>
  );
}

function VerAFolha({ dados, casaLabel, onFechar }: { dados: FolhaDaNoiteDados; casaLabel?: string; onFechar: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onFechar]);
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-ver-folha-noite"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet folha-da-noite-papel">
        <h3 id="t-ver-folha-noite">A folha da noite{casaLabel ? ` · ${casaLabel}` : ''}</h3>
        {dados.telefones.length > 0 && (
          <>
            <h4>Telefones</h4>
            <ListaDeTelefones telefones={dados.telefones} />
          </>
        )}
        {dados.orientacoes.length > 0 && (
          <>
            <h4>O que fazer</h4>
            {dados.orientacoes.map((g, i) => (
              <div key={i} className="folha-noite-orientacao">
                <b>{g.titulo}</b>
                <p style={{ whiteSpace: 'pre-wrap', margin: '4px 0 0' }}>{g.texto}</p>
              </div>
            ))}
          </>
        )}
        {dados.escritaEm && (
          <p className="mutetxt">
            Escrita por {dados.escritaPor ?? 'a equipe da casa'} em {quando(dados.escritaEm)}.
          </p>
        )}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Fechar</button>
          <button className="btn grow" onClick={() => window.print()}>Imprimir</button>
        </div>
      </div>
    </div>
  );
}

const telefoneVazio = (): TelefoneDaNoite => ({ nome: '', numero: '', nota: '' });
const orientacaoVazia = (): OrientacaoDaNoite => ({ titulo: '', texto: '' });

function EscreverAFolha({ houseId, dados, onFechar, onGravou }: {
  houseId: string; dados: FolhaDaNoiteDados; onFechar: () => void;
  onGravou: (d: FolhaDaNoiteDados) => void;
}) {
  const [telefones, setTelefones] = useState<TelefoneDaNoite[]>(
    dados.telefones.length ? dados.telefones.map((t) => ({ ...t, nota: t.nota ?? '' })) : [telefoneVazio()]);
  const [orientacoes, setOrientacoes] = useState<OrientacaoDaNoite[]>(
    dados.orientacoes.length ? dados.orientacoes.map((g) => ({ ...g })) : [orientacaoVazia()]);
  const [erro, setErro] = useState('');

  /* A linha toda em branco não conta: quem abriu e não usou a linha nova não é cobrado por ela. */
  const tels = telefones.filter((t) => (t.nome + t.numero + (t.nota ?? '')).trim());
  const oris = orientacoes.filter((g) => (g.titulo + g.texto).trim());
  const falta = [
    tels.length + oris.length === 0 && 'escrever ao menos um telefone ou uma orientação',
    tels.some((t) => t.nome.trim().length < 2 || t.numero.trim().length < 3) && 'completar o nome e o número de cada telefone',
    oris.some((g) => g.titulo.trim().length < 2 || g.texto.trim().length < 2) && 'completar a situação e o que fazer de cada orientação',
  ];
  const daRegra = falta.some(Boolean) ? null : oQueFaltaNaFolhaDaNoite(tels, oris);

  const mudarTel = (i: number, campo: keyof TelefoneDaNoite, v: string) =>
    setTelefones((xs) => xs.map((t, j) => (j === i ? { ...t, [campo]: v } : t)));
  const mudarOri = (i: number, campo: keyof OrientacaoDaNoite, v: string) =>
    setOrientacoes((xs) => xs.map((g, j) => (j === i ? { ...g, [campo]: v } : g)));

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-escrever-folha-noite"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-escrever-folha-noite">A folha da noite da casa</h3>
        <p className="mutetxt">
          Os telefones e o que fazer em cada situação, para quem está no plantão. Gravar faz uma
          versão nova; a de antes fica guardada, com quem escreveu.
        </p>
        <p className="notice c-warn">
          Esta folha vai para a parede e é lida por toda a equipe. Não escreva nome de criança,
          diagnóstico nem remédio de alguém. Prefira o número do plantão ao celular pessoal.
        </p>

        <h4>Telefones</h4>
        {telefones.map((t, i) => (
          <fieldset key={i} className="folha-noite-linha">
            <legend className="mutetxt">Telefone {i + 1}</legend>
            <label className="f" htmlFor={`fn-nome-${i}`}>De quem</label>
            <input id={`fn-nome-${i}`} className="field" value={t.nome} maxLength={L.nome[1]}
                   placeholder="Ex.: Conselho Tutelar de plantão" onChange={(e) => mudarTel(i, 'nome', e.target.value)} />
            <label className="f" htmlFor={`fn-numero-${i}`}>Número</label>
            <input id={`fn-numero-${i}`} className="field" type="tel" value={t.numero} maxLength={L.numero[1]}
                   placeholder="Ex.: (51) 0000-0000" onChange={(e) => mudarTel(i, 'numero', e.target.value)} />
            <label className="f" htmlFor={`fn-nota-${i}`}>Observação <small>opcional</small></label>
            <input id={`fn-nota-${i}`} className="field" value={t.nota ?? ''} maxLength={L.nota}
                   placeholder="Ex.: só depois das 22h" onChange={(e) => mudarTel(i, 'nota', e.target.value)} />
            <button className="btn sm sec" aria-label={`Tirar o telefone ${i + 1}`}
                    onClick={() => setTelefones((xs) => xs.filter((_, j) => j !== i))}>Tirar</button>
          </fieldset>
        ))}
        {telefones.length < L.telefones && (
          <button className="btn sm sec" onClick={() => setTelefones((xs) => [...xs, telefoneVazio()])}>
            Acrescentar telefone
          </button>
        )}

        <h4>O que fazer</h4>
        {orientacoes.map((g, i) => (
          <fieldset key={i} className="folha-noite-linha">
            <legend className="mutetxt">Orientação {i + 1}</legend>
            <label className="f" htmlFor={`fn-titulo-${i}`}>A situação</label>
            <input id={`fn-titulo-${i}`} className="field" value={g.titulo} maxLength={L.titulo[1]}
                   placeholder="Ex.: Faltou luz" onChange={(e) => mudarOri(i, 'titulo', e.target.value)} />
            <label className="f" htmlFor={`fn-texto-${i}`}>O que fazer</label>
            <textarea id={`fn-texto-${i}`} value={g.texto} maxLength={L.texto[1]}
                      onChange={(e) => mudarOri(i, 'texto', e.target.value)} />
            <button className="btn sm sec" aria-label={`Tirar a orientação ${i + 1}`}
                    onClick={() => setOrientacoes((xs) => xs.filter((_, j) => j !== i))}>Tirar</button>
          </fieldset>
        ))}
        {orientacoes.length < L.orientacoes && (
          <button className="btn sm sec" onClick={() => setOrientacoes((xs) => [...xs, orientacaoVazia()])}>
            Acrescentar orientação
          </button>
        )}

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {daRegra && <div className="notice c-warn" role="status">{daRegra}</div>}
        <OQueFalta itens={falta} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={falta.some(Boolean) || !!daRegra}
                  onClick={async () => {
                    try {
                      onGravou(await api<FolhaDaNoiteDados>(`/houses/${houseId}/folha-da-noite`, {
                        method: 'POST',
                        body: JSON.stringify({
                          versao: dados.versao,
                          telefones: tels.map((t) => ({ nome: t.nome, numero: t.numero, ...(t.nota?.trim() ? { nota: t.nota } : {}) })),
                          orientacoes: oris,
                        }),
                      }));
                    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível gravar.'); }
                  }}>Gravar a folha da noite</button>
        </div>
      </div>
    </div>
  );
}
