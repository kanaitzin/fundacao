/**
 * A FOLHA DO PERÍODO — *"uma ata geral de toda semana"*, em papel.
 *
 * Sem import além do contrato da folha: é lida pelo servidor, que a transforma
 * em .docx, e pelo protótipo, que desenha a MESMA folha na pré-visualização.
 * Quem confere na tela confere o documento que vai sair.
 *
 * TRÊS DECISÕES DE ORDEM, E NENHUMA É ESTÉTICA:
 *
 * 1. **A parte boa vem antes.** *"As observações que os educadores botam têm
 *    que ser ponderadas para ser trazido coisas boas e negativas."* Um resumo
 *    que abre pela lista de ocorrências ensina a equipe a ler a própria semana
 *    como uma lista de falhas — e a criança, que é o assunto, some dele. As
 *    conquistas, as memórias e a evolução escolar abrem o documento;
 *
 * 2. **os números vêm com o par que os explica.** "19 doses" não diz nada;
 *    "19 doses, contra 12 na semana anterior" é a frase que ele pediu quando
 *    falou em *"aumento de medicamentos"*. O mesmo vale para acolhidos e
 *    capacidade, e para ATA fechada e ATA com pendência;
 *
 * 3. **o que não está aqui é dito por extenso.** A ocorrência de acesso
 *    restrito e a nota de ATA restrita entram como contagem, com a frase que
 *    manda o leitor à tela certa. Uma folha circula; a tela da ocorrência
 *    registra cada abertura.
 */
import { Folha, SecaoDaFolha, AutorDaFolha, diaBR } from '../../kernel/documentos/folha';
import { quantos } from '../../kernel/common/quantos';

/** As seções de texto, na ordem em que a casa lê — a parte boa primeiro. */
export const SECOES_DO_PERIODO: { cod: string; label: string; ajuda: string }[] = [
  { cod: 'conquista', label: 'Conquistas',
    ajuda: 'Marcos registrados no período, como aprovação escolar, conclusão de curso e emissão de documentos.' },
  { cod: 'memoria', label: 'Memórias',
    ajuda: 'Registros de memória da vida do acolhido na casa: passeios, datas especiais, fotos.' },
  { cod: 'educacao', label: 'Evolução escolar',
    ajuda: 'Evoluções sobre a vida escolar e o aprendizado, registradas pela equipe.' },
  { cod: 'observacao', label: 'Observações do turno',
    ajuda: 'Observações registradas nas ATAs do período. Observações de acesso restrito não são incluídas.' },
  { cod: 'episodio', label: 'Intercorrências registradas em ATA',
    ajuda: 'Intercorrências dos turnos, com o acolhido envolvido e a classificação do fato.' },
  { cod: 'ocorrencia', label: 'Ocorrências',
    ajuda: 'Ocorrências do período. As de acesso restrito constam apenas na contagem.' },
];

/**
 * O QUE ENTRA NA FOLHA, À ESCOLHA DE QUEM TIRA (fase 368, item 58(a) da pauta, escolhido
 * pelo dono em 09/12). As seis de texto, as refeições com exceção e os números da casa.
 * Sem escolha, entram todas, como sempre foi.
 */
export const PARTES_DO_PERIODO: { cod: string; label: string }[] = [
  ...SECOES_DO_PERIODO.map((s) => ({ cod: s.cod, label: s.label })),
  { cod: 'alimentacao', label: 'Refeições com exceção registrada' },
  { cod: 'numeros', label: 'Os números da casa (síntese e gráficos)' },
];

/** A escolha de quem tira: as partes e, se quiser, uma criança só. */
export interface EscolhaDoPeriodo {
  partes: string[] | null;
  crianca: { id: string; nome: string } | null;
}

export interface RefeicaoDoPeriodo {
  personId: string;
  quem: string;
  linhas: {
    quando: string; refeicao: string; opcao: string;
    nota: string | null; por: string | null;
  }[];
}

export interface LinhaDoPeriodo {
  quando: string;
  quem: string | null;
  titulo: string | null;
  texto: string;
  autor: string | null;
}

export interface SecaoDoPeriodo {
  cod: string; label: string; ajuda: string;
  linhas: LinhaDoPeriodo[];
  truncada: boolean;
}

export interface NumerosDoPeriodo {
  acolhidos: number; capacidade: number; entradas: number; saidas: number;
  chamadas: number; chamadasConfirmadas: number; chamadasAbertas: number;
  refeicoesConferidas: number; refeicoesComExcecao: number; criancasComExcecao: number;
  ocorrencias: number; ocorrenciasRestritas: number; desorganizacao: number;
  atas: number; atasFechadas: number; atasComPendencia: number; atasAbertas: number;
  passagens: number; passagensSemRecibo: number;
  doses: number; dosesConfirmadas: number; dosesSemResposta: number; dosesAnterior: number;
  internacoes: number; idasAFamilia: number;
  marcos: number; evolucoesEducacionais: number; evolucoesDeSaude: number; memorias: number;
  reunioes: number; lanches: number; cestas: number;
  acompanhamentosAprovados: number; acompanhamentosAbertos: number;
  notasRestritas: number;
}

