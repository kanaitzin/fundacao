import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { entregarArquivo } from './documentos';
import { OQueFalta } from './o-que-falta';
import { useAosPoucos } from './aos-poucos';
import { dia } from './rotulos';
import { quantos } from '../../backend/src/kernel/common/quantos';
import { TIPOS_DA_HISTORIA } from '../../backend/src/modules/reports/rotulos-dos-registros';

/**
 * A HISTÓRIA DA CRIANÇA EM ORDEM DE DATA (fase 369, pedido do dono em 09/12: *quero um
 * relatório com ordem de data de toda a vivência da criança [...] antes de montar, poder
 * escolher o que vai, tirando algumas partes*; e *vai com os 5 anos, mas quem solicitar pode
 * escolher o que tirar*).
 *
 * A prévia traz cada registro que vai entrar, do mais antigo ao mais recente, ano por ano.
 * Quem gera desmarca um tipo inteiro, um ano inteiro ou um registro só, e o papel diz quantos
 * foram tirados. Sem data, o período começa no acolhimento.
 */
interface RegistroDaPrevia {
  chave: string; tipo: string; dia: string; hora: string | null;
  titulo: string; resumo: string; por: string | null;
}
interface Previa {
  de: string; ate: string; desdeOAcolhimento: string | null;
  /** As passagens por casas que quem gera não alcança: o que foi feito lá pode faltar. */
  foraDoAlcance?: { casa: string; de: string; ate: string }[];
  tipos: { cod: string; label: string; quantos: number }[];
  registros: RegistroDaPrevia[];
}

/** O que quem gera escolheu, como vai no pedido do relatório. */
export interface EscolhaFeita {
  de: string; ate: string;
  /** Os tipos marcados; nulo quando estão todos. */
  partes: string[] | null;
  retirados: string[];
  /** Quantos registros vão entrar: zero não gera. */
  entram: number;
  carregou: boolean;
}

