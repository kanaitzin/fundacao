/**
 * AS NOTAS DA CASA (fases 341 e 342): lançar, completar, corrigir, retirar e juntar os papéis.
 *
 * Mora fora da tela da Saúde porque a tela do Financeiro da casa (fase 343) usa os mesmos
 * cartões e as mesmas folhas. As regras são as do servidor, lidas daqui: o dinheiro pelo
 * `dinheiro.regra.ts`, o CNPJ pelo `cnpj.ts`, a chave e o número da nota pelo
 * `chave-da-nota.regra.ts`.
 *
 * Decidido pelo dono em 02/12: quem lança a nota a completa e a corrige, com o motivo e o antes
 * guardado; a nota lançada por engano se retira com o motivo, sai das somas e fica na lista; a
 * nota, o DANFE, o DACTE e o comprovante entram quantos forem; a chave do DANFE é opcional e
 * conferida; a mesma nota noutra casa avisa e segue com a confirmação.
 */
import { useRef, useState, type ReactNode } from 'react';
import { api, ErroApi } from './api';
import { AnexosDaMensagem, BotaoOlho, Escolhido, base64De } from './anexos';
import { dia } from './rotulos';
import { Icone } from './icones';
import { OQueFalta } from './o-que-falta';
import { quantos } from '../../backend/src/kernel/common/quantos';
import { isoNaInstituicao } from '../../backend/src/kernel/common/tempo';
import { lerQuantidade, lerValor, reais as reaisLidos, valorDoItem } from '../../backend/src/kernel/common/dinheiro.regra';
import { cnpjConfere } from '../../backend/src/kernel/common/cnpj';
import { chaveConfere, formatarChave, normalizarChave, numeroDaNota, partesDaChave } from '../../backend/src/kernel/common/chave-da-nota.regra';

export const reaisDe = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export type TipoDePapel = 'nota' | 'danfe' | 'dacte' | 'comprovante';
export const NOME_DO_PAPEL: Record<TipoDePapel, string> = {
  nota: 'Nota fiscal', danfe: 'DANFE', dacte: 'DACTE', comprovante: 'Comprovante de pagamento',
};

/** O rótulo curto do olho, para caber no celular. */
const VER_O_PAPEL: Record<TipoDePapel, string> = {
  nota: 'Ver a nota', danfe: 'Ver o DANFE', dacte: 'Ver o DACTE', comprovante: 'Ver o comprovante',
};

export interface PapelDaNota { id: string; tipo: TipoDePapel; nome: string; mime: string; em: string; por: string | null }
export interface MudancaDaNota {
  tipo: 'corrigida' | 'completada' | 'retirada' | 'devolvida' | 'papel_tirado';
  em: string; por: string | null; motivo: string | null;
  antes: Record<string, unknown>; depois: Record<string, unknown>;
}
export interface ItemDaNota {
  medicamento: string; quantidade: number; unidade: string;
  valorUnitarioCentavos: number | null; lote: string | null; validade: string | null;
}
/** Um tipo de gasto (fase 343): os oito da Fundação e os da casa. */
export interface TipoDeGasto { id: string; codigo: string | null; nome: string; daFundacao: boolean }

export interface Compra {
  id: string; em: string; itens: string; fornecedor: string | null;
  totalCentavos: number | null; nota: string | null; observacao: string | null;
  temAnexo: boolean; nomeDoAnexo: string | null; compradoPor: string;
  cnpj?: string | null; chave?: string | null; referencia?: string | null;
  itensDaNota?: ItemDaNota[];
  somaDosItensCentavos?: number | null; somaDiferenteDoTotal?: boolean;
  papeis?: PapelDaNota[]; temComprovante?: boolean; mudancas?: MudancaDaNota[];
  retirada?: { em: string; por: string | null; motivo: string | null } | null;
  /* Fase 343: o tipo de gasto da nota. */
  tipoId?: string | null; tipo?: string | null;
}
export interface Compras {
  linhas: Compra[]; gastoCentavos: number; semAnexo: number;
  /* Fase 341: as notas sem valor e as que a soma dos itens não bate com o total. */
  semValor?: number; somaDiferente?: number;
  /* Fase 342: as notas sem comprovante e as retiradas, fora das somas. */
  semComprovante?: number; retiradas?: number;
}

const hojeAqui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
  year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

/** A recusa da mesma nota noutra casa: a pessoa confirma e segue. */
const ehNoutraCasa = (e: unknown) => e instanceof ErroApi && e.status === 409 && /noutra casa/.test(e.message);

/**
 * O VALOR COMO FOI LIDO (fase 341), logo abaixo do campo: quem lança confere com o papel
 * antes de gravar. O que não dá para ler com certeza vem como frase, e o botão espera.
 */
export function ValorLido({ texto, quantidade }: { texto: string; quantidade?: string }) {
  const x = lerValor(texto);
  if (!x) return null;
  if ('erro' in x) return <div className="mutetxt c-warn" role="status">{x.erro}</div>;
  const q = quantidade == null ? null : lerQuantidade(quantidade);
  return (
    <div className="mutetxt" role="status">
      Vai como <b>{reaisLidos(x.centavos)}</b>
      {quantidade != null && (q == null
        ? <>; escreva a quantidade, por exemplo 2 ou 2,5.</>
        : q !== 1 ? <> cada, {reaisLidos(valorDoItem(q, x.centavos))} no item.</> : <>.</>)}
    </div>
  );
}

