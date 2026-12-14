/** A aba Educação do perfil: os vínculos educacionais, a frequência, o apoio, a evolução e os conceitos. */
import { useCallback, useEffect, useState } from 'react';
import { OQueFalta } from '../../o-que-falta';
import { api } from '../../api';
import { FolhaArquivo } from '../../anexos';
import { dia, diaEHora, maisNovoEmCima } from '../../rotulos';
import { FolhaFrequencia, COR_DA_FREQUENCIA } from '../Dia';
import { useAosPoucos } from '../../aos-poucos';

/**
 * O PRONTUÁRIO DE EDUCAÇÃO.
 *
 * Veio do "Prontuário Individual de Evolução — Educação" que a Fundação
 * entregou em 28/08 (§8.12): sala de recursos, equipe multiprofissional,
 * aprendizagem profissional, e a evolução datada. As tabelas existiam desde a
 * migração 0530 e o RELATÓRIO já as lia — só não havia por onde escrever
 * (§9, item 3). No piloto, a audiência concentrada diria "não há" sobre escola
 * e profissionalização para sempre, e num documento judicial seção vazia se lê
 * como ausência de trabalho.
 *
 * A EVOLUÇÃO NÃO SE EDITA: correção é registro novo, como no caderno. E quem
 * escreve inclui o EDUCADOR — quem acompanha a tarefa de casa é ele.
 */
interface ApoioEducacional {
  salaDeRecursos: boolean; motivoDaSala: string | null; professorDaSala: string | null;
  servico: string | null; servicoOutro: string | null; servicoLocal: string | null;
  servicoProfissional: string | null;
  aprendiz: boolean; modo: string | null; curso: string | null;
  cursoInicio: string | null; cursoFim: string | null; turno: string | null;
  unidade: string | null; empresa: string | null; enderecoDaEmpresa: string | null;
  atualizadoEm: string; atualizadoPor: string | null;
}
interface EvolucaoEducacional {
  id: string; em: string; texto: string; por: string | null; escritoEm: string;
}
/** O conceito do bimestre (fase 137). Substituído NÃO é apagado: fica em cinza. */
interface ConceitoEducacional {
  id: string; ano: number; bimestre: number;
  conceito: string; rotulo: string; motivo: string;
  por: string | null; escritoEm: string;
  substituido: boolean; corrigeUmAnterior: boolean;
}

/* ======================================================================
 * OS VÍNCULOS EDUCACIONAIS (fase 282, decidido em 06/11).
 *
 * "Em ordem linear, parecido com um contrato: educação infantil de tal época a tal
 * época." Vários ao mesmo tempo (de manhã a escola, à tarde a aprendizagem). Cada
 * vínculo fecha numa linha com o tipo, a instituição e o período, e o triângulo
 * abre o resto: turma, turno, dias, endereço, as notas e o histórico de correções.
 * Nada se apaga: corrigir guarda o que constava antes, encerrar guarda o dia e o
 * motivo, e a nota corrigida continua legível.
 * ====================================================================== */
interface MudancaDoVinculo {
  id: string; tipo: 'correcao' | 'encerramento'; antes: Record<string, unknown>;
  motivo: string; em: string; por: string | null;
}
interface NotaDoVinculo {
  id: string; periodo: string; disciplina: string; nota: string; observacao: string | null;
  corrigeUmaAnterior: boolean; substituida: boolean; em: string; por: string | null;
}
export interface VinculoEducacional {
  id: string; tipo: string; tipoRotulo: string; tipoOutro: string | null;
  instituicao: string; curso: string | null; serie: string | null; turma: string | null;
  turno: string | null; turnoRotulo: string | null; dias: number[];
  unidade: string | null; empresa: string | null; endereco: string | null;
  inicio: string; fimPrevisto: string | null; encerradoEm: string | null;
  motivoDoEncerramento: string | null; vigente: boolean;
  criadoPor: string | null; criadoEm: string; mudadoPor: string | null; mudadoEm: string;
  historico: MudancaDoVinculo[]; notas: NotaDoVinculo[];
  frequencia?: FrequenciaDoVinculo;
}
/** A frequência (fase 283): os dias de aula dos últimos 30 dias e as marcas, as corrigidas inclusive. */
interface MarcaDeFrequencia {
  id: string; dia: string; situacao: string; rotulo: string; motivo: string | null;
  comprovante: { nome: string; tipo: string } | null; corrigida: boolean; corrigeUmaAnterior: boolean;
  motivoDaCorrecao: string | null; em: string; por: string | null;
}
interface FrequenciaDoVinculo {
  de: string; ate: string; dias: { dia: string; situacao: string }[];
  contagem: Record<string, number>; marcas: MarcaDeFrequencia[];
}
const ROTULO_DA_FREQUENCIA: Record<string, string> = {
  presente: 'Foi', ausente: 'Não foi', sem_aula: 'Não teve aula', nao_verificado: 'Ainda não verificado',
};
type Opcao = { cod: string; label: string };

const DIAS_DA_SEMANA = [
  { cod: 1, label: 'Seg' }, { cod: 2, label: 'Ter' }, { cod: 3, label: 'Qua' },
  { cod: 4, label: 'Qui' }, { cod: 5, label: 'Sex' }, { cod: 6, label: 'Sáb' }, { cod: 7, label: 'Dom' },
];
const ORDEM_DO_TURNO: Record<string, number> = { manha: 1, tarde: 2, noite: 3, integral: 4, variavel: 5 };
/* O que cada campo do banco se chama na tela, para o histórico dizer o que mudou. */
const NOME_DO_CAMPO: Record<string, string> = {
  kind: 'Tipo', kind_other: 'Tipo', institution: 'Instituição', course: 'Curso',
  grade: 'Série ou ano', class_group: 'Turma', shift: 'Turno', weekdays: 'Dias',
  training_unit: 'Unidade de formação', company: 'Empresa', address: 'Endereço',
  starts_on: 'Começo', expected_end: 'Previsão de término',
};
const CAMPO_NA_TELA: Record<string, keyof VinculoEducacional> = {
  kind: 'tipo', kind_other: 'tipoOutro', institution: 'instituicao', course: 'curso',
  grade: 'serie', class_group: 'turma', shift: 'turno', weekdays: 'dias',
  training_unit: 'unidade', company: 'empresa', address: 'endereco',
  starts_on: 'inicio', expected_end: 'fimPrevisto',
};

