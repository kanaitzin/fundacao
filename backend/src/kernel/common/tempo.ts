/**
 * KERNEL — Tempo na instituição.
 *
 * O sistema armazena em UTC (`timestamptz`) e RACIOCINA em America/Sao_Paulo
 * (§23). A diferença não é cosmética: às 02h UTC ainda é ontem em Porto
 * Alegre, e um registro do plantão noturno cairia no dia errado — justamente
 * o turno que mais atravessa a virada.
 *
 * Toda "data de hoje" do sistema passa por aqui.
 */
export const FUSO_INSTITUICAO = 'America/Sao_Paulo';

/**
 * GÊMEO NO BANCO: `app_hoje()`.
 *
 * O mesmo raciocínio precisa existir dos dois lados, porque metade das datas
 * nasce no serviço e a outra metade dentro de função SQL. Em SQL, `current_date`
 * e `now()::date` devolvem o dia do FUSO DO SERVIDOR — em UTC, depois das 21h
 * de Porto Alegre já é amanhã. Por isso nenhuma migração nova deve usar
 * `current_date`: use `app_hoje()` (identity/0630).
 */

/** Data corrente na instituição, no formato YYYY-MM-DD. */
export function hojeNaInstituicao(agora: Date = new Date()): string {
  return dataNaInstituicao(agora);
}

/** Converte um instante para a data (YYYY-MM-DD) vigente na instituição. */
export function dataNaInstituicao(instante: Date): string {
  // en-CA produz YYYY-MM-DD, que é o formato que o banco e a API usam.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO_INSTITUICAO, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(instante);
}

/** Hora local na instituição (HH:mm) — útil para janelas de plantão. */
export function horaNaInstituicao(instante: Date = new Date()): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO_INSTITUICAO, hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(instante);
}

/**
 * A DOSE DADA FORA DO HORÁRIO, descrita pelo fato (decisão de 28/09, §10 item 8).
 *
 * O rótulo dizia "Administrado com atraso", e a palavra soava como cobrança de
 * quem estava com uma criança no colo às 20h. Agora diz as duas horas, a real e
 * a prevista, e quem lê tira a conclusão. O código do estado no banco não muda:
 * é o rótulo que descreve. Sem as duas horas, fica a frase geral.
 */
export function rotuloForaDoHorario(previsto?: Date | string | null, dada?: Date | string | null): string {
  if (!previsto || !dada) return 'Dada fora do horário previsto';
  const h = (x: Date | string) => horaNaInstituicao(new Date(x)).replace(':', 'h');
  return `Dada às ${h(dada)}, prevista para as ${h(previsto)}`;
}

/**
 * A REGRA DA ATA — decisão da Fundação em 25/09/2026 (fase 157).
 *
 *   * ATA DIURNA  — das 08:00 às 20:00;
 *   * ATA NOTURNA — das 20:01 às 07:59 do dia seguinte, e ela pertence ao dia
 *     em que COMEÇOU: a madrugada do dia 12 é da ATA Noturna 11.
 *
 * Substitui a hipótese 7h–19h (pendência institucional #4), que vivia aqui
 * numa variável de ambiente — e uma variável de ambiente é o jeito certo de o
 * servidor discordar do banco em silêncio. A regra mora no banco
 * (`app_turno_de`, `app_janela_do_turno`, identity/1573); estes dois horários
 * são o espelho dela, e `a-ata-das-oito-as-oito.e2e.spec.ts` obriga os dois
 * lados a responderem igual nos sete instantes de fronteira.
 *
 * A fronteira é por MINUTO, como a pessoa lê o relógio: 20:00 ainda é diurno,
 * 20:01 já é noturno, 07:59 ainda é noturno, 08:00 é diurno.
 */
export const INICIO_DO_DIURNO = '08:00';
export const INICIO_DO_NOTURNO = '20:01';

/** O turno de uma hora do relógio (HH:mm), sem data. */
export function periodoDaHora(hhmm: string): 'diurno' | 'noturno' {
  return hhmm >= INICIO_DO_DIURNO && hhmm < INICIO_DO_NOTURNO ? 'diurno' : 'noturno';
}

/**
 * De que ATA é um INSTANTE: o dia operacional e o turno.
 *
 * O instante que conta é o do ACONTECIMENTO, não o da sincronização: o registro
 * feito offline às 02h e enviado às 09h pertence à Noturna do dia anterior.
 */
export function turnoDe(instante: Date = new Date()): { dia: string; periodo: 'diurno' | 'noturno' } {
  const hhmm = horaNaInstituicao(instante);
  const periodo = periodoDaHora(hhmm);
  if (hhmm >= INICIO_DO_DIURNO) return { dia: dataNaInstituicao(instante), periodo };
  // Madrugada: ainda é a noite de ontem.
  return { dia: dataNaInstituicao(new Date(instante.getTime() - 24 * 3600_000)), periodo };
}

