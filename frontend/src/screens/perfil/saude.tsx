/** A aba Saúde do perfil: o histórico, o sigilo, as internações, os registros de saúde e os remédios com as receitas. */
import { PeriodoNoHospital } from '../Internacao';
import { useEffect, useState } from 'react';
import { FolhaReceitas } from '../Saude';
import { OQueFalta } from '../../o-que-falta';
import { api } from '../../api';
import { dia, diaEHora, maisNovoEmCima } from '../../rotulos';
import { useAosPoucos } from '../../aos-poucos';
import { Secao } from './comum';

/**
 * O HISTÓRICO DE SAÚDE NO PERFIL (fase 275, pedido de 05/11).
 *
 * *"Na saúde os mais antigos vão ficando pro final e a cada lançamento vai
 * ficando mais acima, assim fica mais fácil acompanhar o desenvolvimento."* O
 * histórico existia na tela da Saúde, atrás de um botão por criança; o perfil
 * mostrava a alergia e o remédio e não a história. Aqui ele é uma linha só, as
 * consultas e os registros de quem acompanhou, cada um com a data e a hora, o
 * mais novo em cima. Lê pela mesma rota da Saúde, com o acesso de quem abre: se
 * a rota recusa, o bloco não aparece. As doses do dia ficam no Dia e na Saúde.
 */
