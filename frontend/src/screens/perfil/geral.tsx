/** A aba Geral do perfil: quem ela é, os números, os compromissos e o que falta no cadastro. */
import { useEffect, useState } from 'react';
import { rotuloDaRaca } from '../../../../backend/src/modules/people/dados-do-cadastro.regra';
import { OQueFalta } from '../../o-que-falta';
import { ITENS_QUE_NAO_SE_APLICAM } from '../../../../backend/src/modules/people/dados-do-cadastro.regra';
import { api } from '../../api';
import { dia, diaEHora } from '../../rotulos';
import { AvatarQueAbre } from '../../avatar';
import { quantos } from '../../../../backend/src/kernel/common/quantos';
import { QUEM_CADASTRA, hojeISO, Secao } from './comum';
import type { PerfilDaCrianca, AbaDoPerfil } from './comum';
type CompromissoDoDia = {
  compromissoId: string; em: string; hora: string; titulo: string; local: string | null;
  tipo: string; desmarcada?: boolean; coletivo?: boolean;
};
function CompromissosDoAcolhido({ houseId, personId, nome }: { houseId: string; personId: string; nome: string }) {
  const [lista, setLista] = useState<CompromissoDoDia[] | null>(null);
  useEffect(() => {
    let vivo = true;
    const de = hojeISO();
    const ate = new Date(`${de}T12:00:00`);
    ate.setDate(ate.getDate() + 30);
    api<CompromissoDoDia[]>(`/activities/agenda?houseId=${houseId}&de=${de}&ate=${ate.toISOString().slice(0, 10)}&personId=${personId}`)
      .then((l) => { if (vivo) setLista(Array.isArray(l) ? l.filter((c) => !c.coletivo) : []); })
      .catch(() => { if (vivo) setLista([]); });
    return () => { vivo = false; };
  }, [houseId, personId]);
  if (!lista?.length) return null;
  /* O compromisso que se repete (a fono de toda terça e quinta) aparece UMA vez,
     com a próxima data e quantas vezes mais ele cai: cinco linhas iguais
     escondiam a audiência que vinha depois delas. */
  const porCompromisso = new Map<string, { primeiro: CompromissoDoDia; vezes: number; ultimo: string }>();
  for (const c of lista) {
    const g = porCompromisso.get(c.compromissoId);
    if (g) { g.vezes++; g.ultimo = c.em; } else porCompromisso.set(c.compromissoId, { primeiro: c, vezes: 1, ultimo: c.em });
  }
  const grupos = [...porCompromisso.values()];
  return (
    <section className="passagem" id="perfil-agenda">
      <div className="eyebrow">Os próximos compromissos de {nome} · {grupos.length}</div>
      <div className="card">
        <ul className="lista">
          {grupos.map(({ primeiro: c, vezes, ultimo }) => (
            <li key={c.compromissoId} className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              <span className="oc-quando" style={{ width: 58 }}>
                <b>{dia(c.em).slice(0, 5)}</b>
                <span>{c.hora}</span>
              </span>
              <div className="grow">
                <b className="ff">{c.titulo}</b>
                {c.local && <div className="mutetxt">{c.local}</div>}
                {vezes > 1 && (
                  <div className="mutetxt">E mais {vezes - 1 === 1 ? 'uma vez' : `${vezes - 1} vezes`} até {dia(ultimo).slice(0, 5)}.</div>
                )}
                {c.desmarcada && <span className="pill c-mute">Desmarcado</span>}
              </div>
            </li>
          ))}
        </ul>
        <p className="mutetxt" style={{ margin: '8px 0 0' }}>
          Os próximos trinta dias. A agenda inteira da casa fica na Agenda.
        </p>
      </div>
    </section>
  );
}