/**
 * A qual DIA pertence um plantão de um turno pedido.
 *
 * O plantão noturno atravessa a meia-noite, e a data é a do dia em que ele
 * COMEÇOU. Sem essa normalização acontecia o seguinte, todo dia:
 *
 *   * a casa abria o plantão noturno às 22h10 do dia 3 → plantão do dia 3;
 *   * o Líder Noturno Geral abria a ATA Geral à 00h40 → ATA do dia 4;
 *   * ao tentar confirmar o fechamento da ATA daquela casa, a busca procurava
 *     a ATA do dia 4 e não achava nada. Ele era obrigado a assinar "com
 *     pendência", documentando por escrito uma falha que não existia.
 *
 * E dois educadores da mesma noite — um que abre às 23h50, outro às 00h10 —
 * criavam DOIS plantões para a mesma noite, cada um com sua ATA, com as
 * passagens divididas entre os dois.
 */
export function dataDoPlantao(turno: string, agora: Date = new Date()): string {
  if (turno !== 'noturno') return dataNaInstituicao(agora);
  if (horaNaInstituicao(agora) >= INICIO_DO_DIURNO) return dataNaInstituicao(agora);
  // Ainda é a noite de ontem: 02h do dia 4 pertence ao plantão do dia 3.
  return dataNaInstituicao(new Date(agora.getTime() - 24 * 3600_000));
}

/**
 * O INSTANTE em que um dia da instituição começa, em UTC.
 *
 * Existe para as consultas que comparam uma DATA com uma coluna `timestamptz`.
 * Escrever `happened_at >= '2026-08-01'` parece inofensivo e não é: o Postgres
 * promove a data usando o fuso do SERVIDOR. Com o servidor em UTC, o mês de
 * agosto passa a começar às 21h do dia 31 de julho em Porto Alegre — e a
 * ocorrência registrada naquela noite entra na contagem do mês seguinte.
 *
 * O deslocamento é medido, não assumido: o Brasil não tem horário de verão
 * desde 2019, mas isso já mudou duas vezes e voltaria a mudar por decreto.
 */
export function inicioDoDiaNaInstituicao(data: string): Date {
  const ingenuo = Date.parse(`${data}T00:00:00Z`);
  if (Number.isNaN(ingenuo)) throw new Error(`Data inválida: ${data}`);
  // Duas passadas: a primeira estima o deslocamento, a segunda o confirma no
  // instante já corrigido — o que importa nas viradas de horário de verão.
  let instante = new Date(ingenuo);
  for (let i = 0; i < 2; i++) {
    instante = new Date(ingenuo - deslocamentoEmMinutos(instante) * 60_000);
  }
  return instante;
}

/**
 * O DIA E A HORA DE PORTO ALEGRE, COMO INSTANTE (fase 339; o item 4 do relato da 332).
 *
 * O `-03:00` estava escrito à mão 101 vezes, no servidor, na tela e no protótipo: a hora
 * digitada num campo, o meio-dia de uma data, o horário de demonstração. Hoje vale, porque o
 * Brasil não tem horário de verão desde 2019; se voltar, cada um desses lugares erraria uma
 * hora. A conta mora aqui, medida pelo fuso, e nenhum outro arquivo escreve o deslocamento
 * (o `o-fuso-num-lugar-so.spec.ts` reprova).
 *
 * `isoNaInstituicao('2026-12-02', '23:04')` devolve `2026-12-02T23:04:00-03:00`, o mesmo texto
 * que estava escrito à mão, com o deslocamento que valia NAQUELE dia. Sem hora, é o meio-dia:
 * a hora que nenhuma virada de horário alcança, para quem só quer o dia.
 */
export function isoNaInstituicao(dia: string, hora = '12:00'): string {
  const d = String(dia).slice(0, 10);
  const [h = '12', m = '00', s = '00'] = String(hora).split(':');
  const ingenuo = Date.parse(`${d}T${h.padStart(2, '0')}:${m.padStart(2, '0')}:${s.slice(0, 2).padStart(2, '0')}Z`);
  if (Number.isNaN(ingenuo)) return `${d}T${hora}`;
  let instante = new Date(ingenuo);
  for (let i = 0; i < 2; i++) instante = new Date(ingenuo - deslocamentoEmMinutos(instante) * 60_000);
  const min = deslocamentoEmMinutos(instante);
  const abs = Math.abs(min);
  const desl = `${min < 0 ? '-' : '+'}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  return `${d}T${h.padStart(2, '0')}:${m.padStart(2, '0')}:${s.slice(0, 2).padStart(2, '0')}${desl}`;
}

/** O mesmo, como `Date`. */
export function instanteNaInstituicao(dia: string, hora = '12:00'): Date {
  return new Date(isoNaInstituicao(dia, hora));
}

/**
 * O valor de um campo de data e hora (`AAAA-MM-DDTHH:MM`, o `datetime-local`), lido como hora
 * de Porto Alegre. Vazio continua vazio.
 */
export function isoDoCampo(valor: string): string {
  if (!valor) return '';
  return isoNaInstituicao(valor.slice(0, 10), valor.slice(11, 19) || '00:00');
}

/**
 * E de volta: o instante como a caixa de data e hora o escreve (`AAAA-MM-DDTHH:MM`), no relógio
 * de Porto Alegre, e não no do aparelho. Com `isoDoCampo`, a caixa diz e lê a mesma hora.
 */
export function campoDoInstante(instante: Date | string = new Date()): string {
  const p = Object.fromEntries(PARTES_NO_FUSO.formatToParts(new Date(instante)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${String(Number(p.hour) % 24).padStart(2, '0')}:${p.minute}`;
}