export function EscolhaDaHistoria({ personId, onMudou }: {
  personId: string; onMudou: (e: EscolhaFeita) => void;
}) {
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [erro, setErro] = useState('');
  const [desmarcados, setDesmarcados] = useState<string[]>([]);
  const [retirados, setRetirados] = useState<string[]>([]);

  useEffect(() => {
    if (de && ate && de > ate) return;
    let vivo = true;
    const t = setTimeout(() => {
      api<Previa>('/reports/historia/previa', {
        method: 'POST', body: JSON.stringify({ personId, ...(de ? { de } : {}), ...(ate ? { ate } : {}) }),
      }).then((p) => {
        if (!vivo) return;
        setPrevia(p); setErro('');
        if (!de) setDe(p.de);
        if (!ate) setAte(p.ate);
      }).catch((e) => { if (vivo) setErro(e instanceof Error ? e.message : 'Não foi possível abrir a prévia.'); });
    }, de ? 400 : 0);
    return () => { vivo = false; clearTimeout(t); };
  }, [personId, de, ate]);

  const entram = useMemo(() => (previa?.registros ?? [])
    .filter((r) => !desmarcados.includes(r.tipo) && !retirados.includes(r.chave)), [previa, desmarcados, retirados]);
  const visiveis = useMemo(() => (previa?.registros ?? [])
    .filter((r) => !desmarcados.includes(r.tipo)), [previa, desmarcados]);
  const anos = useMemo(() => {
    const m = new Map<string, RegistroDaPrevia[]>();
    for (const r of visiveis) {
      const a = r.dia.slice(0, 4);
      if (!m.has(a)) m.set(a, []);
      m.get(a)!.push(r);
    }
    return [...m.entries()];
  }, [visiveis]);

  useEffect(() => {
    const marcados = TIPOS_DA_HISTORIA.map((t) => t.cod).filter((c) => !desmarcados.includes(c));
    const chavesVisiveis = new Set(visiveis.map((r) => r.chave));
    onMudou({
      de, ate, partes: desmarcados.length ? marcados : null,
      retirados: retirados.filter((c) => chavesVisiveis.has(c)),
      entram: entram.length, carregou: !!previa,
    });
  }, [de, ate, desmarcados, retirados, entram.length, visiveis, previa]); // eslint-disable-line react-hooks/exhaustive-deps

  const alternar = (chaves: string[], tirar: boolean) => setRetirados((l) => tirar
    ? [...new Set([...l, ...chaves])] : l.filter((c) => !chaves.includes(c)));

  return (
    <div className="historia-escolha">
      <div className="row" style={{ gap: 8 }}>
        <div className="grow">
          <label className="f" htmlFor="hist-de">De</label>
          <input id="hist-de" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        </div>
        <div className="grow">
          <label className="f" htmlFor="hist-ate">Até</label>
          <input id="hist-ate" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        </div>
      </div>
      {previa?.desdeOAcolhimento && de !== previa.desdeOAcolhimento && (
        <button type="button" className="btn sm ghost" onClick={() => setDe(previa.desdeOAcolhimento!)}>
          Desde o acolhimento, {dia(previa.desdeOAcolhimento)}
        </button>
      )}
      {de && ate && de > ate && <div className="notice c-crit">A data inicial vem depois da final.</div>}
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}

      <fieldset className="partes-do-relatorio">
        <legend className="f">O que entra</legend>
        {TIPOS_DA_HISTORIA.map((t) => {
          const n = previa?.tipos.find((x) => x.cod === t.cod)?.quantos;
          return (
            <label key={t.cod} className="check">
              <input type="checkbox" checked={!desmarcados.includes(t.cod)}
                     onChange={(e) => setDesmarcados((l) => e.target.checked
                       ? l.filter((x) => x !== t.cod) : [...l, t.cod])} />
              {t.label}{n !== undefined ? ` (${n})` : ''}
            </label>
          );
        })}
      </fieldset>

      {!previa && !erro && <p className="mutetxt">Abrindo os registros do período…</p>}
      {previa && (
        <>
          <p className="mutetxt historia-conta" role="status">
            {entram.length
              ? `Vão entrar ${quantos(entram.length, 'registro', 'registros')}, em ordem de data.`
              : 'Nenhum registro vai entrar com esta escolha.'}
            {retirados.length > 0 ? ` Você tirou ${quantos(retirados.length, 'registro', 'registros')} um a um.` : ''}
          </p>
          {(previa.foraDoAlcance ?? []).map((f) => (
            <p key={`${f.casa}-${f.de}`} className="notice c-info">
              A criança passou pela unidade {f.casa} de {dia(f.de)} a {dia(f.ate)}. O que foi
              registrado lá pode faltar, porque fica com a equipe daquela unidade. O relatório diz isso.
            </p>
          ))}
          <p className="mutetxt">
            Abra um ano para ver os registros e tirar algum. O registro de saúde sigiloso e o relato
            de ocorrência restrita saem só com o dia e o tipo.
          </p>
          {anos.map(([ano, regs]) => (
            <AnoDaHistoria key={ano} ano={ano} registros={regs} retirados={retirados} alternar={alternar} />
          ))}
        </>
      )}
    </div>
  );
}