/** A CHAVE DO DANFE como foi lida: o que ela diz, ou por que não confere. */
function ChaveLida({ texto, cnpj, nota }: { texto: string; cnpj: string; nota: string }) {
  const c = normalizarChave(texto);
  if (!c) return null;
  if (c.length !== 44) {
    return <div className="mutetxt c-warn" role="status">A chave tem 44 caracteres, e aqui há {c.length}.</div>;
  }
  const p = partesDaChave(c);
  if (!p) return <div className="mutetxt c-warn" role="status">Esta chave não confere: o último dígito não bate com os outros. Confira no DANFE.</div>;
  const outroCnpj = cnpj.trim() !== '' && cnpj.toUpperCase().replace(/[^0-9A-Z]/g, '') !== p.cnpj;
  const outroNumero = nota.trim() !== '' && numeroDaNota(nota) !== p.numero;
  return (
    <div className={`mutetxt${outroCnpj || outroNumero ? ' c-warn' : ''}`} role="status">
      {outroCnpj ? 'A chave diz outro CNPJ. ' : ''}{outroNumero ? `A chave diz a nota número ${p.numero}. ` : ''}
      {!outroCnpj && !outroNumero && <>Chave conferida: nota número <b>{p.numero}</b>, emitida em {String(p.mes).padStart(2, '0')}/{p.ano}.</>}
    </div>
  );
}

/** Se a chave atrapalha: vazia é opcional; com algo escrito, tem de conferir e bater com o resto. */
function chaveComProblema(texto: string, cnpj: string, nota: string) {
  const c = normalizarChave(texto);
  if (!c) return false;
  const p = partesDaChave(c);
  if (!p || !chaveConfere(c)) return true;
  if (cnpj.trim() !== '' && cnpj.toUpperCase().replace(/[^0-9A-Z]/g, '') !== p.cnpj) return true;
  return nota.trim() !== '' && numeroDaNota(nota) !== p.numero;
}

type LinhaDoItem = { medicamento: string; quantidade: string; unidade: string; valor: string; lote: string; validade: string };
const centavosDe = (v: string) => { const x = lerValor(v); return x && 'centavos' in x ? x.centavos : null; };
const erroDe = (v: string) => { const x = lerValor(v); return x && 'erro' in x ? x.erro : null; };
const itensValidosDe = (linhas: LinhaDoItem[]) =>
  linhas.filter((l) => l.medicamento.trim().length >= 2 && lerQuantidade(l.quantidade) != null);
const itensComErroEm = (linhas: LinhaDoItem[]) =>
  linhas.some((l) => (l.medicamento.trim().length > 0 && lerQuantidade(l.quantidade) == null) || erroDe(l.valor) != null);
const itensParaEnviar = (linhas: LinhaDoItem[]) => itensValidosDe(linhas).map((l) => ({
  medicamento: l.medicamento.trim(), quantidade: lerQuantidade(l.quantidade),
  unidade: l.unidade.trim() || undefined, valorUnitarioCentavos: centavosDe(l.valor),
  lote: l.lote.trim() || undefined, validade: l.validade || undefined }));