export interface PeriodoDaCasa {
  casa: { id: string; codigo: string; nome: string };
  periodo: { de: string; ate: string; dias: number };
  periodoAnterior: { de: string; ate: string };
  numeros: NumerosDoPeriodo;
  alimentacao: RefeicaoDoPeriodo[];
  secoes: SecaoDoPeriodo[];
  ressalvas: string[];
  escolha?: EscolhaDoPeriodo;
}

/** A parte entra? Sem escolha, sim; os números da casa nunca saem na folha de uma criança. */
export function parteEntra(d: Pick<PeriodoDaCasa, 'escolha'>, cod: string): boolean {
  const e = d.escolha;
  if (cod === 'numeros' && e?.crianca) return false;
  return !e?.partes || e.partes.includes(cod);
}

export function folhaDoPeriodo(d: PeriodoDaCasa, autor: AutorDaFolha): Folha {
  const n = d.numeros;
  const secoes: SecaoDaFolha[] = [];

  /* ---- 1. O que a casa viveu, em texto — a parte boa primeiro ---- */
  for (const s of d.secoes) {
    if (!s.linhas.length || !parteEntra(d, s.cod)) continue;
    secoes.push({
      titulo: s.label,
      tabela: {
        cabecalho: ['Data', 'Acolhido', 'Registro'],
        /* A tela lê o mais novo em cima; o papel, como a ressalva diz, em ordem
           cronológica (fase 368: a folha dizia uma coisa e fazia a outra). */
        linhas: [...s.linhas].sort((x, y) => x.quando.localeCompare(y.quando)).map((l) => [
          diaBR(l.quando),
          l.quem ?? '—',
          [l.titulo ? `${l.titulo}: ` : '', l.texto,
           l.autor ? ` (${l.autor})` : ''].join(''),
        ]),
      },
      procedencia: s.truncada
        ? `${s.ajuda} Seção limitada a ${s.linhas.length} registros; há outros no período. `
          + 'Para vê-los, emita o relatório para um intervalo menor.'
        : s.ajuda,
    });
  }

  /* ---- 2. Quem não está comendo o quê ---- */
  if (d.alimentacao.length && parteEntra(d, 'alimentacao')) {
    const linhas: string[][] = [];
    for (const c of d.alimentacao) {
      for (const l of c.linhas) {
        linhas.push([
          c.quem, diaBR(l.quando), l.refeicao, l.opcao,
          [l.nota ?? '', l.por ? ` (${l.por})` : ''].join('').trim() || '—',
        ]);
      }
    }
    secoes.push({
      titulo: 'Refeições com exceção registrada',
      tabela: {
        cabecalho: ['Acolhido', 'Data', 'Refeição', 'Situação', 'Observação'],
        linhas,
      },
      procedencia: 'Acolhidos em ordem alfabética e registros em ordem cronológica. A recusa '
        + 'alimentar repetida merece atenção da equipe e escuta do acolhido.',
    });
  }

  /* ---- 3. Os números ---- */
  if (parteEntra(d, 'numeros')) {
  secoes.push({
    titulo: 'Síntese do período',
    tabela: {
      cabecalho: ['Indicador', 'No período'],
      linhas: [
        ['Acolhidos ao final do período', `${n.acolhidos} de ${n.capacidade} vagas`],
        ['Acolhimentos e desligamentos', `${quantos(n.entradas, 'acolhimento', 'acolhimentos')}, ${quantos(n.saidas, 'desligamento', 'desligamentos')}`],
        ['Chamadas', `${n.chamadas}, sendo ${quantos(n.chamadasConfirmadas, 'confirmada', 'confirmadas')}`
          + (n.chamadasAbertas ? ` e ${n.chamadasAbertas} em aberto` : '')],
        ['Refeições conferidas', `${n.refeicoesConferidas}, com ${quantos(n.refeicoesComExcecao, 'exceção registrada', 'exceções registradas')}, `
          + `de ${quantos(n.criancasComExcecao, 'criança', 'crianças')}`],
        ['Ocorrências', `${n.ocorrencias}`
          + (n.ocorrenciasRestritas ? `, sendo ${n.ocorrenciasRestritas} de acesso restrito` : '')],
        ['Desorganização com repercussão relevante', `${n.desorganizacao}`],
        ['ATAs', `${n.atas}: ${quantos(n.atasFechadas, 'fechada', 'fechadas')}, ${n.atasComPendencia} com pendência, `
          + `${n.atasAbertas} em aberto`],
        ['Passagens de plantão', `${n.passagens}`
          + (n.passagensSemRecibo ? `, sendo ${n.passagensSemRecibo} sem confirmação de recebimento` : '')],
        /* A frase que ele pediu quando falou em "aumento de medicamentos".
           Os dois números lado a lado, e a conta é do leitor — que é quem
           sabe o que mudou na casa naquelas semanas. */
        ['Doses previstas', `${n.doses} neste período, contra ${n.dosesAnterior} em `
          + `${diaBR(d.periodoAnterior.de)} a ${diaBR(d.periodoAnterior.ate)}`],
        ['Doses confirmadas', `${n.dosesConfirmadas}`
          + (n.dosesSemResposta ? `, com ${n.dosesSemResposta} sem resposta` : '')],
        ['Internações hospitalares', `${n.internacoes}`],
        ['Idas para convivência familiar', `${n.idasAFamilia}`],
        ['Conquistas registradas', `${n.marcos}`],
        ['Evoluções escolares', `${n.evolucoesEducacionais}`],
        ['Evoluções de saúde', `${n.evolucoesDeSaude}`],
        ['Registros de memória', `${n.memorias}`],
        ['Reuniões de equipe', `${n.reunioes}`],
        ['Lanches e cestas básicas solicitados', `${quantos(n.lanches, 'lanche', 'lanches')}, ${quantos(n.cestas, 'cesta', 'cestas')}`],
        ['Acompanhamentos', `${quantos(n.acompanhamentosAprovados, 'aprovado', 'aprovados')}, `
          + `${n.acompanhamentosAbertos} em aberto`],
      ],
    },
    procedencia: 'Contagem dos registros da casa no período. Os números não representam '
      + 'metas nem desempenho individual.',
  });

  /* ---- 4. Os mesmos números em gráfico (fase 236) ---- */
  secoes.push({
    titulo: 'Doses previstas, neste período e no anterior',
    grafico: { barras: [
      { rotulo: `${diaBR(d.periodoAnterior.de)} a ${diaBR(d.periodoAnterior.ate)}`, valor: n.dosesAnterior },
      { rotulo: `${diaBR(d.periodo.de)} a ${diaBR(d.periodo.ate)}`, valor: n.doses },
    ] },
    procedencia: 'Períodos de igual duração. A variação acompanha as prescrições em vigor e a '
      + 'presença das crianças na casa.',
  });
  secoes.push({
    titulo: 'Registros da casa no período',
    grafico: { barras: [
      { rotulo: 'Conquistas', valor: n.marcos },
      { rotulo: 'Evoluções escolares', valor: n.evolucoesEducacionais },
      { rotulo: 'Evoluções de saúde', valor: n.evolucoesDeSaude },
      { rotulo: 'Registros de memória', valor: n.memorias },
      { rotulo: 'Reuniões de equipe', valor: n.reunioes },
      { rotulo: 'Idas para convivência familiar', valor: n.idasAFamilia },
      { rotulo: 'Ocorrências', valor: n.ocorrencias },
      { rotulo: 'Internações hospitalares', valor: n.internacoes },
    ] },
    procedencia: 'Contagem dos registros da casa no período, sem separar por criança nem por '
      + 'profissional.',
  });
  }

  const crianca = d.escolha?.crianca ?? null;
  const partes = d.escolha?.partes
    ? PARTES_DO_PERIODO.filter((p) => d.escolha!.partes!.includes(p.cod)
        && !(p.cod === 'numeros' && crianca)).map((p) => p.label)
    : null;
  return {
    paisagem: true,
    titulo: crianca ? `Relatório do período de ${crianca.nome}` : 'Relatório do período da casa',
    subtitulo: `${d.casa.codigo} · ${d.casa.nome} · ${diaBR(d.periodo.de)} a ${diaBR(d.periodo.ate)} `
      + `(${d.periodo.dias} dia${d.periodo.dias === 1 ? '' : 's'})`,
    identificacao: [
      ...(crianca ? [{ rotulo: 'Acolhido', valor: crianca.nome }] : []),
      { rotulo: 'Unidade', valor: `${d.casa.codigo} · ${d.casa.nome}` },
      { rotulo: 'Período', valor: `${diaBR(d.periodo.de)} a ${diaBR(d.periodo.ate)}` },
      ...(crianca ? [] : [{ rotulo: 'Período anterior, de igual duração',
        valor: `${diaBR(d.periodoAnterior.de)} a ${diaBR(d.periodoAnterior.ate)}` }]),
      ...(partes ? [{ rotulo: 'Partes escolhidas', valor: partes.join(', ') }] : []),
    ],
    secoes,
    geradoPor: autor.nome,
    cargo: autor.cargo,
    /* A ressalva não é enfeite jurídico: é a frase que impede a leitura
       errada mais provável desta folha — a de que pouca linha é pouco
       trabalho. */
    ressalva: d.ressalvas.join(' '),
  };
}