/** Os números da criança, da rota `/reports/acolhido/:id/numeros` (fase 221). */
export interface NumerosDaCrianca {
  geral: {
    acolhidaDesde: string | null; diasNoAcolhimento: number | null; episodio: number | null;
    episodios: number; casaDesde: string | null; diasNaCasa: number | null;
    casasNesteAcolhimento: number; pia: { vence: string | null; dias: number | null } | null;
  };
  saude: {
    remediosEmUso: number;
    doses30: { previstas: number; noHorario: number; foraDoHorario: number; naoDadas: number;
               semConfirmacao: number; ausente: number };
    atendimentos90: number; ultimoAtendimento: { dia: string; tipo: string } | null;
    proximoRetorno: string | null;
    internacoes: { total: number; agora: boolean; ultima: string | null } | null;
  };
  familia: { convivencias90: number; comAFamiliaAgora: boolean; saidas30: number };
  vida: { conquistas: number; ultimaConquista: { dia: string; tipo: string } | null; fotosEmQueAparece: number };
}

/** "7 meses", "1 ano e 2 meses", "12 dias": o tempo como a equipe fala. */
export function duracao(dias: number): string {
  if (dias < 31) return `${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  const meses = Math.floor(dias / 30.44);
  if (meses < 12) return `${meses} ${meses === 1 ? 'mês' : 'meses'}`;
  const anos = Math.floor(meses / 12); const resto = meses % 12;
  return `${anos} ${anos === 1 ? 'ano' : 'anos'}${resto ? ` e ${resto} ${resto === 1 ? 'mês' : 'meses'}` : ''}`;
}

/** Os números de uma aba em blocos: o número grande, a palavra embaixo (as contas da 200). */
export function Contas({ titulo, itens }: { titulo: string; itens: { n: number | string; rotulo: string }[] }) {
  return (
    <section className="passagem" aria-label={titulo}>
      <div className="eyebrow">{titulo}</div>
      <ul className="lista contas">
        {itens.map((i) => (
          <li key={i.rotulo} className={i.n === 0 ? 'zero' : ''}><span>{i.rotulo}</span><b>{i.n}</b></li>
        ))}
      </ul>
    </section>
  );
}

const TIPO_DE_ATENDIMENTO_DE_SAUDE: Record<string, string> = {
  consulta: 'consulta', exame: 'exame', urgencia: 'urgência', emergencia: 'emergência',
  internacao: 'internação', retorno: 'retorno', terapia: 'terapia',
};

/*
 * QUEM É (fase 221), num componente só desde a 315: a mesma ficha aparece na aba
 * Geral, no celular e no tablet, e no cabeçalho do perfil, no monitor, onde havia
 * um espaço vazio ao lado da foto. Uma ficha, dois lugares; nunca as duas à vista.
 */
export function FichaQuemE({ perfil: p, numeros }: { perfil: PerfilDaCrianca; numeros: NumerosDaCrianca | null }) {
  const g = numeros?.geral;
  const escola = p.escola && (p.escola.nome || p.escola.serie) ? p.escola : null;
  return (
    <ul className="ficha-geral">
      <li>
        <span>Idade</span><b>{p.idade} anos</b>
        <small>nasceu em {dia(p.nascimento)}</small>
      </li>
      <li>
        <span>Casa</span><b>{p.casaAtual ? p.casaAtual.nome : 'Sem casa no momento'}</b>
        {p.casaAtual && (
          <small>desde {dia(g?.casaDesde ?? p.casaAtual.desde)}{g?.diasNaCasa != null ? `, há ${duracao(g.diasNaCasa)}` : ''}</small>
        )}
      </li>
      <li>
        <span>No acolhimento</span>
        <b>{g?.diasNoAcolhimento != null ? `há ${duracao(g.diasNoAcolhimento)}` : 'Sem a data de entrada'}</b>
        {g?.acolhidaDesde && (
          <small>
            desde {dia(g.acolhidaDesde)}
            {g.episodios > 1 ? ` · ${g.episodio}º acolhimento` : ''}
            {g.casasNesteAcolhimento > 1 ? ` · ${g.casasNesteAcolhimento} casas neste acolhimento` : ''}
          </small>
        )}
      </li>
      <li>
        <span>Escola</span><b>{escola?.nome ?? 'Escola não informada'}</b>
        {escola && <small>{[escola.serie, escola.turno].filter(Boolean).join(' · ') || 'Série e turno não informados'}</small>}
      </li>
      {g?.pia && (
        <li>
          <span>PIA</span>
          <b>{!g.pia.vence ? 'Sem PIA com validade' : g.pia.dias! < 0 ? 'Vencido' : `Vale até ${dia(g.pia.vence)}`}</b>
          <small>
            {!g.pia.vence ? 'O PIA vai no dossiê, com a validade.'
              : g.pia.dias! < 0 ? `venceu em ${dia(g.pia.vence)}, há ${duracao(-g.pia.dias!)}`
              : `faltam ${duracao(g.pia.dias!)}`}
          </small>
        </li>
      )}
      <li>
        <span>Equipe de referência</span><b>{p.equipeReferencia ?? 'Não informada'}</b>
      </li>
    </ul>
  );
}

/*
 * A GERAL (fase 221): os dados DELA, que mudam devagar. É a primeira aba, e é
 * a que a técnica abre antes de uma audiência e a educadora nova abre no
 * primeiro plantão: quem é, onde mora, há quanto tempo está acolhida, em que
 * escola estuda, quem é a família dela e quem cuida do caso.
 */
/**
 * PARA COMPLETAR O CADASTRO (fase 326, pedido do dono em 15/11).
 *
 * O que ainda falta no cadastro da criança, numa lista só, cada item com o botão que leva ao
 * lugar de resolver: os documentos obrigatórios do dossiê, a família, os cuidados essenciais, a
 * escola e a equipe de referência, o RG e o cartão SUS. Some quando não falta nada. Não guarda
 * nada próprio: lê o perfil e o dossiê que já existem.
 */
export function ParaCompletarOCadastro({ perfil: p, onAba, onDossie, onCorrigir, onDetalhe, onMudou }: {
  perfil: PerfilDaCrianca; onAba: (a: AbaDoPerfil) => void; onDossie: () => void;
  onCorrigir: () => void; onDetalhe: () => void; onMudou: () => Promise<void>;
}) {
  const [faltamNoDossie, setFaltamNoDossie] = useState<string[] | null>(null);
  /* O item que não se aplica (fase 330): quem cadastra diz por quê, e o cartão deixa de pedi-lo. */
  const [dispensando, setDispensando] = useState<string | null>(null);
  const [porque, setPorque] = useState('');
  const [erroDispensa, setErroDispensa] = useState('');
  const naoSeAplica = new Set((p.naoSeAplica ?? []).map((x) => x.item));
  useEffect(() => {
    let vivo = true;
    api<{ categorias: { obrigatoriosQueFaltam: string[] }[] }>(`/people/${p.id}/dossie`)
      .then((d) => { if (vivo) setFaltamNoDossie(d.categorias.flatMap((c) => c.obrigatoriosQueFaltam)); })
      .catch(() => { if (vivo) setFaltamNoDossie([]); });
    return () => { vivo = false; };
  }, [p.id, p.documentos.length]);
  const itens: { chave: string; texto: string; botao: string; acao: () => void }[] = [];
  if (faltamNoDossie && faltamNoDossie.length) {
    itens.push({ chave: 'dossie', botao: 'Abrir o dossiê', acao: onDossie,
      /* O que falta é o ARQUIVO no dossiê (revisão de 01/12): o PIA pode estar em vigor na
         ficha, com a validade, e o papel dele ainda não ter sido anexado. */
      texto: `O arquivo no dossiê, ${quantos(faltamNoDossie.length, 'documento obrigatório', 'documentos obrigatórios')}: ${faltamNoDossie.join(', ')}.` });
  }
  if (!p.contatos.some((c) => c.ativo) && !naoSeAplica.has('familia')) {
    itens.push({ chave: 'familia', botao: 'Família e visitas', acao: () => onAba('familia'),
      texto: 'Ninguém da família cadastrado, nem a referência familiar autorizada.' });
  }
  if (!p.cuidadosEssenciais) {
    itens.push({ chave: 'cuidados', botao: 'Escrever os cuidados', acao: onDetalhe,
      texto: 'Os cuidados essenciais, o que quem cuida precisa saber já hoje.' });
  }
  if (!p.escola?.nome && !naoSeAplica.has('escola')) {
    itens.push({ chave: 'escola', botao: 'Escola e equipe', acao: onDetalhe, texto: 'A escola.' });
  }
  if (!p.equipeReferencia) {
    itens.push({ chave: 'equipe', botao: 'Escola e equipe', acao: onDetalhe, texto: 'A equipe de referência.' });
  }
  /* O NÚMERO, escrito na ficha: o papel do cartão SUS é outro item, o do dossiê. */
  if (!p.rg && !naoSeAplica.has('rg')) {
    itens.push({ chave: 'rg', botao: 'Corrigir o cadastro', acao: onCorrigir, texto: 'O número do RG, na ficha.' });
  }
  if (!p.cns && !naoSeAplica.has('cns')) {
    itens.push({ chave: 'cns', botao: 'Corrigir o cadastro', acao: onCorrigir, texto: 'O número do cartão SUS, na ficha.' });
  }
  if (faltamNoDossie === null || itens.length === 0) return null;
  return (
    <section className="card completar-cadastro" aria-label={`Para completar o cadastro de ${p.nome}`}>
      <div className="eyebrow">Para completar o cadastro de {p.nome}</div>
      <ul className="lista">
        {itens.map((i) => (
          <li key={i.chave} className="completar-item">
            <span>{i.texto}</span>
            <button className="btn sm sec" onClick={i.acao}>{i.botao}</button>
            {ITENS_QUE_NAO_SE_APLICAM.includes(i.chave) && dispensando !== i.chave && (
              <button className="btn sm ghost" onClick={() => { setDispensando(i.chave); setPorque(''); setErroDispensa(''); }}>
                Não se aplica
              </button>
            )}
            {dispensando === i.chave && (
              <div className="stack" style={{ flexBasis: '100%' }}>
                {erroDispensa && <div className="notice c-crit" role="alert">{erroDispensa}</div>}
                <label className="f" htmlFor={`nsa-${i.chave}`}>Por que não se aplica?</label>
                <textarea id={`nsa-${i.chave}`} value={porque} onChange={(e) => setPorque(e.target.value)}
                          placeholder="Ex.: bebê de quatro meses, o RG se faz depois." />
                <OQueFalta itens={[porque.trim().length < 10 && 'escrever o porquê, com pelo menos 10 letras']} />
                <div className="row rodape">
                  <button className="btn sec grow" onClick={() => setDispensando(null)}>Cancelar</button>
                  <button className="btn grow" disabled={porque.trim().length < 10} onClick={async () => {
                    setErroDispensa('');
                    try {
                      await api(`/people/${p.id}/cadastro/nao-se-aplica`, {
                        method: 'POST', body: JSON.stringify({ item: i.chave, motivo: porque.trim() }) });
                      setDispensando(null); await onMudou();
                    } catch (e) { setErroDispensa(e instanceof Error ? e.message : 'Não foi possível registrar.'); }
                  }}>Registrar</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function VisaoGeral({ perfil: p, numeros, papel, houseId, onAba, onMudou }: {
  perfil: PerfilDaCrianca; numeros: NumerosDaCrianca | null; papel: string; houseId: string;
  onAba: (a: AbaDoPerfil) => void; onMudou: () => Promise<void>;
}) {
  const g = numeros?.geral;
  const familiares = p.contatos.filter((c) => c.ativo);
  const escola = p.escola && (p.escola.nome || p.escola.serie) ? p.escola : null;
  const ic = p.identificacaoComplementar;
  const identificacao = [
    p.rg && ['RG', p.rg], p.cns && ['Cartão SUS', p.cns], ic?.nis && ['NIS', ic.nis],
    ic?.registroCivil && ['Registro civil', ic.registroCivil], ic?.genero && ['Gênero', ic.genero],
    ic?.raca && ['Cor ou raça', rotuloDaRaca(ic.raca) ?? ic.raca], ic?.naturalidade && ['Natural de', ic.naturalidade],
  ].filter(Boolean) as [string, string][];
  return (
    <>
      {/* No monitor a ficha mora no cabeçalho do perfil, ao lado da foto, e vale para
          todas as abas (fase 315); aqui ela fica para o celular e o tablet. */}
      <section className="passagem ficha-na-geral" aria-label={`Quem é ${p.nome}`} id="perfil-geral">
        <div className="eyebrow">Quem é {p.nome}</div>
        <FichaQuemE perfil={p} numeros={numeros} />
      </section>

      <section className="passagem" aria-label={`A família de ${p.nome}`}>
        <div className="eyebrow">A família · {familiares.length}</div>
        <div className="card">
          {familiares.length === 0 && (
            <p className="mutetxt" style={{ margin: 0 }}>Nenhum familiar cadastrado ainda.</p>
          )}
          <ul className="familiares">
            {familiares.map((c) => (
              <li key={c.id}>
                <AvatarQueAbre nome={c.nomeSocial || c.nome} de={{ contato: c.id }} temFoto={c.temFoto} tamanho={40}
                               legenda={c.vinculoRotulo} />
                <div className="grow">
                  <b className="ff">{c.nomeSocial || c.nome}</b>
                  <div className="mutetxt">
                    {c.vinculoRotulo}{c.telefone ? ` · ${c.telefone}` : ''}
                    {c.restrito ? ' · com restrição de contato' : ''}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className="btn sm sec" style={{ marginTop: 8 }} onClick={() => onAba('familia')}>
            Família e visitas
          </button>
        </div>
      </section>

      {(p.cuidadosEssenciais || QUEM_CADASTRA.includes(papel)) && (
        <Secao titulo="Cuidados essenciais">
          {p.cuidadosEssenciais
            ? <p className="bloco" style={{ marginTop: 0 }}>{p.cuidadosEssenciais}</p>
            : <p className="mutetxt" style={{ margin: 0 }}>
                Nada escrito ainda. É aqui que fica o que a educadora precisa saber antes de
                dar banho, de deixar sozinha ou de servir o prato.
              </p>}
        </Secao>
      )}

      <CompromissosDoAcolhido houseId={houseId} personId={p.id} nome={p.nome} />

      {(identificacao.length > 0 || p.filiacao) && (
        <Secao titulo="Identificação">
          <ul className="ficha-geral ficha-miuda">
            {identificacao.map(([r, v]) => <li key={r}><span>{r}</span><b>{v}</b></li>)}
            {p.filiacao && (
              <li><span>Filiação</span><b>{p.filiacao.split('\n').filter(Boolean).join(' · ')}</b></li>
            )}
          </ul>
        </Secao>
      )}

      {/* O que não se aplica no cadastro (fase 330), lido por quem cadastra: com quem disse,
          o porquê, e o Volta a se aplicar, que desfaz por linha nova (nada se apaga). */}
      {(p.naoSeAplica ?? []).length > 0 && QUEM_CADASTRA.includes(papel) && (
        <NaoSeAplica perfil={p} onMudou={onMudou} />
      )}
    </>
  );
}

const ROTULO_DO_ITEM: Record<string, string> = {
  rg: 'O RG', cns: 'O cartão SUS', familia: 'A família', escola: 'A escola',
};
function NaoSeAplica({ perfil: p, onMudou }: { perfil: PerfilDaCrianca; onMudou: () => Promise<void> }) {
  const [voltando, setVoltando] = useState<string | null>(null);
  const [porque, setPorque] = useState('');
  const [erro, setErro] = useState('');
  return (
    <Secao titulo="Não se aplica no cadastro">
      <ul className="lista-seca">
        {(p.naoSeAplica ?? []).map((x) => (
          <li key={x.item}>
            <b>{ROTULO_DO_ITEM[x.item] ?? x.item}</b>: {x.motivo}
            <span className="mutetxt"> ({x.por ?? 'equipe'}, {diaEHora(x.em)})</span>
            {voltando !== x.item ? (
              <button className="btn sm ghost" onClick={() => { setVoltando(x.item); setPorque(''); setErro(''); }}>
                Volta a se aplicar
              </button>
            ) : (
              <div className="stack">
                {erro && <div className="notice c-crit" role="alert">{erro}</div>}
                <label className="f" htmlFor={`volta-${x.item}`}>Por que volta a se aplicar?</label>
                <textarea id={`volta-${x.item}`} value={porque} onChange={(e) => setPorque(e.target.value)}
                          placeholder="Ex.: a família apareceu e vai ser cadastrada." />
                <OQueFalta itens={[porque.trim().length < 10 && 'escrever o porquê, com pelo menos 10 letras']} />
                <div className="row rodape">
                  <button className="btn sec grow" onClick={() => setVoltando(null)}>Cancelar</button>
                  <button className="btn grow" disabled={porque.trim().length < 10} onClick={async () => {
                    setErro('');
                    try {
                      await api(`/people/${p.id}/cadastro/nao-se-aplica`, {
                        method: 'POST', body: JSON.stringify({ item: x.item, motivo: porque.trim(), volta: true }) });
                      setVoltando(null); await onMudou();
                    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível registrar.'); }
                  }}>Registrar</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Secao>
  );
}

/* A família em números (fase 221): as visitas têm os seus logo abaixo, com a rota delas. */
export function NumerosDaFamilia({ numeros, nome }: { numeros: NumerosDaCrianca; nome: string }) {
  const f = numeros.familia;
  return (
    <Contas titulo={`A convivência de ${nome} em números`} itens={[
      { n: f.convivencias90, rotulo: 'convivências com a família nos últimos 90 dias' },
      { n: f.comAFamiliaAgora ? 'Sim' : 'Não', rotulo: 'com a família agora' },
      { n: f.saidas30, rotulo: 'saídas pelo portão nos últimos 30 dias' },
    ]} />
  );
}

/* A saúde em números (fase 221): as doses dos últimos trinta dias, os atendimentos e a internação. */
export function NumerosDaSaude({ numeros, nome }: { numeros: NumerosDaCrianca; nome: string }) {
  const s = numeros.saude;
  const d = s.doses30;
  return (
    <>
      <Contas titulo={`A saúde de ${nome} em números`} itens={[
        { n: s.remediosEmUso, rotulo: 'remédios em uso' },
        { n: d.previstas, rotulo: 'doses previstas nos últimos 30 dias' },
        { n: d.noHorario, rotulo: 'dadas no horário' },
        { n: d.foraDoHorario, rotulo: 'dadas fora do horário' },
        { n: d.naoDadas, rotulo: 'não dadas (recusa ou falta)' },
        { n: d.semConfirmacao, rotulo: 'sem confirmação' },
        { n: s.atendimentos90, rotulo: 'atendimentos de saúde nos últimos 90 dias' },
        ...(s.internacoes ? [{ n: s.internacoes.total, rotulo: 'internações registradas' }] : []),
      ]} />
      {(s.ultimoAtendimento || s.proximoRetorno || s.internacoes?.agora) && (
        <p className="mutetxt" style={{ marginTop: -6 }}>
          {s.internacoes?.agora ? `${nome} está internada agora. ` : ''}
          {s.ultimoAtendimento
            ? `Último atendimento: ${TIPO_DE_ATENDIMENTO_DE_SAUDE[s.ultimoAtendimento.tipo] ?? s.ultimoAtendimento.tipo} em ${dia(s.ultimoAtendimento.dia)}. ` : ''}
          {s.proximoRetorno ? `Retorno marcado até ${dia(s.proximoRetorno)}.` : ''}
        </p>
      )}
    </>
  );
}