function periodoDoVinculo(v: VinculoEducacional): string {
  const fim = v.encerradoEm ? `até ${dia(v.encerradoEm)}`
    : v.fimPrevisto ? `até ${dia(v.fimPrevisto)}, previsto` : 'sem data de término';
  return `De ${dia(v.inicio)} ${fim}`;
}
export function diasEscritos(dias: number[]): string {
  if (!dias.length) return '—';
  return DIAS_DA_SEMANA.filter((d) => dias.includes(d.cod)).map((d) => d.label).join(', ');
}
function valorEscrito(campo: string, valor: unknown, rotulos: { tipos: Opcao[]; turnos: Opcao[] }): string {
  if (valor == null || valor === '') return 'em branco';
  if (campo === 'kind') return rotulos.tipos.find((t) => t.cod === valor)?.label ?? String(valor);
  if (campo === 'shift') return rotulos.turnos.find((t) => t.cod === valor)?.label ?? String(valor);
  if (campo === 'weekdays') return diasEscritos((valor as unknown[]).map(Number));
  if (campo === 'starts_on' || campo === 'expected_end') return dia(String(valor));
  return String(valor);
}

function VinculosEducacionais({ personId, vinculos, pode, corrige, tipos, turnos, recarregar }: {
  personId: string; vinculos: VinculoEducacional[]; pode: boolean; corrige: boolean;
  tipos: Opcao[]; turnos: Opcao[]; recarregar: () => Promise<void>;
}) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [folha, setFolha] = useState<null | { qual: 'corrigir' | 'encerrar' | 'nota'; v: VinculoEducacional; nota?: NotaDoVinculo }>(null);
  /* Cadastrar fica num estado à parte: o botão que a Acolhe+AI pode apertar só abre a folha. */
  const [novo, setNovo] = useState(false);
  /* A frequência (fase 283): o dia a marcar ou corrigir, e o comprovante aberto. */
  const [marcando, setMarcando] = useState<{ v: VinculoEducacional; dia: string; corrige: boolean } | null>(null);
  const [comprovante, setComprovante] = useState<MarcaDeFrequencia | null>(null);
  const [todosOsDias, setTodosOsDias] = useState<string | null>(null);
  const [recado, setRecado] = useState('');
  const agora = vinculos.filter((v) => v.vigente)
    .sort((a, b) => (ORDEM_DO_TURNO[a.turno ?? ''] ?? 9) - (ORDEM_DO_TURNO[b.turno ?? ''] ?? 9));
  const linha = maisNovoEmCima(vinculos, (v) => v.inicio);

  return (
    <>
      <div className="eyebrow">Vínculos educacionais</div>
      {recado && <div className="notice c-ok" role="status">{recado}</div>}
      {agora.length > 0 && (
        <div className="card vinculos-agora">
          <b>Agora</b>
          <ul>
            {agora.map((v) => (
              <li key={v.id}>
                <span className="vinculo-turno">{v.turnoRotulo ?? 'Turno não informado'}</span>
                {' '}{v.tipoRotulo} · {v.instituicao}
              </li>
            ))}
          </ul>
        </div>
      )}
      {vinculos.length === 0 && (
        <p className="mutetxt">
          Nenhum vínculo cadastrado. Escola, SCFV, aprendizagem, estágio e curso entram aqui, com o
          começo e a previsão de término.
        </p>
      )}
      <ol className="vinculos">
        {linha.map((v) => {
          const abre = aberto === v.id;
          return (
            <li key={v.id} className={`vinculo${v.vigente ? '' : ' encerrado'}`}>
              <button type="button" className="vinculo-cabeca" aria-expanded={abre}
                      aria-controls={`vinculo-${v.id}`} onClick={() => setAberto(abre ? null : v.id)}>
                <span className="vinculo-triangulo" aria-hidden="true">▸</span>
                <span className="vinculo-resumo">
                  <span className="vinculo-tipo">{v.tipoRotulo}{v.turnoRotulo ? ` · ${v.turnoRotulo}` : ''}</span>
                  <b>{v.instituicao}</b>
                  <span className="mutetxt">{periodoDoVinculo(v)}</span>
                </span>
                <span className={`pill ${v.vigente ? 'c-info' : 'c-mute'}`}>{v.vigente ? 'Vigente' : 'Encerrado'}</span>
              </button>
              {abre && (
                <div className="vinculo-corpo" id={`vinculo-${v.id}`}>
                  <dl className="compromisso-dados">
                    {v.curso && <><dt>Curso</dt><dd>{v.curso}</dd></>}
                    {v.serie && <><dt>Série ou ano</dt><dd>{v.serie}</dd></>}
                    {v.turma && <><dt>Turma</dt><dd>{v.turma}</dd></>}
                    <dt>Turno</dt><dd>{v.turnoRotulo ?? '—'}</dd>
                    <dt>Dias</dt><dd>{diasEscritos(v.dias)}</dd>
                    {v.unidade && <><dt>Unidade</dt><dd>{v.unidade}</dd></>}
                    {v.empresa && <><dt>Empresa</dt><dd>{v.empresa}</dd></>}
                    {v.endereco && <><dt>Endereço</dt><dd>{v.endereco}</dd></>}
                    <dt>Começo</dt><dd>{dia(v.inicio)}</dd>
                    <dt>Previsão de término</dt><dd>{v.fimPrevisto ? dia(v.fimPrevisto) : '—'}</dd>
                    {v.encerradoEm && <><dt>Encerrado em</dt><dd>{dia(v.encerradoEm)}. {v.motivoDoEncerramento}</dd></>}
                    <dt>Cadastrado por</dt><dd>{v.criadoPor ?? '—'}, {diaEHora(v.criadoEm)}</dd>
                  </dl>

                  {v.frequencia && (
                    <>
                      <div className="vinculo-parte">Frequência dos últimos 30 dias</div>
                      {v.frequencia.dias.length === 0 && <p className="mutetxt">Nenhum dia de aula nesse período.</p>}
                      {v.frequencia.dias.length > 0 && (
                        <p className="mutetxt" style={{ margin: '0 0 6px' }}>
                          {(['presente', 'ausente', 'sem_aula', 'nao_verificado'] as const)
                            .map((k) => `${ROTULO_DA_FREQUENCIA[k]}: ${v.frequencia!.contagem[k] ?? 0}`).join(' · ')}
                        </p>
                      )}
                      <ul className="vinculo-dias">
                        {(todosOsDias === v.id ? v.frequencia.dias : v.frequencia.dias.slice(0, 7)).map((d) => {
                          const marcas = v.frequencia!.marcas.filter((m) => m.dia === d.dia);
                          const viva = marcas.find((m) => !m.corrigida);
                          return (
                            <li key={d.dia}>
                              <div className="row">
                                <span className="grow">{dia(d.dia)}</span>
                                <span className={`pill ${COR_DA_FREQUENCIA[d.situacao] ?? 'c-mute'}`}>{ROTULO_DA_FREQUENCIA[d.situacao]}</span>
                              </div>
                              {viva && (
                                <div className="mutetxt">
                                  {viva.motivo ? `${viva.motivo}. ` : ''}{viva.por ?? '—'}, {diaEHora(viva.em)}
                                  {viva.motivoDaCorrecao ? `. Corrigido: ${viva.motivoDaCorrecao}` : ''}
                                </div>
                              )}
                              {marcas.filter((m) => m.corrigida).map((m) => (
                                <div className="mutetxt" key={m.id}>Antes: {m.rotulo}, por {m.por ?? '—'}, {diaEHora(m.em)}.</div>
                              ))}
                              <div className="row vinculo-acoes">
                                {viva?.comprovante && (
                                  <button type="button" className="btn sm ghost" onClick={() => setComprovante(viva)}>Ver o comprovante</button>
                                )}
                                {corrige && (
                                  <button type="button" className="btn sm ghost"
                                          onClick={() => setMarcando({ v, dia: d.dia, corrige: d.situacao !== 'nao_verificado' })}>
                                    {d.situacao === 'nao_verificado' ? 'Marcar' : 'Corrigir'}
                                  </button>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                      {v.frequencia.dias.length > 7 && (
                        <button type="button" className="btn sm ghost"
                                onClick={() => setTodosOsDias(todosOsDias === v.id ? null : v.id)}>
                          {todosOsDias === v.id ? 'Mostrar só a última semana' : `Ver os ${v.frequencia.dias.length} dias`}
                        </button>
                      )}
                    </>
                  )}

                  <div className="vinculo-parte">Notas</div>
                  {v.notas.length === 0 && <p className="mutetxt">Nenhuma nota lançada.</p>}
                  {v.notas.length > 0 && (
                    <ul className="vinculo-notas">
                      {maisNovoEmCima(v.notas, (n) => n.em).map((n) => (
                        <li key={n.id} className={n.substituida ? 'substituida' : undefined}>
                          <div className="vinculo-nota-linha">
                            <span className="grow"><b>{n.disciplina}</b> · {n.periodo}</span>
                            <b className="vinculo-nota">{n.nota}</b>
                          </div>
                          {n.observacao && <div>{n.observacao}</div>}
                          <div className="mutetxt">
                            {n.por ?? '—'}, {diaEHora(n.em)}
                            {n.corrigeUmaAnterior ? ' · corrige uma anterior' : ''}
                            {n.substituida ? ' · corrigida depois' : ''}
                          </div>
                          {pode && !n.substituida && (
                            <button type="button" className="btn sm ghost"
                                    onClick={() => setFolha({ qual: 'nota', v, nota: n })}>Corrigir esta nota</button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {v.historico.length > 0 && (
                    <>
                      <div className="vinculo-parte">Histórico</div>
                      <ul className="vinculo-historico">
                        {v.historico.map((m, i) => {
                          const depois: Record<string, unknown> = i === 0
                            ? Object.fromEntries(Object.entries(CAMPO_NA_TELA).map(([k, c]) => [k, v[c]]))
                            : v.historico[i - 1].antes;
                          const mudou = m.tipo === 'correcao'
                            ? Object.keys(NOME_DO_CAMPO).filter((k) => k in m.antes
                                && JSON.stringify(m.antes[k] ?? null) !== JSON.stringify(depois[k] ?? null))
                            : [];
                          return (
                            <li key={m.id}>
                              <b>{m.tipo === 'encerramento' ? 'Encerrado' : 'Corrigido'}</b> por {m.por ?? '—'},
                              {' '}{diaEHora(m.em)}. {m.motivo}
                              {mudou.length > 0 && (
                                <div className="mutetxt">
                                  Antes: {mudou.map((k) => `${NOME_DO_CAMPO[k]} ${valorEscrito(k, m.antes[k], { tipos, turnos })}`).join('; ')}.
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}

                  {pode && (
                    <div className="row vinculo-acoes">
                      <button type="button" className="btn sm sec" onClick={() => setFolha({ qual: 'nota', v })}>Lançar nota</button>
                      <button type="button" className="btn sm ghost" onClick={() => setFolha({ qual: 'corrigir', v })}>Corrigir</button>
                      {v.vigente && (
                        <button type="button" className="btn sm ghost" onClick={() => setFolha({ qual: 'encerrar', v })}>Encerrar</button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {pode && (
        <button data-acolhe-abre="" type="button" className="btn sec block" style={{ marginBottom: 12 }}
                onClick={() => setNovo(true)}>
          Cadastrar um vínculo
        </button>
      )}

      {novo && (
        <FolhaVinculo tipos={tipos} turnos={turnos} atual={null}
          onFechar={() => setNovo(false)}
          onSalvar={async (corpo) => {
            const r = await api<{ aviso: string }>(`/nursing/education/${personId}/links`,
              { method: 'POST', body: JSON.stringify(corpo) });
            setNovo(false); setRecado(r?.aviso ?? ''); await recarregar();
          }} />
      )}
      {folha && folha.qual === 'corrigir' && (
        <FolhaVinculo tipos={tipos} turnos={turnos} atual={folha.v}
          onFechar={() => setFolha(null)}
          onSalvar={async (corpo) => {
            const r = await api<{ aviso: string }>(`/nursing/education-links/${folha.v.id}/correct`,
              { method: 'POST', body: JSON.stringify(corpo) });
            setFolha(null); setRecado(r?.aviso ?? ''); await recarregar();
          }} />
      )}
      {marcando && (
        <FolhaFrequencia titulo={`${marcando.v.instituicao}, ${dia(marcando.dia)}`} corrige={marcando.corrige}
          onFechar={() => setMarcando(null)}
          onSalvar={async (corpo) => {
            const r = await api<{ aviso: string }>(`/nursing/education-links/${marcando.v.id}/attendance`,
              { method: 'POST', body: JSON.stringify({ dia: marcando.dia, ...corpo }) });
            setMarcando(null); setRecado(r?.aviso ?? ''); await recarregar();
          }} />
      )}
      {comprovante && (
        <FolhaArquivo titulo="Comprovante da frequência" legenda={`${dia(comprovante.dia)}: ${comprovante.rotulo}`}
          carregar={() => api(`/nursing/education-attendance/${comprovante.id}/proof`, { method: 'POST' })}
          onFechar={() => setComprovante(null)} />
      )}
      {folha && folha.qual === 'encerrar' && (
        <FolhaEncerrarVinculo v={folha.v} onFechar={() => setFolha(null)}
          onSalvar={async (corpo) => {
            const r = await api<{ aviso: string }>(`/nursing/education-links/${folha.v.id}/end`,
              { method: 'POST', body: JSON.stringify(corpo) });
            setFolha(null); setRecado(r?.aviso ?? ''); await recarregar();
          }} />
      )}
      {folha && folha.qual === 'nota' && (
        <FolhaNotaDoVinculo v={folha.v} corrige={folha.nota ?? null} onFechar={() => setFolha(null)}
          onSalvar={async (corpo) => {
            const r = await api<{ aviso: string }>(`/nursing/education-links/${folha.v.id}/grades`,
              { method: 'POST', body: JSON.stringify(corpo) });
            setFolha(null); setRecado(r?.aviso ?? ''); await recarregar();
          }} />
      )}
    </>
  );
}

function hojeNoAparelho(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Cadastrar ou corrigir. Corrigir pede o motivo e manda só o que mudou. */
export function FolhaVinculo({ atual, tipos, turnos, onFechar, onSalvar }: {
  atual: VinculoEducacional | null; tipos: Opcao[]; turnos: Opcao[];
  onFechar: () => void; onSalvar: (c: Record<string, unknown>) => Promise<void>;
}) {
  const [f, setF] = useState({
    tipo: atual?.tipo ?? '', tipoOutro: atual?.tipoOutro ?? '', instituicao: atual?.instituicao ?? '',
    curso: atual?.curso ?? '', serie: atual?.serie ?? '', turma: atual?.turma ?? '',
    turno: atual?.turno ?? '', dias: atual?.dias ?? [1, 2, 3, 4, 5],
    unidade: atual?.unidade ?? '', empresa: atual?.empresa ?? '', endereco: atual?.endereco ?? '',
    inicio: atual?.inicio ?? '', fimPrevisto: atual?.fimPrevisto ?? '',
  });
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const muda = (k: keyof typeof f, v: unknown) => setF((x) => ({ ...x, [k]: v }));
  const mudou = atual ? Object.fromEntries(Object.entries(f).filter(([k, v]) =>
    JSON.stringify(v ?? '') !== JSON.stringify((atual as any)[k] ?? (k === 'dias' ? [] : '')))) : f;
  const pode = !salvando && f.tipo !== '' && f.instituicao.trim().length >= 2 && f.inicio !== ''
    && (f.tipo !== 'outro' || f.tipoOutro.trim().length >= 2)
    && (!atual || (motivo.trim().length >= 5 && Object.keys(mudou).length > 0));
  const ehTrabalho = ['aprendizagem', 'estagio'].includes(f.tipo);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-vinc"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-vinc">{atual ? 'Corrigir o vínculo' : 'Cadastrar um vínculo'}</h3>
        {atual && (
          <div className="notice c-info">O que consta hoje fica no histórico do vínculo, com o motivo e o seu nome.</div>
        )}
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}

        <label className="f">Tipo</label>
        <div className="opts">
          {tipos.map((t) => (
            <button type="button" key={t.cod} className="opt c-med" aria-pressed={f.tipo === t.cod}
                    onClick={() => muda('tipo', t.cod)}>{t.label}</button>
          ))}
        </div>
        {f.tipo === 'outro' && (
          <>
            <label className="f" htmlFor="vinc-outro">Qual</label>
            <input id="vinc-outro" value={f.tipoOutro} onChange={(e) => muda('tipoOutro', e.target.value)} />
          </>
        )}
        <label className="f" htmlFor="vinc-inst">{ehTrabalho ? 'Programa ou instituição' : 'Escola, serviço ou instituição'}</label>
        <input id="vinc-inst" value={f.instituicao} onChange={(e) => muda('instituicao', e.target.value)} />
        <label className="f" htmlFor="vinc-curso">Curso <small>quando houver</small></label>
        <input id="vinc-curso" value={f.curso} onChange={(e) => muda('curso', e.target.value)} />
        <div className="grade-2">
          <div>
            <label className="f" htmlFor="vinc-serie">Série ou ano</label>
            <input id="vinc-serie" value={f.serie} onChange={(e) => muda('serie', e.target.value)} />
          </div>
          <div>
            <label className="f" htmlFor="vinc-turma">Turma</label>
            <input id="vinc-turma" value={f.turma} onChange={(e) => muda('turma', e.target.value)} />
          </div>
        </div>
        <label className="f">Turno</label>
        <div className="opts">
          {turnos.map((t) => (
            <button type="button" key={t.cod} className="opt c-med" aria-pressed={f.turno === t.cod}
                    onClick={() => muda('turno', f.turno === t.cod ? '' : t.cod)}>{t.label}</button>
          ))}
        </div>
        <label className="f">Dias</label>
        <div className="opts">
          {DIAS_DA_SEMANA.map((d) => (
            <button type="button" key={d.cod} className="opt c-med" aria-pressed={f.dias.includes(d.cod)}
                    onClick={() => muda('dias', f.dias.includes(d.cod)
                      ? f.dias.filter((x) => x !== d.cod) : [...f.dias, d.cod].sort())}>{d.label}</button>
          ))}
        </div>
        {ehTrabalho && (
          <>
            <label className="f" htmlFor="vinc-unid">Unidade de formação</label>
            <input id="vinc-unid" value={f.unidade} onChange={(e) => muda('unidade', e.target.value)} />
            <label className="f" htmlFor="vinc-emp">Empresa</label>
            <input id="vinc-emp" value={f.empresa} onChange={(e) => muda('empresa', e.target.value)} />
          </>
        )}
        <label className="f" htmlFor="vinc-end">Endereço <small>para quem leva e busca</small></label>
        <input id="vinc-end" value={f.endereco} onChange={(e) => muda('endereco', e.target.value)} />
        <div className="grade-2">
          <div>
            <label className="f" htmlFor="vinc-ini">Começo</label>
            <input id="vinc-ini" type="date" value={f.inicio} onChange={(e) => muda('inicio', e.target.value)} />
          </div>
          <div>
            <label className="f" htmlFor="vinc-fim">Previsão de término</label>
            <input id="vinc-fim" type="date" value={f.fimPrevisto} onChange={(e) => muda('fimPrevisto', e.target.value)} />
          </div>
        </div>
        {atual && (
          <>
            <label className="f" htmlFor="vinc-mot">Motivo da correção</label>
            <textarea id="vinc-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                      placeholder="Ex.: a escola mudou a turma; a data de início estava errada." />
          </>
        )}
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={async () => {
                    setSalvando(true); setErro('');
                    try {
                      await onSalvar(atual ? { ...mudou, motivo: motivo.trim() } : f);
                    } catch (e) {
                      setErro(e instanceof Error ? e.message : 'Não foi possível registrar.');
                    } finally { setSalvando(false); }
                  }}>
            {salvando ? 'Registrando…' : atual ? 'Corrigir com o meu nome' : 'Cadastrar com o meu nome'}
          </button>
        </div>
        {!pode && !salvando && (
          <p className="mutetxt" style={{ marginBottom: 0 }}>
            {atual ? 'Mude o que estava errado e escreva o motivo.' : 'Escolha o tipo, escreva a instituição e o dia do começo.'}
          </p>
        )}
      </div>
    </div>
  );
}

function FolhaEncerrarVinculo({ v, onFechar, onSalvar }: {
  v: VinculoEducacional; onFechar: () => void; onSalvar: (c: Record<string, unknown>) => Promise<void>;
}) {
  const [em, setEm] = useState(hojeNoAparelho());
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const pode = !salvando && em !== '' && motivo.trim().length >= 5;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-encv"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-encv">Encerrar o vínculo</h3>
        <p className="mutetxt">{v.tipoRotulo} · {v.instituicao}. Ele continua na linha da criança.</p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <label className="f" htmlFor="encv-em">Terminou em</label>
        <input id="encv-em" type="date" value={em} onChange={(e) => setEm(e.target.value)} />
        <label className="f" htmlFor="encv-mot">Por que terminou</label>
        <textarea id="encv-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: concluiu o ano; mudou de escola; o contrato de aprendizagem acabou." />
        <OQueFalta itens={[
          em === '' && 'pôr o dia do fim',
          motivo.trim().length < 5 && 'escrever o motivo',
        ]} />
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={async () => {
                    setSalvando(true); setErro('');
                    try { await onSalvar({ em, motivo: motivo.trim() }); }
                    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível registrar.'); }
                    finally { setSalvando(false); }
                  }}>
            {salvando ? 'Registrando…' : 'Encerrar com o meu nome'}
          </button>
        </div>
      </div>
    </div>
  );
}

function FolhaNotaDoVinculo({ v, corrige, onFechar, onSalvar }: {
  v: VinculoEducacional; corrige: NotaDoVinculo | null;
  onFechar: () => void; onSalvar: (c: Record<string, unknown>) => Promise<void>;
}) {
  const [periodo, setPeriodo] = useState(corrige?.periodo ?? '');
  const [disciplina, setDisciplina] = useState(corrige?.disciplina ?? '');
  const [nota, setNota] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const pode = !salvando && periodo.trim().length >= 2 && disciplina.trim().length >= 2 && nota.trim() !== '';
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-notav"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-notav">{corrige ? 'Corrigir a nota' : 'Lançar nota'}</h3>
        <p className="mutetxt">
          {v.instituicao}. {corrige
            ? `A nota ${corrige.nota} continua legível, marcada como corrigida.`
            : 'Escreva a nota como a escola deu: número, letra ou conceito.'}
        </p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <label className="f" htmlFor="notav-per">Período</label>
        <input id="notav-per" value={periodo} onChange={(e) => setPeriodo(e.target.value)}
               placeholder="Ex.: 1º trimestre de 2026" />
        <label className="f" htmlFor="notav-dis">Disciplina ou área</label>
        <input id="notav-dis" value={disciplina} onChange={(e) => setDisciplina(e.target.value)} />
        <label className="f" htmlFor="notav-nota">Nota</label>
        <input id="notav-nota" value={nota} onChange={(e) => setNota(e.target.value)} />
        <label className="f" htmlFor="notav-obs">Observação <small>se houver</small></label>
        <textarea id="notav-obs" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={async () => {
                    setSalvando(true); setErro('');
                    try {
                      await onSalvar({ periodo: periodo.trim(), disciplina: disciplina.trim(), nota: nota.trim(),
                                       observacao: observacao.trim() || null, substitui: corrige?.id ?? null });
                    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível registrar.'); }
                    finally { setSalvando(false); }
                  }}>
            {salvando ? 'Registrando…' : 'Lançar com o meu nome'}
          </button>
        </div>
      </div>
    </div>
  );
}

export const ESCREVEM_EDUCACAO = ['educador', 'lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'];

export function Educacao({ personId, houseId, papel }: {
  personId: string; houseId: string; papel: string;
}) {
  const [dados, setDados] = useState<{ apoio: ApoioEducacional | null;
                                       vinculos?: VinculoEducacional[];
                                       evolucoes: EvolucaoEducacional[];
                                       conceitos: ConceitoEducacional[] } | null>(null);
  const [erro, setErro] = useState('');
  const [editando, setEditando] = useState(false);
  const [escrevendo, setEscrevendo] = useState(false);
  /* As seis últimas evoluções à vista, e as outras de vinte em vinte (fase 368). */
  const evolucoes = useAosPoucos(maisNovoEmCima(dados?.evolucoes ?? [], (e) => e.em), 6, 20);
  /* O conceito do bimestre (fase 137). */
  const [conceituando, setConceituando] = useState(false);
  const [avisoConceito, setAvisoConceito] = useState('');
  const pode = ESCREVEM_EDUCACAO.includes(papel);
  /*
   * QUEM DIGITA O CONCEITO é a equipe técnica, a coordenação e o Líder Diurno —
   * decisão da Fundação em 21/09/2026, e NÃO é o mesmo conjunto de quem escreve
   * a evolução: o educador de plantão escreve a evolução, porque é ele quem
   * senta ao lado na lição de casa; o conceito do bimestre é leitura do
   * acompanhamento, e é dos três. O servidor recusa igual — isto aqui só evita
   * oferecer um botão que ele vai recusar (fase 112).
   */
  const podeConceito = ['equipe_tecnica', 'coordenador', 'lider_diurno'].includes(papel);

  /*
   * A LISTA VEM DO SERVIDOR (fase 130) — a tela não inventa a sua lista (§12.2).
   *
   * Até aqui os serviços estavam escritos no HTML, em `<option value="fono">`,
   * enquanto `GET /nursing/education/kinds` existia e ninguém a chamava. O dia
   * em que a Fundação acrescentar um serviço, o servidor saberia e a tela não —
   * e é a mesma classe de defeito que fez as opções de testemunho virarem rota
   * em vez de constante.
   *
   * *Achado ao apertar o `rotas-sem-porta`, que até 20/09 dava porta a esta
   * rota por engano: o casamento aceitava que o `:x` de uma chamada casasse com
   * uma PALAVRA da rota.*
   */
  const [vocabulario, setVocabulario] = useState<{
    servicos: { cod: string; label: string }[];
    modos: { cod: string; label: string }[];
    conceitos: { cod: string; label: string }[];
    bimestres: { cod: number; label: string }[];
    tiposDeVinculo?: { cod: string; label: string }[];
    turnos?: { cod: string; label: string }[];
    aviso?: string;
  } | null>(null);

  const carregar = useCallback(async () => {
    try {
      setDados(await api(`/nursing/education/${personId}`));
    } catch (e) { setErro(e instanceof Error ? e.message : ''); }
  }, [personId]);
  useEffect(() => { void carregar(); }, [carregar]);
  useEffect(() => {
    let vivo = true;
    api<typeof vocabulario>('/nursing/education/kinds')
      .then((v) => { if (vivo) setVocabulario(v); })
      /* Sem a lista, o formulário não abre — e é melhor assim do que abrir com
         uma lista inventada que divergiu da do servidor. */
      .catch(() => { if (vivo) setVocabulario(null); });
    return () => { vivo = false; };
  }, []);

  if (erro) return null;
  const a = dados?.apoio ?? null;

  return (
    <>
      {/* REGISTRO EDUCACIONAL (fase 277, decisão de 05/11): o nome que a equipe usa,
          no lugar de *Registrar apoio educacional*. O que se registra é o mesmo. */}
      {!dados && <p className="mutetxt">Abrindo…</p>}

      {dados && (
        <VinculosEducacionais personId={personId} vinculos={dados.vinculos ?? []} pode={pode}
          corrige={['equipe_tecnica', 'coordenador'].includes(papel)}
          tipos={vocabulario?.tiposDeVinculo ?? []} turnos={vocabulario?.turnos ?? []}
          recarregar={carregar} />
      )}

      <div className="eyebrow">Registro Educacional</div>

      {dados && (
        <div className="card stack">
          {!a && (
            <p className="mutetxt" style={{ margin: 0 }}>
              Nada no Registro Educacional ainda. <b>O que fica em branco aqui sai como
              "não há"</b> no relatório de desenvolvimento e na audiência concentrada.
            </p>
          )}
          {a && (
            <>
              <div className="row">
                <span className={`pill ${a.salaDeRecursos ? 'c-info' : 'c-mute'}`}>
                  {a.salaDeRecursos ? 'Sala de recursos' : 'Sem sala de recursos'}
                </span>
                {a.servico && <span className="pill c-info">
                  {a.servico === 'outro' ? (a.servicoOutro ?? 'Outro serviço') : a.servico}
                </span>}
                {a.aprendiz && <span className="pill c-ok">Aprendizagem profissional</span>}
              </div>
              {a.salaDeRecursos && a.motivoDaSala && (
                <div className="mutetxt">
                  {a.motivoDaSala}{a.professorDaSala ? ` · ${a.professorDaSala}` : ''}
                </div>
              )}
              {a.servico && (
                <div className="mutetxt">
                  {a.servicoProfissional ?? 'Profissional não informado'}
                  {a.servicoLocal ? ` · ${a.servicoLocal}` : ''}
                </div>
              )}
              {a.aprendiz && (
                <div className="mutetxt">
                  {a.curso}{a.turno ? ` · turno da ${a.turno}` : ''}
                  {a.unidade ? ` · ${a.unidade}` : ''}
                  {a.empresa ? ` · trabalha em ${a.empresa}` : ''}
                  {/* O endereço é logística — quem leva a criança precisa dele.
                      Nunca rastreamento: ninguém é seguido por aqui (§7.5). */}
                  {a.enderecoDaEmpresa ? ` (${a.enderecoDaEmpresa})` : ''}
                </div>
              )}
              <div className="mutetxt">
                Atualizado por {a.atualizadoPor ?? '—'} em {dia(a.atualizadoEm)}.
              </div>
            </>
          )}
          {pode && (
            <button data-acolhe-abre="" className="btn sm ghost" onClick={() => setEditando(true)}>
              {a ? 'Atualizar o Registro Educacional' : 'Registro Educacional'}
            </button>
          )}
        </div>
      )}

      {dados && (
        <>
          <div className="eyebrow">Evolução educacional</div>
          {dados.evolucoes.length === 0 && (
            <p className="mutetxt">
              Nenhuma evolução escrita. A lista vazia quer dizer que ninguém escreveu — não que
              não houve nada. <b>Quem acompanha a tarefa de casa é quem tem o que contar aqui.</b>
            </p>
          )}
          <div className="stack">
            {evolucoes.mostrados.map((e) => (
              <div className="card" key={e.id}>
                <div className="row">
                  <span className="pill c-info">{diaEHora(e.em)}</span>
                  <span className="mutetxt grow">{e.por ?? '—'}</span>
                </div>
                <div>{e.texto}</div>
              </div>
            ))}
          </div>
          {evolucoes.botao}
          {pode && (
            <button data-acolhe-abre="" className="btn sec block" style={{ marginBottom: 12 }}
                    onClick={() => setEscrevendo(true)}>
              Escrever uma evolução
            </button>
          )}
        </>
      )}

      {/*
        * O CONCEITO DO BIMESTRE (fase 137).
        *
        * Fica DEPOIS da evolução, e não antes: a evolução é o que se escreve
        * durante o bimestre, e o conceito é a leitura dele — ler antes do que se
        * escreveu inverteria a ordem do trabalho. E cada conceito aparece **com
        * o motivo ao lado**, sempre: um conceito sozinho numa lista é a nota
        * colada no nome da criança que a Fundação recusou.
        */}
      {dados && (
        <>
          <div className="eyebrow">Conceito por bimestre</div>
          {avisoConceito && <div className="notice c-ok" role="status">{avisoConceito}</div>}
          {dados.conceitos.length === 0 && (
            <p className="mutetxt">
              Nenhum conceito registrado. <b>Ele fala do acompanhamento no bimestre</b> — não é
              nota, e o porquê é obrigatório.
            </p>
          )}
          <div className="stack">
            {maisNovoEmCima(dados.conceitos,
              (k) => `${k.ano}-${String(Number(k.bimestre) * 2).padStart(2, '0')}-01`).map((k) => (
              <div className="card" key={k.id} style={k.substituido ? { opacity: 0.65 } : undefined}>
                <div className="row">
                  <span className={`pill ${k.conceito === 'nao_acompanha' ? 'c-warn' : 'c-info'}`}>
                    {k.ano} · {k.bimestre}º bimestre
                  </span>
                  <b className="ff grow">{k.rotulo}</b>
                </div>
                <div>{k.motivo}</div>
                <div className="mutetxt">
                  {k.por ?? '—'}
                  {k.corrigeUmAnterior ? ' · corrige um registro anterior' : ''}
                  {k.substituido ? ' · substituído por um registro posterior' : ''}
                </div>
              </div>
            ))}
          </div>
          {podeConceito && (
            <button data-acolhe-abre="" className="btn sec block" style={{ marginBottom: 12 }}
                    onClick={() => { setAvisoConceito(''); setConceituando(true); }}>
              Registrar o conceito de um bimestre
            </button>
          )}
        </>
      )}

      {conceituando && (
        <FolhaConceito
          conceitos={vocabulario?.conceitos ?? []}
          bimestres={vocabulario?.bimestres ?? []}
          onFechar={() => setConceituando(false)}
          onSalvar={async (corpo) => {
            const r = await api<{ aviso?: string }>(
              `/nursing/education/${personId}/concepts`,
              { method: 'POST', body: JSON.stringify(corpo) });
            setConceituando(false);
            if (r?.aviso) setAvisoConceito(r.aviso);
            await carregar();
          }} />
      )}

      {editando && (
        <FolhaApoioEducacional
          servicos={vocabulario?.servicos ?? []}
          atual={a} onFechar={() => setEditando(false)}
          onSalvar={async (corpo) => {
            await api(`/nursing/education/${personId}/support`, {
              method: 'POST', body: JSON.stringify({ ...corpo, houseId }),
            });
            setEditando(false); await carregar();
          }} />
      )}

      {escrevendo && (
        <FolhaEvolucaoEducacional
          onFechar={() => setEscrevendo(false)}
          onSalvar={async (corpo) => {
            await api(`/nursing/education/${personId}/evolutions`, {
              method: 'POST', body: JSON.stringify({ ...corpo, houseId }),
            });
            setEscrevendo(false); await carregar();
          }} />
      )}
    </>
  );
}

/** O apoio. Substituir NÃO apaga: o anterior fica no histórico, com autor. */
function FolhaApoioEducacional({ atual, servicos, onFechar, onSalvar }: {
  atual: ApoioEducacional | null;
  /** Os serviços que o SERVIDOR oferece, por `GET /nursing/education/kinds`. */
  servicos: { cod: string; label: string }[];
  onFechar: () => void;
  onSalvar: (c: Record<string, unknown>) => Promise<void>;
}) {
  const [sala, setSala] = useState(atual?.salaDeRecursos ?? false);
  const [motivo, setMotivo] = useState(atual?.motivoDaSala ?? '');
  const [professor, setProfessor] = useState(atual?.professorDaSala ?? '');
  const [servico, setServico] = useState(atual?.servico ?? '');
  const [profissional, setProfissional] = useState(atual?.servicoProfissional ?? '');
  const [local, setLocal] = useState(atual?.servicoLocal ?? '');
  const [aprendiz, setAprendiz] = useState(atual?.aprendiz ?? false);
  const [curso, setCurso] = useState(atual?.curso ?? '');
  const [turno, setTurno] = useState(atual?.turno ?? '');
  const [unidade, setUnidade] = useState(atual?.unidade ?? '');
  const [empresa, setEmpresa] = useState(atual?.empresa ?? '');
  const [endereco, setEndereco] = useState(atual?.enderecoDaEmpresa ?? '');
  const [erro, setErro] = useState('');

  /* As mesmas recusas do servidor, para o aviso chegar antes dele. */
  const problema = sala && !motivo.trim()
    ? 'Sala de recursos exige o motivo: é ele que a escola e a audiência perguntam.'
    : aprendiz && !curso.trim()
      ? 'Aprendizagem profissional sem o nome do curso não diz nada a quem ler o relatório.'
      : '';

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-edu"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-edu">Registro Educacional</h3>
        <div className="notice c-info">
          O que ficar em branco aqui sai como <b>"não há"</b> no relatório e na audiência — e num
          documento judicial, seção vazia se lê como ausência de trabalho.
        </div>

        <label className="f">
          <input type="checkbox" checked={sala} onChange={(e) => setSala(e.target.checked)} />
          {' '}Frequenta sala de recursos
        </label>
        {sala && (
          <>
            <label className="f" htmlFor="edu-mot">Por quê</label>
            <textarea id="edu-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                      placeholder="Ex.: apoio em leitura e escrita, duas vezes por semana." />
            <label className="f" htmlFor="edu-prof">Professor ou professora</label>
            <input id="edu-prof" value={professor} onChange={(e) => setProfessor(e.target.value)} />
          </>
        )}

        <label className="f" htmlFor="edu-serv">Equipe multiprofissional</label>
        {/* A lista é a do servidor. Vazia quer dizer que ela não chegou — e aí a
            tela diz isso, em vez de oferecer uma lista escrita à mão que pode
            já estar diferente da do servidor. */}
        {servicos.length === 0 ? (
          <p className="mutetxt" style={{ marginTop: 0 }}>
            A lista de serviços não chegou do servidor. Recarregue a tela para escolher um
            serviço — o resto da folha continua podendo ser salvo.
          </p>
        ) : (
          <select id="edu-serv" value={servico} onChange={(e) => setServico(e.target.value)}>
            <option value="">— nenhum —</option>
            {servicos.map((sv) => (
              <option key={sv.cod} value={sv.cod}>{sv.label}</option>
            ))}
          </select>
        )}
        {servico && (
          <>
            <label className="f" htmlFor="edu-pro2">Quem atende</label>
            <input id="edu-pro2" value={profissional}
                   onChange={(e) => setProfissional(e.target.value)} />
            <label className="f" htmlFor="edu-loc">Onde</label>
            <input id="edu-loc" value={local} onChange={(e) => setLocal(e.target.value)} />
          </>
        )}

        <label className="f">
          <input type="checkbox" checked={aprendiz}
                 onChange={(e) => setAprendiz(e.target.checked)} />
          {' '}Aprendizagem profissional (Jovem Aprendiz)
        </label>
        {aprendiz && (
          <>
            <label className="f" htmlFor="edu-cur">Curso</label>
            <input id="edu-cur" value={curso} onChange={(e) => setCurso(e.target.value)} />
            <label className="f" htmlFor="edu-tur">Turno</label>
            <input id="edu-tur" value={turno} onChange={(e) => setTurno(e.target.value)}
                   placeholder="manhã / tarde / noite" />
            <label className="f" htmlFor="edu-uni">Unidade de formação</label>
            <input id="edu-uni" value={unidade} onChange={(e) => setUnidade(e.target.value)} />
            <label className="f" htmlFor="edu-emp">Onde trabalha</label>
            <input id="edu-emp" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
            <label className="f" htmlFor="edu-end">
              Endereço <small>— para quem leva; o sistema não rastreia ninguém</small>
            </label>
            <input id="edu-end" value={endereco} onChange={(e) => setEndereco(e.target.value)} />
          </>
        )}

        {problema && <div className="notice c-crit" role="alert">{problema}</div>}
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!!problema} onClick={async () => {
            try {
              await onSalvar({
                salaDeRecursos: sala, motivoDaSala: motivo.trim() || null,
                professorDaSala: professor.trim() || null,
                servico: servico || null, servicoProfissional: profissional.trim() || null,
                servicoLocal: local.trim() || null,
                aprendiz, curso: curso.trim() || null, turno: turno.trim() || null,
                unidade: unidade.trim() || null, empresa: empresa.trim() || null,
                enderecoDaEmpresa: endereco.trim() || null,
              });
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
            }
          }}>Salvar</button>
        </div>
      </div>
    </div>
  );
}

/** A evolução do dia. Não se edita — correção é registro novo. */
export function FolhaEvolucaoEducacional({ onFechar, onSalvar }: {
  onFechar: () => void; onSalvar: (c: Record<string, unknown>) => Promise<void>;
}) {
  const [texto, setTexto] = useState('');
  const [em, setEm] = useState('');
  const [erro, setErro] = useState('');

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-evo"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-evo">Evolução educacional</h3>
        <div className="notice c-info">
          Escreva o que aconteceu, e não o que a criança "é". Isto entra no relatório de
          desenvolvimento — e um documento judicial acompanha a pessoa por anos.
        </div>

        <label className="f" htmlFor="evo-dia">Quando</label>
        <input id="evo-dia" type="date" value={em} onChange={(e) => setEm(e.target.value)} />

        <label className="f" htmlFor="evo-txt">O que aconteceu</label>
        <textarea id="evo-txt" value={texto} onChange={(e) => setTexto(e.target.value)}
                  placeholder="Ex.: entregou o trabalho de ciências sem lembrete; a professora mandou bilhete elogiando." />

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={texto.trim().length < 10} onClick={async () => {
            try { await onSalvar({ texto: texto.trim(), em: em || undefined }); }
            catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); }
          }}>Registrar</button>
        </div>
      </div>
    </div>
  );
}

/**
 * A FOLHA DO CONCEITO DO BIMESTRE (fase 137).
 *
 * Três campos e nada mais: o período, o conceito e o porquê. **O porquê é
 * obrigatório**, e a folha diz por quê em vez de só barrar o botão — um conceito
 * sozinho atravessa meses e vira característica da criança, que é exatamente o
 * que a Fundação recusou ao dizer *"não boletim com notas por disciplina"*.
 *
 * A lista de conceitos vem do SERVIDOR (§12.2). Se ela não chegar, a folha diz
 * isso em vez de oferecer uma lista escrita à mão que pode já estar diferente —
 * é a lição da fase 130.
 */
export function FolhaConceito({ conceitos, bimestres, onFechar, onSalvar }: {
  conceitos: { cod: string; label: string }[];
  bimestres: { cod: number; label: string }[];
  onFechar: () => void;
  onSalvar: (c: Record<string, unknown>) => Promise<void>;
}) {
  const hoje = new Date();
  const [ano, setAno] = useState(hoje.getFullYear());
  /* Abre no bimestre CORRENTE, que é o que quase sempre se digita; quem for
     lançar o retorno atrasado da escola troca num toque. */
  const [bimestre, setBimestre] = useState(
    Math.min(4, Math.max(1, Math.ceil((hoje.getMonth() + 1) / 3))));
  const [conceito, setConceito] = useState('');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const pode = conceito !== '' && motivo.trim().length >= 10 && !salvando;

  if (!conceitos.length) {
    return (
      <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-cnc"
           onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
        <div className="sheet">
          <h3 id="t-cnc">Conceito do bimestre</h3>
          <div className="notice c-warn">
            A lista de conceitos não chegou do servidor. Tente de novo em instantes — a tela não
            inventa a própria lista, porque ela pode já estar diferente da do sistema.
          </div>
          <button type="button" className="btn sec block" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    );
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-cnc"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-cnc">Conceito do bimestre</h3>
        <div className="notice c-info">
          Ele fala do <b>acompanhamento neste bimestre</b>, e não da criança. Registrar de novo o
          mesmo bimestre corrige — e o anterior continua legível, com o nome de quem o escreveu.
        </div>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}

        <label className="f" htmlFor="cnc-ano">Ano</label>
        <input id="cnc-ano" type="number" value={ano}
               onChange={(e) => setAno(Number(e.target.value))} />

        <label className="f">Bimestre</label>
        <div className="opts">
          {bimestres.map((b) => (
            <button type="button" key={b.cod} className="opt c-med"
                    aria-pressed={bimestre === b.cod} onClick={() => setBimestre(b.cod)}>
              {b.label}
            </button>
          ))}
        </div>

        <label className="f">Como foi o acompanhamento</label>
        <div className="opts">
          {conceitos.map((c) => (
            <button type="button" key={c.cod} className="opt c-med"
                    aria-pressed={conceito === c.cod} onClick={() => setConceito(c.cod)}>
              {c.label}
            </button>
          ))}
        </div>

        <label className="f" htmlFor="cnc-mot">
          Por quê <small>— obrigatório, e é o que impede o conceito de virar rótulo</small>
        </label>
        <textarea id="cnc-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: entregou os trabalhos do bimestre; a professora relatou melhora em leitura depois do reforço às terças." />

        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={async () => {
                    setSalvando(true); setErro('');
                    try {
                      await onSalvar({ ano, bimestre, conceito, motivo: motivo.trim() });
                    } catch (e) {
                      setErro(e instanceof Error ? e.message : 'Não foi possível registrar.');
                    } finally {
                      setSalvando(false);
                    }
                  }}>
            {salvando ? 'Registrando…' : 'Registrar com o meu nome'}
          </button>
        </div>
        {!pode && !salvando && (
          <p className="mutetxt" style={{ marginBottom: 0 }}>
            Escolha o conceito e escreva o porquê. Sem o porquê, o conceito atravessa meses e
            passa a ser lido como característica da criança.
          </p>
        )}
      </div>
    </div>
  );
}