type ItemDoHistorico = {
  id: string; quando: string; tipo: 'consulta' | 'registro'; titulo: string;
  linhas: string[]; estado: string; tom: string;
  /* O sigilo por registro (fase 287). */
  qual: 'consulta' | 'atendimento'; registroId: string; sigiloso: boolean; oculto: boolean;
  podeMarcar: boolean; podeTirar: boolean;
  historicoDoSigilo: { sigiloso: boolean; motivo: string | null; por: string | null; em: string }[];
  /* O cartão que junta a consulta e o relato (fase 368) marca e tira o sigilo dos dois. */
  alvos?: { qual: 'consulta' | 'atendimento'; registroId: string; sigiloso: boolean;
            podeMarcar: boolean; podeTirar: boolean }[];
};
export function HistoricoDeSaude({ personId, nome }: { personId: string; nome: string }) {
  const [itens, setItens] = useState<ItemDoHistorico[] | null>(null);
  const [recusou, setRecusou] = useState(false);
  const [mexendo, setMexendo] = useState<{ item: ItemDoHistorico; sigiloso: boolean } | null>(null);
  const [aviso, setAviso] = useState('');
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    let vivo = true;
    api<{ atendimentos: any[]; evolucoes: any[] }>(`/nursing/history/${personId}`)
      .then((d) => {
        if (!vivo) return;
        const sigilo = (x: any, qual: 'consulta' | 'atendimento') => ({
          qual, registroId: x.id as string, sigiloso: !!x.sigiloso, oculto: !!x.conteudoOculto,
          podeMarcar: !!x.podeMarcar, podeTirar: !!x.podeTirar, historicoDoSigilo: x.historicoDoSigilo ?? [],
        });
        const consultas: ItemDoHistorico[] = (d.atendimentos ?? []).map((a) => a.conteudoOculto ? {
          id: `c-${a.id}`, quando: a.quando, tipo: 'consulta' as const, titulo: 'Registro de saúde sigiloso',
          linhas: [a.por ? `Registrou: ${a.por}` : ''].filter(Boolean),
          estado: 'Sigiloso', tom: 'c-info', ...sigilo(a, 'consulta'),
        } : {
          id: `c-${a.id}`, quando: a.quando, tipo: 'consulta' as const, titulo: a.tipoRotulo,
          linhas: [
            [a.especialidade, a.local].filter(Boolean).join(' · '),
            a.profissional ? `Atendeu: ${a.profissional}` : '',
            a.motivo ? `Motivo: ${a.motivo}` : '',
            a.desfecho ? `Desfecho: ${a.desfecho}` : '',
            a.retornoEm ? `Retorno em ${dia(a.retornoEm)}${a.retornoVencido ? ', a data já passou' : ''}` : '',
            a.por ? `Registrou: ${a.por}` : '',
          ].filter(Boolean),
          estado: a.statusRotulo,
          tom: a.retornoVencido ? 'c-crit' : a.status === 'em_andamento' ? 'c-warn'
            : a.status === 'retorno_pendente' ? 'c-med' : 'c-ok',
          ...sigilo(a, 'consulta'),
        });
        const registros: ItemDoHistorico[] = (d.evolucoes ?? []).map((e) => e.conteudoOculto ? {
          id: `r-${e.id}`, quando: e.quando, tipo: 'registro' as const, titulo: 'Registro de saúde sigiloso',
          linhas: [e.acompanhante ? `Registrou: ${e.acompanhante}` : ''].filter(Boolean),
          estado: 'Sigiloso', tom: 'c-info', ...sigilo(e, 'atendimento'),
        } : {
          id: `r-${e.id}`, quando: e.quando, tipo: 'registro' as const, titulo: e.tipoRotulo,
          linhas: [
            e.quemLevou ? `Levou: ${e.quemLevou}${e.acompanhante ? ` · registrou: ${e.acompanhante}` : ''}`
              : e.acompanhante ? `Acompanhou: ${e.acompanhante}` : '',
            e.estadoRetorno ? `Como voltou: ${e.estadoRetorno}` : '',
            e.orientacoes ? `Orientações: ${e.orientacoes}` : '',
            e.complementoEnfermagem ? `A Enfermagem: ${e.complementoEnfermagem}` : '',
          ].filter(Boolean),
          estado: e.statusRotulo,
          tom: e.status === 'assinada' ? 'c-ok' : e.status === 'complemento_solicitado' ? 'c-warn' : 'c-med',
          ...sigilo(e, 'atendimento'),
        });
        /*
         * UMA IDA AO MÉDICO, UM CARTÃO (fase 368). Quem volta da consulta registra o
         * relato, e o servidor guarda junto a consulta: o histórico mostrava os dois, e
         * com trinta consultas dizia "60 registros", a consulta sem quem registrou e o
         * relato logo abaixo, com a mesma hora. O relato que aponta a consulta vira um
         * cartão só, com o título e o lugar da consulta e o que quem acompanhou contou.
         * O sigilo continua por registro: marcar ou tirar no cartão vale para os dois.
         */
        const porId = new Map(consultas.map((c) => [c.registroId, c]));
        const juntos: ItemDoHistorico[] = [];
        for (const r of registros) {
          const e = (d.evolucoes ?? []).find((x: any) => x.id === r.registroId);
          const c = e?.consultaId ? porId.get(e.consultaId) : undefined;
          if (!c) { juntos.push(r); continue; }
          porId.delete(c.registroId);
          const oculto = c.oculto || r.oculto;
          juntos.push({
            ...r,
            titulo: oculto ? 'Registro de saúde sigiloso' : c.titulo,
            /* "Registrou" da consulta só quando não é quem acompanhou: era a mesma pessoa duas vezes. */
            /* Sigiloso um dos dois, o cartão mostra só quem esteve: nem o conteúdo da consulta
               nem o relato da mesma ida ao médico (a revisão das regras da 367). */
            linhas: oculto ? r.linhas.filter((l) => /^(Registrou|Acompanhou|Levou): /.test(l)) : [
              ...c.linhas.filter((l) => !(l.startsWith('Registrou: ')
                && r.linhas.some((x) => x.includes(l.slice('Registrou: '.length))))),
              ...r.linhas],
            /* O retorno vencido da consulta pesa mais que a triagem do relato. */
            tom: c.tom === 'c-crit' ? c.tom : r.tom,
            sigiloso: c.sigiloso || r.sigiloso, oculto,
            podeMarcar: (c.podeMarcar || r.podeMarcar) && !(c.sigiloso && r.sigiloso),
            podeTirar: c.podeTirar || r.podeTirar,
            historicoDoSigilo: [...c.historicoDoSigilo, ...r.historicoDoSigilo]
              .sort((x, y) => x.em.localeCompare(y.em)),
            alvos: [c, r].map((x) => ({ qual: x.qual, registroId: x.registroId, sigiloso: x.sigiloso,
                                         podeMarcar: x.podeMarcar, podeTirar: x.podeTirar })),
          });
        }
        setItens(maisNovoEmCima([...porId.values(), ...juntos], (x) => x.quando));
      })
      .catch(() => { if (vivo) setRecusou(true); });
    return () => { vivo = false; };
  }, [personId, versao]);
  /* Os oito mais recentes, e os antigos de vinte em vinte (fase 368): cinco anos de saúde eram 240 cartões. */
  const historico = useAosPoucos(itens, 8, 20);
  if (recusou) return null;
  const mostrados = historico.mostrados;
  return (
    <Secao titulo="Histórico de saúde, o mais recente em cima" id="perfil-historico-saude">
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}
      {!itens && <p className="mutetxt" style={{ margin: 0 }}>Abrindo…</p>}
      {itens && itens.length === 0 && (
        <p className="mutetxt" style={{ margin: 0 }}>
          Nenhuma consulta nem registro de saúde de {nome} ainda.
        </p>
      )}
      {itens && itens.length > 0 && (
        <ul className="lista historico-saude">
          {mostrados.map((x) => (
            <li key={x.id} data-sigiloso={x.sigiloso ? '' : undefined}>
              <div className="row">
                <div className="grow">
                  <b className="ff">{x.titulo}</b>
                  <div className="mutetxt">{diaEHora(x.quando)}</div>
                </div>
                {x.sigiloso && !x.oculto && <span className="pill c-info">Sigiloso</span>}
                <span className={`pill ${x.tom}`}>{x.estado}</span>
              </div>
              {x.oculto && (
                <div className="mutetxt">O conteúdo fica com a Enfermagem, a técnica e a coordenação.</div>
              )}
              {x.linhas.map((l) => <div key={l} className="mutetxt">{l}</div>)}
              {x.historicoDoSigilo.map((h, i) => (
                <div key={i} className="mutetxt">
                  {h.sigiloso ? 'Marcado como sigiloso' : 'Sigilo tirado'} por {h.por ?? 'alguém da equipe'} em {diaEHora(h.em)}
                  {h.motivo ? `: ${h.motivo}` : ''}
                </div>
              ))}
              {(x.podeMarcar || x.podeTirar) && (
                <div className="row" style={{ gap: 8, marginTop: 4 }}>
                  {x.podeMarcar && (
                    <button type="button" className="btn sm ghost" onClick={() => setMexendo({ item: x, sigiloso: true })}>
                      Marcar como sigiloso
                    </button>
                  )}
                  {x.podeTirar && (
                    <button type="button" className="btn sm ghost" onClick={() => setMexendo({ item: x, sigiloso: false })}>
                      Tirar o sigilo
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {historico.botao}
      {mexendo && (
        <FolhaDoSigilo item={mexendo.item} sigiloso={mexendo.sigiloso} onFechar={() => setMexendo(null)}
          onPronto={(msg) => { setMexendo(null); setAviso(msg); setVersao((v) => v + 1); }} />
      )}
    </Secao>
  );
}

/**
 * MARCAR OU TIRAR O SIGILO (fase 287). Marcar diz quem passa a ler; tirar pede o motivo,
 * que fica no histórico do registro com o nome e a hora.
 */
function FolhaDoSigilo({ item, sigiloso, onFechar, onPronto }: {
  item: ItemDoHistorico; sigiloso: boolean; onFechar: () => void; onPronto: (aviso: string) => void;
}) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const pode = sigiloso || motivo.trim().length >= 5;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-sigilo"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-sigilo">{sigiloso ? 'Marcar como sigiloso' : 'Tirar o sigilo'}</h3>
        <p className="mutetxt">
          {sigiloso
            ? 'O conteúdo deste registro passa a ficar só com a Enfermagem, a técnica e a coordenação. Os outros veem que existe, o dia e quem registrou.'
            : 'O conteúdo volta a ficar para quem lê a saúde da criança. O motivo fica no histórico do registro, com o seu nome.'}
        </p>
        <label className="f" htmlFor="sig-mot">{sigiloso ? 'Por quê (se quiser dizer)' : 'Por quê'}</label>
        <textarea id="sig-mot" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          !sigiloso && motivo.trim().length < 5 && 'escrever o motivo, com pelo menos 5 letras',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={async () => {
            setErro('');
            try {
              const alvos = (item.alvos ?? [{ qual: item.qual, registroId: item.registroId, sigiloso: item.sigiloso,
                                              podeMarcar: item.podeMarcar, podeTirar: item.podeTirar }])
                .filter((x) => (sigiloso ? !x.sigiloso && x.podeMarcar : x.sigiloso && x.podeTirar));
              let aviso = '';
              let feitos = 0;
              try {
                for (const x of alvos) {
                  try {
                    const r = await api<{ aviso: string }>(
                      `/nursing/health-records/${x.registroId}/confidential`,
                      { method: 'POST', body: JSON.stringify({ qual: x.qual, sigiloso, motivo: motivo.trim() || null }) });
                    aviso = r.aviso; feitos += 1;
                  } catch (e) {
                    /* O servidor leva a consulta junto com o relato: a segunda já chega pronta (fase 368). */
                    if (feitos > 0 && /já é sigiloso|não é sigiloso/.test(e instanceof Error ? e.message : '')) continue;
                    throw e;
                  }
                }
              } catch (e) {
                /* Com dois registros, o primeiro pode ter valido: a frase diz, e a lista se relê. */
                if (feitos > 0) {
                  onPronto(`A consulta mudou e o relato de quem acompanhou não: ${e instanceof Error ? e.message : 'tente de novo no cartão'}`);
                  return;
                }
                throw e;
              }
              onPronto(aviso);
            } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível mudar o sigilo.'); }
          }}>{sigiloso ? 'Marcar como sigiloso' : 'Tirar o sigilo'}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * AS INTERNAÇÕES DA CRIANÇA, QUE ABREM (fase 372). Até aqui eram uma lista que não abria, e o
 * educador, que não tem a tela da internação, não chegava ao diário que a técnica ou a
 * coordenação o autorizaram a ler. Cada linha abre o período no hospital, com a volta à lista.
 */
export function InternacoesDoAcolhido({ personId, papel }: { personId: string; papel: string }) {
  const [aberta, setAberta] = useState<string | null>(null);
  const [linhas, setLinhas] = useState<{
    id: string; hospital: string; motivo: string | null;
    desde: string; ate: string | null; status: string; desfecho: string | null;
    abriu: string | null; encerrou: string | null;
  }[] | null>(null);

  useEffect(() => {
    let vivo = true;
    api<any[]>(`/nursing/hospitalizations/person/${personId}`)
      .then((d) => { if (vivo) setLinhas(d); })
      .catch(() => { if (vivo) setLinhas([]); });
    return () => { vivo = false; };
  }, [personId]);

  if (!linhas || linhas.length === 0) return null;
  if (aberta) {
    return (
      <Secao titulo="Internações hospitalares">
        <PeriodoNoHospital id={aberta} papel={papel} onVoltar={() => setAberta(null)} />
      </Secao>
    );
  }
  return (
    <Secao titulo="Internações hospitalares">
      <ul className="lista">
        {maisNovoEmCima(linhas, (h) => h.desde).map((h) => (
          <li key={h.id}>
            <button data-acolhe-entra="" className="linha-que-abre grow" onClick={() => setAberta(h.id)}>
              <b className="ff">{h.hospital}</b>
              <div className="mutetxt linhadois">
                {dia(String(h.desde).slice(0, 10))}
                {h.ate ? ` — ${dia(String(h.ate).slice(0, 10))}` : ' — em andamento'}
                {h.desfecho ? ` · ${h.desfecho}` : ''}
                {h.abriu ? ` · abriu: ${h.abriu}` : ''}
              </div>
              {h.motivo && <div>{h.motivo}</div>}
            </button>
          </li>
        ))}
      </ul>
    </Secao>
  );
}

/** Quem registra alergia, condição e restrição (fase 166): o mesmo que o banco. */
export const ESCREVE_SAUDE = ['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'];

export function FolhaRegistroDeSaude({ qual, onFechar, onSalvar }: {
  qual: 'condicao' | 'restricao'; onFechar: () => void;
  onSalvar: (d: Record<string, unknown>) => Promise<void>;
}) {
  const [d, setD] = useState({ tipo: 'alergia', descricao: '', gravidade: '', alertaEssencial: false,
    restricao: '', substituicao: '', orientacao: '' });
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const pronto = qual === 'condicao' ? d.descricao.trim().length >= 3 : d.restricao.trim().length >= 2;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-saude-reg"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-saude-reg">{qual === 'condicao' ? 'Alergia ou condição de saúde' : 'Restrição alimentar'}</h3>
        {qual === 'condicao' ? (
          <>
            <label className="f" htmlFor="sr-tipo">O que é</label>
            <select id="sr-tipo" value={d.tipo} onChange={(e) => setD({ ...d, tipo: e.target.value })}>
              <option value="alergia">Alergia</option>
              <option value="intolerancia">Intolerância</option>
              <option value="condicao">Outra condição de saúde</option>
            </select>
            <label className="f" htmlFor="sr-desc">{d.tipo === 'condicao' ? 'Qual condição' : 'A quê'}</label>
            <input id="sr-desc" className="field" value={d.descricao}
                   onChange={(e) => setD({ ...d, descricao: e.target.value })}
                   placeholder={d.tipo === 'condicao' ? 'Ex.: asma' : 'Ex.: dipirona'} />
            <label className="f" htmlFor="sr-grav">Gravidade</label>
            <select id="sr-grav" value={d.gravidade} onChange={(e) => setD({ ...d, gravidade: e.target.value })}>
              <option value="">Não informada</option>
              <option value="leve">Leve</option>
              <option value="moderada">Moderada</option>
              <option value="grave">Grave</option>
            </select>
            <label className="f">
              <input id="sr-alerta" type="checkbox" checked={d.alertaEssencial}
                     onChange={(e) => setD({ ...d, alertaEssencial: e.target.checked })} />
              {' '}Alerta essencial <small>(aparece no alto do perfil, na chamada e no resumo de saúde)</small>
            </label>
          </>
        ) : (
          <>
            <label className="f" htmlFor="sr-rest">O que não pode ser servido</label>
            <input id="sr-rest" className="field" value={d.restricao}
                   onChange={(e) => setD({ ...d, restricao: e.target.value })} placeholder="Ex.: leite e derivados" />
            <label className="f" htmlFor="sr-subs">O que servir no lugar</label>
            <input id="sr-subs" className="field" value={d.substituicao}
                   onChange={(e) => setD({ ...d, substituicao: e.target.value })} placeholder="Ex.: bebida vegetal" />
            <label className="f" htmlFor="sr-ori">Orientação para a cozinha</label>
            <input id="sr-ori" className="field" value={d.orientacao}
                   onChange={(e) => setD({ ...d, orientacao: e.target.value })} />
            <p className="mutetxt">A folha da cozinha mostra a restrição e a substituição, e nunca o motivo clínico.</p>
          </>
        )}
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          qual === 'condicao' ? d.descricao.trim().length < 3 && 'escrever a alergia ou a condição' : d.restricao.trim().length < 2 && 'escrever a restrição',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pronto || ocupado} onClick={async () => {
            setErro(''); setOcupado(true);
            try {
              await onSalvar(qual === 'condicao'
                ? { tipo: d.tipo, descricao: d.descricao.trim(), gravidade: d.gravidade || undefined,
                    alertaEssencial: d.alertaEssencial }
                : { restricao: d.restricao.trim(), substituicao: d.substituicao.trim() || undefined,
                    orientacao: d.orientacao.trim() || undefined });
            } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível registrar.'); }
            finally { setOcupado(false); }
          }}>Registrar</button>
        </div>
      </div>
    </div>
  );
}

export function FolhaEncerrarSaude({ nome, onFechar, onEncerrar }: {
  nome: string; onFechar: () => void; onEncerrar: (motivo: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-saude-fim"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-saude-fim">Encerrar: {nome}</h3>
        <p className="mutetxt">O registro sai do perfil e continua no histórico, com o motivo e o seu nome.</p>
        <label className="f" htmlFor="sf-motivo">Por que deixou de valer</label>
        <input id="sf-motivo" className="field" value={motivo} onChange={(e) => setMotivo(e.target.value)}
               placeholder="Ex.: exame novo descartou a alergia" />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          motivo.trim().length < 5 && 'escrever o motivo, com pelo menos 5 letras',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={motivo.trim().length < 5} onClick={async () => {
            try { await onEncerrar(motivo.trim()); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível encerrar.'); }
          }}>Encerrar</button>
        </div>
      </div>
    </div>
  );
}

/**
 * OS REMÉDIOS DELA E AS RECEITAS (fase 217, pedido de 14/10).
 *
 * A receita sempre teve lugar, presa ao esquema na tela da Saúde, e espelhada
 * no dossiê. No perfil, quem cuida da saúde não via de qual remédio ela era.
 * Aqui ficam os esquemas desta criança, cada um com as receitas e bulas, e o
 * anexar é o mesmo da Saúde. O educador não vê: a receita traz o que não muda
 * o que ele faz no plantão, como na tela da Saúde.
 */
export function RemediosEReceitas({ personId, houseId, papel }: { personId: string; houseId: string; papel: string }) {
  const [esquemas, setEsquemas] = useState<{ id: string; medicamento: string; dose: string;
    rotulo: string; acolhido: { id: string } }[] | null>(null);
  const [receitasDe, setReceitasDe] = useState<{ id: string; medicamento: string } | null>(null);
  useEffect(() => {
    api<{ esquemas: any[] }>(`/medications/prescriptions?houseId=${houseId}`)
      .then((r) => setEsquemas(r.esquemas.filter((e) => e.acolhido?.id === personId)))
      .catch(() => setEsquemas([]));
  }, [personId, houseId]);
  if (!esquemas) return null;
  return (
    <div className="remedios-e-receitas" style={{ marginTop: 14 }}>
      <div className="eyebrow">Remédios e receitas</div>
      {esquemas.length === 0 && <p className="mutetxt">Nenhum remédio em uso registrado.</p>}
      <ul className="lista">
        {esquemas.map((e) => (
          <li key={e.id} className="row">
            <span className="grow">
              <b className="ff">{e.medicamento}</b>
              <span className="mutetxt linhadois">{e.dose} · {e.rotulo}</span>
            </span>
            <button data-acolhe-entra="" className="btn sm sec" aria-label={`Receitas de ${e.medicamento}`}
                    onClick={() => setReceitasDe(e)}>Receitas</button>
          </li>
        ))}
      </ul>
      {receitasDe && <FolhaReceitas esquema={receitasDe} papel={papel} onFechar={() => setReceitasDe(null)} />}
    </div>
  );
}