function AnoDaHistoria({ ano, registros, retirados, alternar }: {
  ano: string; registros: RegistroDaPrevia[]; retirados: string[];
  alternar: (chaves: string[], tirar: boolean) => void;
}) {
  const { mostrados, botao } = useAosPoucos(registros, 30, 30, 'Ver os seguintes');
  const fora = registros.filter((r) => retirados.includes(r.chave)).length;
  const todos = registros.map((r) => r.chave);
  return (
    <details className="historia-ano">
      <summary>
        <b>{ano}</b> · {quantos(registros.length - fora, 'registro entra', 'registros entram')}
        {fora ? `, ${quantos(fora, 'tirado', 'tirados')}` : ''}
      </summary>
      <div className="row" style={{ gap: 8, margin: '6px 0' }}>
        {fora < registros.length && (
          <button type="button" className="btn sm ghost" onClick={() => alternar(todos, true)}>
            Tirar o ano de {ano}
          </button>
        )}
        {fora > 0 && (
          <button type="button" className="btn sm ghost" onClick={() => alternar(todos, false)}>
            Pôr de volta o ano de {ano}
          </button>
        )}
      </div>
      <ul className="lista historia-lista">
        {mostrados.map((r) => {
          const tirado = retirados.includes(r.chave);
          return (
            <li key={r.chave} className={tirado ? 'historia-tirado' : undefined}>
              <label className="check historia-item">
                <input type="checkbox" checked={!tirado} onChange={(e) => alternar([r.chave], !e.target.checked)}
                       aria-label={`${tirado ? 'Pôr de volta' : 'Tirar'}: ${dia(r.dia)} ${r.titulo}`} />
                <span className="grow">
                  <b className="ff">{dia(r.dia)}{r.hora ? `, ${r.hora}` : ''} · {r.titulo}</b>
                  {r.resumo && <span className="mutetxt linhadois">{r.resumo}</span>}
                  {r.por && <span className="mutetxt linhadois">Registrou {r.por}</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {botao}
    </details>
  );
}

/**
 * A folha do perfil (aba Documentos): escolher, escrever a finalidade e baixar o Word. O
 * relatório fica guardado como rascunho nos Acompanhamentos, como todo relatório.
 */
export function FolhaHistoria({ personId, houseId, nome, onFechar }: {
  personId: string; houseId: string; nome: string; onFechar: () => void;
}) {
  const [escolha, setEscolha] = useState<EscolhaFeita | null>(null);
  const [finalidade, setFinalidade] = useState('');
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState('');

  const falta = [
    !escolha?.carregou ? 'esperar os registros do período' : null,
    escolha?.carregou && escolha.entram === 0 ? 'deixar ao menos um registro no relatório' : null,
    escolha && escolha.de && escolha.ate && escolha.de > escolha.ate ? 'corrigir as datas' : null,
    finalidade.trim().length < 10 ? 'escrever para que é o relatório, com pelo menos 10 letras' : null,
  ].filter((x): x is string => !!x);

  async function gerar() {
    if (!escolha || falta.length) return;
    setGerando(true); setErro('');
    try {
      const g = await api<{ id: string }>('/reports', {
        method: 'POST', body: JSON.stringify({
          kind: 'historia', personId, houseId, de: escolha.de, ate: escolha.ate,
          finalidade: finalidade.trim(),
          ...(escolha.partes ? { partes: escolha.partes } : {}),
          ...(escolha.retirados.length ? { retirados: escolha.retirados } : {}),
        }),
      });
      const w = await api<{ nomeArquivo: string; conteudoBase64: string; aviso: string }>(
        `/reports/${g.id}/export`, {
          method: 'POST', body: JSON.stringify({ formato: 'documento', finalidade: finalidade.trim() }) });
      entregarArquivo(w.nomeArquivo, w.conteudoBase64);
      setFeito(`${w.aviso} O rascunho fica nos Acompanhamentos, na aba dos relatórios.`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível gerar o relatório.');
    } finally {
      setGerando(false);
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-historia"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-historia">A história de {nome} em ordem de data</h3>
        <p className="mutetxt">
          Cada registro inteiro, do mais antigo ao mais recente, com quem registrou. Tire antes o
          que não precisa ir.
        </p>
        <EscolhaDaHistoria personId={personId} onMudou={setEscolha} />
        <label className="f" htmlFor="hist-fin">
          Para que é <small>(vai no documento e fica registrado)</small>
        </label>
        <textarea id="hist-fin" value={finalidade} onChange={(e) => setFinalidade(e.target.value)}
                  placeholder="Ex.: relatório para a audiência de março." />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {feito && <div className="notice c-ok" role="status">{feito}</div>}
        <OQueFalta itens={falta} />
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Fechar</button>
          <button type="button" className="btn grow" disabled={!!falta.length || gerando} onClick={gerar}>
            {gerando ? 'Gerando…' : 'Gerar e baixar em Word'}
          </button>
        </div>
      </div>
    </div>
  );
}