const PARTES_NO_FUSO = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO_INSTITUICAO, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
});

/**
 * O deslocamento só muda em hora cheia, e perguntar ao `Intl` custa: o protótipo faz milhares
 * dessas contas para montar o Ranking das oito casas, e sem a memória ele abria três vezes mais
 * devagar (medido na fase 339). A resposta fica guardada por hora.
 */
const DESLOCAMENTO_DA_HORA = new Map<number, number>();

/** Deslocamento do fuso da instituição, em minutos, no instante dado. */
function deslocamentoEmMinutos(instante: Date): number {
  const hora = Math.floor(instante.getTime() / 3_600_000);
  const guardado = DESLOCAMENTO_DA_HORA.get(hora);
  if (guardado !== undefined) return guardado;
  if (DESLOCAMENTO_DA_HORA.size > 100_000) DESLOCAMENTO_DA_HORA.clear();
  const min = medirODeslocamento(instante);
  DESLOCAMENTO_DA_HORA.set(hora, min);
  return min;
}

function medirODeslocamento(instante: Date): number {
  const partes = PARTES_NO_FUSO.formatToParts(instante);
  const p = (t: string) => Number(partes.find((x) => x.type === t)!.value);
  const comoSeFosseUtc = Date.UTC(
    p('year'), p('month') - 1, p('day'), p('hour') % 24, p('minute'), p('second'));
  return Math.round((comoSeFosseUtc - instante.getTime()) / 60_000);
}

/**
 * JANELA DE CONSULTA — o dia, a semana ou o mês DE CALENDÁRIO de uma data.
 *
 * "Semana" e "mês" têm duas leituras defensáveis, e a escolhida é a do
 * calendário: a semana do dia 12 é a segunda a domingo que o contém, e o mês
 * do dia 12 vai do primeiro ao último dia. A outra leitura — últimos 7 ou 30
 * dias — é mais simples de calcular e impossível de pedir a alguém: ninguém
 * manda "a ATA dos últimos sete dias" para o Conselho Tutelar.
 *
 * A conta é feita em UTC de propósito, sobre a data já resolvida no fuso da
 * instituição: aqui só se somam e subtraem DIAS de calendário, e usar o
 * relógio local no meio disso é o caminho conhecido para o mês que começa no
 * dia 31 do mês anterior.
 */
export function janelaDeConsulta(escala: 'dia' | 'semana' | 'mes' | '30dias', data: string):
{ de: string; ate: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) throw new Error(`Data inválida: ${data} (use YYYY-MM-DD)`);
  if (escala === 'dia') return { de: data, ate: data };
  /* Os ÚLTIMOS 30 DIAS até a data, contando com ela (decisão de 28/09, §10 item
     4): o mês de calendário deixava o Arquivo quase vazio todo dia 1º. */
  if (escala === '30dias') {
    const inicio = new Date(Date.parse(`${data}T00:00:00Z`) - 29 * 86_400_000);
    return { de: inicio.toISOString().slice(0, 10), ate: data };
  }

  if (escala === 'mes') {
    const [ano, mes] = data.split('-').map(Number);
    const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    return {
      de: `${data.slice(0, 7)}-01`,
      ate: `${data.slice(0, 7)}-${String(ultimo).padStart(2, '0')}`,
    };
  }

  // Semana de SEGUNDA a domingo: é a semana do plantão e a da escala. Domingo
  // volta 6 dias, e não 0 — `getUTCDay()` chama domingo de 0.
  const dia = new Date(`${data}T00:00:00Z`);
  const recuo = (dia.getUTCDay() + 6) % 7;
  const segunda = new Date(dia.getTime() - recuo * 86_400_000);
  const domingo = new Date(segunda.getTime() + 6 * 86_400_000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { de: iso(segunda), ate: iso(domingo) };
}

/**
 * Janela de um mês (YYYY-MM) da instituição, em instantes UTC.
 * Meio aberta: `[inicio, fim)` — o último dia do mês entra inteiro, e nenhum
 * registro é contado duas vezes na fronteira entre dois meses.
 */
export function janelaDoMes(mes: string): { inicio: Date; fim: Date; primeiroDia: string } {
  if (!/^\d{4}-\d{2}$/.test(mes)) throw new Error(`Mês inválido: ${mes} (use YYYY-MM)`);
  const [ano, m] = mes.split('-').map(Number);
  const primeiroDia = `${mes}-01`;
  const proximo = m === 12
    ? `${ano + 1}-01-01`
    : `${ano}-${String(m + 1).padStart(2, '0')}-01`;
  return {
    inicio: inicioDoDiaNaInstituicao(primeiroDia),
    fim: inicioDoDiaNaInstituicao(proximo),
    primeiroDia,
  };
}