const somaDe = (linhas: LinhaDoItem[]) => itensValidosDe(linhas).reduce((n, l) => {
  const u = centavosDe(l.valor);
  return u == null ? n : n + valorDoItem(lerQuantidade(l.quantidade)!, u);
}, 0);
const centavosEmTexto = (c: number | null | undefined) =>
  c == null ? '' : (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** OS ITENS DA NOTA, um por linha (fase 161): o mesmo editor no lançamento e na correção. */
function ItensDaNotaEditor({ linhas, onMudar, prefixo, deRemedio = true }: {
  linhas: LinhaDoItem[]; onMudar: (l: LinhaDoItem[]) => void; prefixo: string; deRemedio?: boolean;
}) {
  const muda = (k: number, campo: keyof LinhaDoItem, v: string) =>
    onMudar(linhas.map((l, x) => (x === k ? { ...l, [campo]: v } : l)));
  const soma = somaDe(linhas);
  return (
    <>
      {linhas.map((l, k) => (
        <div key={k} className="card stack">
          <label className="f" htmlFor={`${prefixo}-med-${k}`}>{deRemedio ? 'Remédio' : 'Item'}</label>
          <input id={`${prefixo}-med-${k}`} value={l.medicamento} onChange={(e) => muda(k, 'medicamento', e.target.value)}
                 placeholder={deRemedio ? 'Ex.: Dipirona 500mg' : 'Ex.: Arroz, 5 kg'} />
          <div className="row">
            <span className="grow">
              <label className="f" htmlFor={`${prefixo}-qtd-${k}`}>Quantidade</label>
              <input id={`${prefixo}-qtd-${k}`} inputMode="decimal" value={l.quantidade}
                     onChange={(e) => muda(k, 'quantidade', e.target.value)} />
            </span>
            <span className="grow">
              <label className="f" htmlFor={`${prefixo}-un-${k}`}>Unidade</label>
              <input id={`${prefixo}-un-${k}`} value={l.unidade} placeholder="caixa"
                     onChange={(e) => muda(k, 'unidade', e.target.value)} />
            </span>
            <span className="grow">
              <label className="f" htmlFor={`${prefixo}-val-${k}`}>Valor unitário</label>
              <input id={`${prefixo}-val-${k}`} inputMode="decimal" value={l.valor} placeholder="0,00"
                     onChange={(e) => muda(k, 'valor', e.target.value)} />
            </span>
          </div>
          <ValorLido texto={l.valor} quantidade={l.quantidade} />
          <div className="row">
            <span className="grow">
              <label className="f" htmlFor={`${prefixo}-lote-${k}`}>Lote</label>
              <input id={`${prefixo}-lote-${k}`} value={l.lote} onChange={(e) => muda(k, 'lote', e.target.value)} />
            </span>
            <span className="grow">
              <label className="f" htmlFor={`${prefixo}-vld-${k}`}>Validade</label>
              <input id={`${prefixo}-vld-${k}`} type="date" value={l.validade}
                     onChange={(e) => muda(k, 'validade', e.target.value)} />
            </span>
          </div>
          <button type="button" className="btn sm ghost" onClick={() => onMudar(linhas.filter((_, x) => x !== k))}>
            Tirar este item
          </button>
        </div>
      ))}
      <button type="button" className="btn sm sec"
              onClick={() => onMudar([...linhas, { medicamento: '', quantidade: '1', unidade: '', valor: '', lote: '', validade: '' }])}>
        Acrescentar item da nota
      </button>
      {soma > 0 && <div className="mutetxt">Soma dos itens: <b>{reaisDe(soma)}</b></div>}
    </>
  );
}

/**
 * OS PAPÉIS DA NOTA, quantos forem (fase 342): a nota, o DANFE, o DACTE e o comprovante. Cada
 * um com o seu tipo, escolhido embaixo da miniatura.
 */
export interface PapelEscolhido { arquivo: Escolhido; tipo: TipoDePapel }
function PapeisParaJuntar({ papeis, onMudar, id, rotulo }: {
  papeis: PapelEscolhido[]; onMudar: (p: PapelEscolhido[]) => void; id: string; rotulo?: string;
}) {
  const atual = useRef(papeis);
  atual.current = papeis;
  const tipoNovo = (lista: PapelEscolhido[]): TipoDePapel =>
    lista.some((p) => p.tipo === 'nota' || p.tipo === 'danfe') ? 'comprovante' : 'nota';
  return (
    <AnexosDaMensagem id={id} rotulo={rotulo ?? 'Os papéis da nota'} maximo={99} umPorEnvio
      anexos={papeis.map((p) => p.arquivo)}
      onMudar={(lista) => {
        const novos: PapelEscolhido[] = [];
        for (const a of lista) {
          const ja = atual.current.find((p) => p.arquivo === a);
          novos.push(ja ?? { arquivo: a, tipo: tipoNovo(novos.length ? novos : atual.current) });
        }
        atual.current = novos;
        onMudar(novos);
      }}
      extra={(a, i) => {
        const p = papeis.find((x) => x.arquivo === a);
        return (
          <label className="f" style={{ margin: 0 }}>
            <span className="sr-only">O que é o papel {i + 1}</span>
            <select value={p?.tipo ?? 'nota'} aria-label={`O que é o papel ${i + 1}`}
                    onChange={(e) => onMudar(papeis.map((x) => (x.arquivo === a ? { ...x, tipo: e.target.value as TipoDePapel } : x)))}>
              {(Object.keys(NOME_DO_PAPEL) as TipoDePapel[]).map((t) => <option key={t} value={t}>{NOME_DO_PAPEL[t]}</option>)}
            </select>
          </label>
        );
      }} />
  );
}

/** Os papéis vão um por envio; devolve os que não chegaram. */
async function enviarPapeis(compraId: string, papeis: PapelEscolhido[]) {
  const falharam: string[] = [];
  for (const p of papeis) {
    try {
      await api(`/medications/purchases/${compraId}/papeis`, { method: 'POST',
        body: JSON.stringify({ tipo: p.tipo, conteudo: base64De(p.arquivo.dataUrl), nomeArquivo: p.arquivo.nome }) });
    } catch { falharam.push(p.arquivo.nome); }
  }
  return falharam;
}

/** Até este tamanho, os papéis vão junto com a nota, e a nota entra com todos ou com nenhum. */
const JUNTO_COM_A_NOTA = 12 * 1024 * 1024;

/**
 * LANÇAR A NOTA.
 *
 * `itens` é TEXTO e não vínculo com o estoque: uma nota traz cinco linhas, e obrigar a casar
 * cada uma com uma caixa cadastrada faria a prestação de contas parar por um detalhe de
 * cadastro. Quem confere a gaveta é a Enfermagem, e ela faz isso pelo armário.
 *
 * A nota é SEPARADA do armário (decisão de 26/09): lançar a nota não dá entrada em nada; quem
 * guarda a caixa lança a entrada.
 */
export function FolhaCompra({ houseId, onFechar, onPronto, tipos, tipoInicial }: {
  houseId: string; onFechar: () => void; onPronto: (aviso?: string | null) => void;
  /* Fase 343: no Financeiro, a folha pergunta o tipo do gasto; na Saúde, é sempre remédio. */
  tipos?: TipoDeGasto[]; tipoInicial?: string | null;
}) {
  const hoje = hojeAqui();
  const [tipoId, setTipoId] = useState<string>(tipoInicial ?? '');
  const tipoEscolhido = tipos?.find((t) => t.id === tipoId) ?? null;
  const deRemedio = !tipos || tipoEscolhido?.codigo === 'medicamentos';
  const [em, setEm] = useState(hoje);
  const [itens, setItens] = useState('');
  const [fornecedor, setFornecedor] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [valor, setValor] = useState('');
  const [nota, setNota] = useState('');
  const [chave, setChave] = useState('');
  const [anexo, setAnexo] = useState('');
  const [papeis, setPapeis] = useState<PapelEscolhido[]>([]);
  const [erro, setErro] = useState('');
  const [noutraCasa, setNoutraCasa] = useState(false);
  const [linhas, setLinhas] = useState<LinhaDoItem[]>([]);
  const itensValidos = itensValidosDe(linhas);
  const cnpjErrado = cnpj.trim() !== '' && !cnpjConfere(cnpj);
  const noFuturo = !em || em > hoje;
  const falta = [
    itens.trim().length < 3 && itensValidos.length === 0 && 'escrever o que foi comprado ou acrescentar um item da nota',
    noFuturo && 'corrigir a data da nota, que não pode estar no futuro',
    erroDe(valor) != null && 'corrigir o valor total, escrito com a vírgula nos centavos',
    itensComErroEm(linhas) && 'corrigir a quantidade ou o valor de um item',
    cnpjErrado && 'conferir o CNPJ, que não bate com os dígitos',
    chaveComProblema(chave, cnpj, nota) && 'conferir a chave de acesso, que não bate',
    !!tipos && !tipoEscolhido && 'escolher o tipo do gasto',
  ];
  const pode = !falta.some(Boolean);

  async function salvar(mesmoNoutraCasa = false) {
    setErro('');
    const total = papeis.reduce((n, p) => n + p.arquivo.tamanho, 0);
    const junto = total <= JUNTO_COM_A_NOTA;
    try {
      const r = await api<{ id: string; aviso?: string | null }>('/medications/purchases', {
        method: 'POST',
        body: JSON.stringify({
          houseId, em, itens: itens.trim(),
          fornecedor: fornecedor.trim(), cnpj: cnpj.trim().toUpperCase() || undefined,
          totalCentavos: centavosDe(valor), nota: nota.trim(), chave: normalizarChave(chave) || undefined,
          itensDaNota: itensParaEnviar(linhas),
          papeis: junto ? papeis.map((p) => ({ tipo: p.tipo, conteudo: base64De(p.arquivo.dataUrl), nomeArquivo: p.arquivo.nome })) : [],
          anexoRef: anexo.trim() || undefined,
          anexoNome: anexo.trim() ? 'Nota fiscal' : undefined,
          mesmoNoutraCasa,
          tipoId: tipoEscolhido?.id,
        }),
      });
      const falharam = junto ? [] : await enviarPapeis(r.id, papeis);
      onPronto([r?.aviso, falharam.length
        ? `A nota foi lançada, mas ${falharam.length === 1 ? 'um papel não chegou' : `${falharam.length} papéis não chegaram`}: ${falharam.join(', ')}. Junte pelo Juntar papel, no cartão da nota.`
        : null].filter(Boolean).join(' ') || null);
    } catch (e) {
      if (ehNoutraCasa(e)) { setNoutraCasa(true); return; }
      setErro(e instanceof Error ? e.message : 'Não foi possível registrar a compra.');
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-compra"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-compra">{tipos ? 'Registrar nota da casa' : 'Registrar compra'}</h3>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}

        {tipos && (
          <>
            <label className="f" htmlFor="cp-tipo">Tipo do gasto</label>
            <select id="cp-tipo" value={tipoId} onChange={(e) => setTipoId(e.target.value)}>
              <option value="">Escolha…</option>
              {tipos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </>
        )}

        <label className="f" htmlFor="cp-em">Comprado em</label>
        <input id="cp-em" type="date" value={em} max={hoje} onChange={(e) => setEm(e.target.value)} />

        <div className="eyebrow">Os itens da nota</div>
        <ItensDaNotaEditor linhas={linhas} onMudar={setLinhas} prefixo="cpi" deRemedio={deRemedio} />

        <label className="f" htmlFor="cp-itens">
          {linhas.length ? 'Observação sobre os itens' : 'O que foi comprado'}
          {linhas.length ? <small> (opcional)</small> : null}
        </label>
        <textarea id="cp-itens" rows={2} value={itens}
                  onChange={(e) => setItens(e.target.value)}
                  placeholder="Ex.: Dipirona 500mg, 2 caixas; Amoxicilina suspensão, 1 frasco." />
        {deRemedio && (
          <div className="mutetxt">
            A nota NÃO dá entrada no armário: quem guarda a caixa lança a entrada, em "Chegou remédio".
          </div>
        )}

        <label className="f" htmlFor="cp-forn">Onde (opcional)</label>
        <input id="cp-forn" value={fornecedor} maxLength={80}
               onChange={(e) => setFornecedor(e.target.value)} />

        <label className="f" htmlFor="cp-chave">
          Chave de acesso do DANFE <small>(opcional; os 44 números acima do código de barras)</small>
        </label>
        <input id="cp-chave" value={chave} maxLength={60} autoCapitalize="characters" spellCheck={false}
               onChange={(e) => setChave(e.target.value)} placeholder="0000 0000 0000 0000 ..." />
        <ChaveLida texto={chave} cnpj={cnpj} nota={nota} />

        <label className="f" htmlFor="cp-cnpj">
          CNPJ do fornecedor <small>(com o número da nota, impede lançar a mesma nota duas vezes)</small>
        </label>
        {/* Desde julho de 2026 o CNPJ pode ter letras (fase 341): o teclado é o de texto. */}
        <input id="cp-cnpj" value={cnpj} maxLength={18} autoCapitalize="characters" spellCheck={false}
               onChange={(e) => setCnpj(e.target.value)} placeholder="00.000.000/0000-00" />
        {cnpjErrado && <div className="mutetxt c-warn">Este CNPJ não bate com os dígitos verificadores. Confira na nota.</div>}

        <label className="f" htmlFor="cp-valor">Valor total da nota (opcional)</label>
        <input id="cp-valor" inputMode="decimal" value={valor}
               onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
        <ValorLido texto={valor} />

        <label className="f" htmlFor="cp-nota">Número da nota (opcional)</label>
        <input id="cp-nota" value={nota} maxLength={40}
               onChange={(e) => setNota(e.target.value)} />

        {/* A NOTA, DE VERDADE (fase 108), e quantos papéis forem (fase 342). */}
        <PapeisParaJuntar id="cp-arq" papeis={papeis} onMudar={setPapeis}
                          rotulo="A nota, o DANFE, o DACTE e o comprovante (opcional)" />

        <label className="f" htmlFor="cp-anexo">
          Ou onde ela está <small>(o caminho no Drive, se o papel já estiver lá)</small>
        </label>
        <input id="cp-anexo" value={anexo} maxLength={200}
               onChange={(e) => setAnexo(e.target.value)}
               placeholder="Ex.: ADMINISTRATIVO/AI3/2026/09/notas/nota-1234.pdf" />
        <div className="mutetxt">
          Pode registrar agora e juntar os papéis depois, pelo cartão da nota. A lista mostra
          quantas ainda estão sem a nota e sem o comprovante.
        </div>

        {noutraCasa && (
          <div className="notice c-warn stack" role="alert">
            <span>Esta nota já foi lançada noutra casa da Fundação. Se a compra foi dividida entre
              as casas, lance assim mesmo; senão, confira com a outra casa antes.</span>
            <button type="button" className="btn sm" onClick={() => salvar(true)}>
              A compra foi dividida: lançar assim mesmo
            </button>
          </div>
        )}

        <OQueFalta itens={falta} />
        <div className="row rodape" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={() => salvar(false)}>Registrar</button>
        </div>
      </div>
    </div>
  );
}

/**
 * COMPLETAR OU CORRIGIR A NOTA (fase 342). A folha abre com o que está lançado; o que estava em
 * branco se completa sem motivo, e o que tinha valor só se troca com o motivo.
 */
function FolhaCorrigirNota({ c, onFechar, onPronto, tipos }: {
  c: Compra; onFechar: () => void; onPronto: (aviso: string) => void; tipos?: TipoDeGasto[];
}) {
  const hoje = hojeAqui();
  const [tipoId, setTipoId] = useState(c.tipoId ?? '');
  const inicio = {
    em: String(c.em).slice(0, 10), fornecedor: c.fornecedor ?? '', cnpj: c.cnpj ?? '', nota: c.nota ?? '',
    chave: c.chave ?? '', valor: centavosEmTexto(c.totalCentavos), observacao: c.observacao ?? '',
  };
  const [v, setV] = useState(inicio);
  const linhasDeAntes: LinhaDoItem[] = (c.itensDaNota ?? []).map((i) => ({
    medicamento: i.medicamento, quantidade: String(i.quantidade).replace('.', ','), unidade: i.unidade ?? '',
    valor: centavosEmTexto(i.valorUnitarioCentavos), lote: i.lote ?? '', validade: i.validade ?? '' }));
  const [linhas, setLinhas] = useState<LinhaDoItem[]>(linhasDeAntes);
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [noutraCasa, setNoutraCasa] = useState(false);
  const muda = (k: keyof typeof inicio, x: string) => setV({ ...v, [k]: x });

  /* O que muda, campo a campo, e se o de antes tinha valor (troca pede motivo). */
  const campos: Record<string, unknown> = {};
  const trocas: string[] = [];
  const marcar = (k: string, rotulo: string, antes: string, novo: unknown, mudou: boolean) => {
    if (!mudou) return;
    campos[k] = novo;
    if (antes.trim() !== '') trocas.push(rotulo);
  };
  marcar('em', 'a data', inicio.em, v.em, v.em !== inicio.em);
  marcar('fornecedor', 'o fornecedor', inicio.fornecedor, v.fornecedor.trim(), v.fornecedor.trim() !== inicio.fornecedor);
  marcar('cnpj', 'o CNPJ', inicio.cnpj, v.cnpj.trim(), v.cnpj.trim().toUpperCase().replace(/[^0-9A-Z]/g, '') !== inicio.cnpj.replace(/[^0-9A-Z]/g, ''));
  marcar('nota', 'o número', inicio.nota, v.nota.trim(), v.nota.trim() !== inicio.nota);
  marcar('chave', 'a chave', inicio.chave, normalizarChave(v.chave), normalizarChave(v.chave) !== normalizarChave(inicio.chave));
  marcar('totalCentavos', 'o valor total', inicio.valor, centavosDe(v.valor), centavosDe(v.valor) !== (c.totalCentavos ?? null));
  marcar('observacao', 'a observação', inicio.observacao, v.observacao.trim(), v.observacao.trim() !== inicio.observacao);
  if (tipos && tipoId && tipoId !== (c.tipoId ?? '')) {
    campos.tipoId = tipoId;
    if (c.tipoId) trocas.push('o tipo do gasto');
  }
  const itensMudaram = JSON.stringify(itensParaEnviar(linhas)) !== JSON.stringify(itensParaEnviar(linhasDeAntes));
  if (itensMudaram) { campos.itensDaNota = itensParaEnviar(linhas); if (linhasDeAntes.length) trocas.push('os itens'); }
  const apagou = (['em', 'fornecedor', 'cnpj', 'nota', 'chave', 'observacao'] as const)
    .some((k) => inicio[k].trim() !== '' && v[k].trim() === '')
    || (inicio.valor !== '' && v.valor.trim() === '') || (linhasDeAntes.length > 0 && itensValidosDe(linhas).length === 0);
  const falta = [
    Object.keys(campos).length === 0 && !apagou && 'mudar ou completar algum campo',
    apagou && 'deixar preenchido o que já estava lançado (para tirar a nota da conta, use Retirar a nota)',
    (!v.em || v.em > hoje) && 'corrigir a data da nota, que não pode estar no futuro',
    erroDe(v.valor) != null && 'corrigir o valor total, escrito com a vírgula nos centavos',
    itensComErroEm(linhas) && 'corrigir a quantidade ou o valor de um item',
    v.cnpj.trim() !== '' && !cnpjConfere(v.cnpj) && 'conferir o CNPJ, que não bate com os dígitos',
    chaveComProblema(v.chave, v.cnpj, v.nota) && 'conferir a chave de acesso, que não bate',
    trocas.length > 0 && motivo.trim().length < 5 && `escrever o motivo de trocar ${trocas.join(', ')}, com pelo menos 5 letras`,
  ];

  async function salvar(mesmoNoutraCasa = false) {
    setErro('');
    try {
      await api(`/medications/purchases/${c.id}/corrigir`, { method: 'POST',
        body: JSON.stringify({ campos, motivo: motivo.trim() || undefined, mesmoNoutraCasa }) });
      onPronto(trocas.length ? 'Nota corrigida. O que estava antes ficou guardado, com o motivo.' : 'Nota completada.');
    } catch (e) {
      if (ehNoutraCasa(e)) { setNoutraCasa(true); return; }
      setErro(e instanceof Error ? e.message : 'Não foi possível corrigir a nota.');
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-corrigir-nota"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-corrigir-nota">Completar ou corrigir a nota</h3>
        <p className="mutetxt">O que estava em branco se completa. O que já tinha valor se troca com o motivo, e o de antes fica guardado.</p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {tipos && (
          <>
            <label className="f" htmlFor="cn-tipo">Tipo do gasto</label>
            <select id="cn-tipo" value={tipoId} onChange={(e) => setTipoId(e.target.value)}>
              {tipos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </>
        )}
        <label className="f" htmlFor="cn-em">Data da nota</label>
        <input id="cn-em" type="date" value={v.em} max={hoje} onChange={(e) => muda('em', e.target.value)} />
        <label className="f" htmlFor="cn-forn">Onde</label>
        <input id="cn-forn" value={v.fornecedor} maxLength={80} onChange={(e) => muda('fornecedor', e.target.value)} />
        <label className="f" htmlFor="cn-chave">Chave de acesso do DANFE</label>
        <input id="cn-chave" value={v.chave} maxLength={60} autoCapitalize="characters" spellCheck={false}
               onChange={(e) => muda('chave', e.target.value)} />
        <ChaveLida texto={v.chave} cnpj={v.cnpj} nota={v.nota} />
        <label className="f" htmlFor="cn-cnpj">CNPJ do fornecedor</label>
        <input id="cn-cnpj" value={v.cnpj} maxLength={18} autoCapitalize="characters" spellCheck={false}
               onChange={(e) => muda('cnpj', e.target.value)} />
        <label className="f" htmlFor="cn-nota">Número da nota</label>
        <input id="cn-nota" value={v.nota} maxLength={40} onChange={(e) => muda('nota', e.target.value)} />
        <label className="f" htmlFor="cn-valor">Valor total da nota</label>
        <input id="cn-valor" inputMode="decimal" value={v.valor} placeholder="0,00" onChange={(e) => muda('valor', e.target.value)} />
        <ValorLido texto={v.valor} />
        <div className="eyebrow">Os itens da nota</div>
        <ItensDaNotaEditor linhas={linhas} onMudar={setLinhas} prefixo="cni"
                           deRemedio={!tipos || tipos.find((t) => t.id === tipoId)?.codigo === 'medicamentos'} />
        <label className="f" htmlFor="cn-obs">Observação</label>
        <textarea id="cn-obs" rows={2} value={v.observacao} onChange={(e) => muda('observacao', e.target.value)} />
        {trocas.length > 0 && (
          <>
            <label className="f" htmlFor="cn-motivo">Motivo de trocar {trocas.join(', ')}</label>
            <textarea id="cn-motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)}
                      placeholder="Ex.: digitei 45,90 e a nota diz 49,50." />
          </>
        )}
        {noutraCasa && (
          <div className="notice c-warn stack" role="alert">
            <span>Com este CNPJ e este número, a nota já está lançada noutra casa da Fundação.</span>
            <button type="button" className="btn sm" onClick={() => salvar(true)}>A compra foi dividida: corrigir assim mesmo</button>
          </div>
        )}
        <OQueFalta itens={falta} />
        <div className="row rodape" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={falta.some(Boolean)} onClick={() => salvar(false)}>
            {trocas.length ? 'Corrigir a nota' : 'Completar a nota'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Uma folha curta que pede só o motivo: retirar e devolver a nota, tirar um papel. */
function FolhaDoMotivo({ id, titulo, explica, rotulo, botao, exemplo, enviar, onFechar, onPronto }: {
  id: string; titulo: string; explica: ReactNode; rotulo: string; botao: string; exemplo: string;
  enviar: (motivo: string) => Promise<unknown>; onFechar: () => void; onPronto: () => void;
}) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby={`t-${id}`}
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id={`t-${id}`}>{titulo}</h3>
        <p className="mutetxt">{explica}</p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <label className="f" htmlFor={`${id}-motivo`}>{rotulo}</label>
        <textarea id={`${id}-motivo`} rows={2} value={motivo} placeholder={exemplo} onChange={(e) => setMotivo(e.target.value)} />
        <OQueFalta itens={[motivo.trim().length < 5 && 'escrever o motivo, com pelo menos 5 letras']} />
        <div className="row rodape" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={motivo.trim().length < 5}
                  onClick={async () => {
                    setErro('');
                    try { await enviar(motivo.trim()); onPronto(); } catch (e) {
                      setErro(e instanceof Error ? e.message : 'Não foi possível gravar.');
                    }
                  }}>{botao}</button>
        </div>
      </div>
    </div>
  );
}

/** JUNTAR PAPEL a uma nota já lançada. */
function FolhaJuntarPapel({ c, onFechar, onPronto }: { c: Compra; onFechar: () => void; onPronto: (aviso: string) => void }) {
  const [papeis, setPapeis] = useState<PapelEscolhido[]>([]);
  const [erro, setErro] = useState('');
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-juntar-papel"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-juntar-papel">Juntar papel à nota</h3>
        <p className="mutetxt">{c.fornecedor ?? 'Nota'}{c.nota ? `, nota ${c.nota}` : ''}, de {dia(String(c.em).slice(0, 10))}. A nota, o DANFE, o DACTE e o comprovante de pagamento, quantos forem.</p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <PapeisParaJuntar id="jp-arq" papeis={papeis} onMudar={setPapeis} />
        <OQueFalta itens={[papeis.length === 0 && 'tirar a foto ou escolher o arquivo do papel']} />
        <div className="row rodape" style={{ gap: 8, marginTop: 16 }}>
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={papeis.length === 0}
                  onClick={async () => {
                    setErro('');
                    const falharam = await enviarPapeis(c.id, papeis);
                    if (falharam.length === papeis.length) { setErro('Nenhum papel chegou. Confira o sinal e tente de novo.'); return; }
                    onPronto(falharam.length
                      ? `Juntados ${papeis.length - falharam.length}; não chegaram: ${falharam.join(', ')}.`
                      : papeis.length === 1 ? 'Papel juntado à nota.' : `${papeis.length} papéis juntados à nota.`);
                  }}>Juntar</button>
        </div>
      </div>
    </div>
  );
}

const NOME_DO_CAMPO: Record<string, string> = {
  tipo: 'tipo do gasto', em: 'data', fornecedor: 'fornecedor', cnpj: 'CNPJ', nota: 'número', chave: 'chave',
  totalCentavos: 'valor total', observacao: 'observação', itens: 'itens',
};
const valorNaHistoria = (k: string, x: unknown) =>
  x == null || x === '' ? 'em branco'
    : k === 'totalCentavos' ? reaisDe(Number(x))
    : k === 'em' ? dia(String(x))
    : k === 'chave' ? formatarChave(String(x))
    : k === 'itens' ? (Array.isArray(x) ? (x as any[]).map((i) => `${String(i.quantidade).replace('.', ',')} ${i.medicamento}`).join('; ') : '')
    : String(x);
function frasesDaMudanca(m: MudancaDaNota) {
  if (m.tipo === 'retirada') return 'Retirada da conta';
  if (m.tipo === 'devolvida') return 'Devolvida à conta';
  if (m.tipo === 'papel_tirado') return `Papel tirado: ${String((m.antes as any).papel ?? '')}`;
  return Object.keys(m.depois).map((k) => k === 'tipo' ? 'tipo do gasto trocado'
    : `${NOME_DO_CAMPO[k] ?? k}: ${valorNaHistoria(k, m.antes[k])} para ${valorNaHistoria(k, m.depois[k])}`).join('; ');
}

/**
 * O CARTÃO DA NOTA, com o que se faz com ela. `onVer` abre um papel pela rota que registra a
 * abertura; `podeMexer` diz se quem olha lança notas.
 */
export function CartaoDaNota({ c, podeMexer, onVer, onMudou, tipos }: {
  c: Compra; podeMexer: boolean;
  /* No Financeiro (fase 343): o cartão diz o tipo, e a correção deixa trocá-lo. */
  tipos?: TipoDeGasto[];
  onVer: (rota: string, nome: string) => void;
  onMudou: (aviso: string) => void;
}) {
  const [folha, setFolha] = useState<null | 'corrigir' | 'juntar' | 'retirar' | 'devolver' | { tirar: PapelDaNota }>(null);
  const retirada = c.retirada;
  const papeis = c.papeis ?? [];
  const fechar = () => setFolha(null);
  const pronto = (aviso: string) => { setFolha(null); onMudou(aviso); };
  return (
    <div className={`card stack cartao-nota${retirada ? ' nota-retirada' : ''}`}>
      <div className="row">
        <b className="ff grow">{c.itens}</b>
        {retirada
          ? <span className="pill c-mute">retirada</span>
          : <span className={`pill ${c.temAnexo ? 'c-ok' : 'c-warn'}`}>{c.temAnexo ? 'com nota' : 'sem nota'}</span>}
        {!retirada && !c.temComprovante && <span className="pill c-mute">sem comprovante</span>}
      </div>
      {tipos && c.tipo && <div className="mutetxt tipo-da-nota">{c.tipo}</div>}
      <div className="mutetxt">
        {new Date(isoNaInstituicao(String(c.em).slice(0, 10))).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
        {c.fornecedor ? ` · ${c.fornecedor}` : ''}
        {c.totalCentavos != null ? ` · ${reaisDe(c.totalCentavos)}` : ' · sem valor lançado'}
      </div>
      {retirada && (
        <div className="notice c-mute">
          Retirada da conta por {retirada.por ?? 'alguém da equipe'}, em {dia(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(retirada.em)))}: {retirada.motivo}. Não soma no gasto.
        </div>
      )}
      {!retirada && c.somaDiferenteDoTotal && c.somaDosItensCentavos != null && c.totalCentavos != null && (
        <div className="mutetxt c-warn">
          A soma dos itens dá {reaisDe(c.somaDosItensCentavos)} e o total da nota é {reaisDe(c.totalCentavos)}.
          Se há frete ou desconto, está certo; senão, confira a nota.
        </div>
      )}
      {(c.nota || c.cnpj) && (
        <div className="mutetxt">
          {c.nota ? `Nota ${c.nota}` : 'Nota sem número'}{c.cnpj ? ` · CNPJ ${c.cnpj}` : ''}
        </div>
      )}
      {c.chave && <div className="mutetxt">Chave {c.chave}</div>}
      {(c.itensDaNota ?? []).length > 0 && (
        <ul className="lista">
          {c.itensDaNota!.map((it, k) => (
            <li key={k} className="mutetxt">
              {String(it.quantidade).replace('.', ',')} {it.unidade} · {it.medicamento}
              {it.valorUnitarioCentavos != null ? ` · ${reaisDe(it.valorUnitarioCentavos)} cada` : ''}
              {it.lote ? ` · lote ${it.lote}` : ''}
              {it.validade ? ` · validade ${dia(it.validade)}` : ''}
            </li>
          ))}
        </ul>
      )}
      {papeis.length > 0 && (
        <ul className="lista papeis-da-nota" aria-label="Os papéis da nota">
          {papeis.map((p) => (
            <li key={p.id} className="papel-da-nota">
              <div><b>{NOME_DO_PAPEL[p.tipo]}</b><span className="mutetxt"> · {p.nome}</span></div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <BotaoOlho rotulo={VER_O_PAPEL[p.tipo]} titulo={`${NOME_DO_PAPEL[p.tipo]}: ${p.nome}`}
                           onClick={() => onVer(`/medications/purchases/papeis/${p.id}/file`, `${NOME_DO_PAPEL[p.tipo]} · ${p.nome}`)} />
                {podeMexer && !retirada && (
                  <button type="button" className="btn sm ghost" aria-label={`Tirar ${NOME_DO_PAPEL[p.tipo]} ${p.nome}`}
                          onClick={() => setFolha({ tirar: p })}>Tirar</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {!papeis.length && c.referencia && (
        <div className="row">
          <span className="mutetxt grow">A nota está no Drive.</span>
          <BotaoOlho rotulo="Ver a nota" onClick={() => onVer(`/medications/purchases/${c.id}/file`, c.nomeDoAnexo ?? 'Nota fiscal')} />
        </div>
      )}
      {(c.mudancas ?? []).length > 0 && (
        <details className="historia-da-nota">
          <summary>O que mudou na nota: {quantos(c.mudancas!.length, 'mudança', 'mudanças')}</summary>
          <ul className="lista">
            {c.mudancas!.map((m, k) => (
              <li key={k} className="mutetxt">
                {dia(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(m.em)))}, {m.por ?? 'alguém da equipe'}: {frasesDaMudanca(m)}
                {m.motivo ? `. Motivo: ${m.motivo}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="mutetxt">Registrado por {c.compradoPor}.</div>
      {podeMexer && (
        <div className="row acoes-da-nota" style={{ gap: 6, flexWrap: 'wrap' }}>
          {!retirada && <button data-acolhe-abre="" type="button" className="btn sm sec" onClick={() => setFolha('corrigir')}>Completar ou corrigir</button>}
          {!retirada && <button data-acolhe-abre="" type="button" className="btn sm sec" onClick={() => setFolha('juntar')}><Icone nome="foto" /> Juntar papel</button>}
          {!retirada
            ? <button type="button" className="btn sm ghost" onClick={() => setFolha('retirar')}>Retirar a nota</button>
            : <button type="button" className="btn sm ghost" onClick={() => setFolha('devolver')}>Devolver à conta</button>}
        </div>
      )}
      {folha === 'corrigir' && <FolhaCorrigirNota c={c} onFechar={fechar} onPronto={pronto} tipos={tipos} />}
      {folha === 'juntar' && <FolhaJuntarPapel c={c} onFechar={fechar} onPronto={pronto} />}
      {(folha === 'retirar' || folha === 'devolver') && (
        <FolhaDoMotivo id={folha === 'retirar' ? 'retirar-nota' : 'devolver-nota'}
          titulo={folha === 'retirar' ? 'Retirar a nota da conta' : 'Devolver a nota à conta'}
          explica={folha === 'retirar'
            ? 'A nota sai das somas e da prestação, e fica na lista como retirada, com o seu nome e o motivo. Use quando foi lançada por engano ou repetida.'
            : 'A nota volta a somar no gasto e a entrar na prestação.'}
          rotulo="Motivo" botao={folha === 'retirar' ? 'Retirar a nota' : 'Devolver a nota'}
          exemplo={folha === 'retirar' ? 'Ex.: lancei a mesma nota duas vezes.' : 'Ex.: retirei por engano.'}
          enviar={(motivo) => api(`/medications/purchases/${c.id}/retirar`, { method: 'POST',
            body: JSON.stringify({ retirar: folha === 'retirar', motivo }) })}
          onFechar={fechar}
          onPronto={() => pronto(folha === 'retirar' ? 'Nota retirada da conta. Ela continua na lista.' : 'Nota devolvida à conta.')} />
      )}
      {folha && typeof folha === 'object' && (
        <FolhaDoMotivo id="tirar-papel" titulo={`Tirar ${NOME_DO_PAPEL[folha.tirar.tipo]} da nota`}
          explica="O papel sai da nota e da prestação. O arquivo fica guardado, com o seu nome e o motivo."
          rotulo="Motivo" botao="Tirar o papel" exemplo="Ex.: era o comprovante de outra nota."
          enviar={(motivo) => api(`/medications/purchases/papeis/${folha.tirar.id}/tirar`, { method: 'POST', body: JSON.stringify({ motivo }) })}
          onFechar={fechar} onPronto={() => pronto('Papel tirado da nota.')} />
      )}
    </div>
  );
}
