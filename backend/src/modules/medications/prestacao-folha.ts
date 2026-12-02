/**
 * A PRESTAÇÃO DE CONTAS DO MÊS (fase 344; pedido do dono em 02/12: *a prestação do mês num
 * documento só, com as notas ou DANFEs e os comprovantes digitalizados, em ordem*, e *confira e
 * sinalize se algo estiver irregular*).
 *
 * A mesma folha sai em Word, em PDF e em Excel, e o servidor e o protótipo a montam por aqui: o
 * gasto por tipo, o que está a conferir, as notas do período numeradas em ordem de data, os itens,
 * as retiradas, as correções e, no fim, os papéis de cada nota na mesma ordem e com o mesmo número.
 * Não importa nada do servidor nem da tela.
 */
import type { Folha, FotoNaCelula, SecaoDaFolha } from '../../kernel/documentos/folha';
import { reais, valorDoItem } from '../../kernel/common/dinheiro.regra';

/** Um papel da nota; o PDF de várias páginas vem uma entrada por página, com o número dela. */
export interface PapelNaPrestacao { tipo: string; nome: string; foto: FotoNaCelula | null; semFoto?: string; pagina?: number }
export interface NotaNaPrestacao {
  em: string; tipo: string | null; fornecedor: string | null; cnpj: string | null; nota: string | null;
  chave: string | null; totalCentavos: number | null; itens: string; compradoPor: string | null;
  itensDaNota: { medicamento: string; quantidade: number; unidade: string; valorUnitarioCentavos: number | null }[];
  somaDosItensCentavos: number | null; somaDiferenteDoTotal: boolean;
  temAnexo: boolean; temComprovante: boolean;
  retirada: { em: string; por: string | null; motivo: string | null } | null;
  mudancas: { tipo: string; em: string; por: string | null; motivo: string | null; campos: string[] }[];
  papeis: PapelNaPrestacao[];
}
export interface DadosDaPrestacao {
  casa: string; de: string; ate: string;
  fechamento: { em: string; por: string | null } | null;
  porTipo: { tipo: string; notas: number; totalCentavos: number; semValor: number }[];
  notas: NotaNaPrestacao[];
  geradoPor: string; cargo: string;
}

const NOME_DO_PAPEL: Record<string, string> = {
  nota: 'Nota fiscal', danfe: 'DANFE', dacte: 'DACTE', comprovante: 'Comprovante de pagamento',
};
const ORDEM_DO_PAPEL: Record<string, number> = { nota: 1, danfe: 2, dacte: 3, comprovante: 4 };
const NOME_DO_CAMPO: Record<string, string> = {
  em: 'data', fornecedor: 'fornecedor', cnpj: 'CNPJ', nota: 'número', chave: 'chave', tipo: 'tipo do gasto',
  totalCentavos: 'valor total', observacao: 'observação', itens: 'itens',
};
const dataBR = (iso: string) => String(iso).slice(0, 10).split('-').reverse().join('/');
const quantos = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** As notas em ordem de data; é a ordem dos números da prestação. */
export function notasEmOrdem<T extends { em: string }>(notas: T[]): T[] {
  return notas.map((n, i) => ({ n, i })).sort((a, b) => String(a.n.em).localeCompare(String(b.n.em)) || a.i - b.i).map((x) => x.n);
}

export function folhaDaPrestacao(d: DadosDaPrestacao): Folha {
  const todas = notasEmOrdem(d.notas);
  const valem = todas.filter((n) => !n.retirada);
  const retiradas = todas.filter((n) => n.retirada);
  const numero = new Map(valem.map((n, i) => [n, i + 1]));
  const gasto = valem.reduce((s, n) => s + (n.totalCentavos ?? 0), 0);
  const semValor = valem.filter((n) => n.totalCentavos == null);
  const descricao = (n: NotaNaPrestacao) =>
    `Nota ${numero.get(n)}, ${n.fornecedor ?? 'fornecedor não informado'}, ${dataBR(n.em)}${n.nota ? `, número ${n.nota}` : ''}`;

  /* O que está a conferir, nota por nota. */
  const conferir: string[] = [];
  for (const n of valem) {
    const faltas: string[] = [];
    if (n.totalCentavos == null) faltas.push('sem valor lançado');
    if (!n.temAnexo) faltas.push('sem a nota fiscal ou o DANFE');
    if (!n.temComprovante) faltas.push('sem o comprovante de pagamento');
    if (n.somaDiferenteDoTotal && n.somaDosItensCentavos != null && n.totalCentavos != null) {
      faltas.push(`soma dos itens de ${reais(n.somaDosItensCentavos)} diferente do total de ${reais(n.totalCentavos)}`);
    }
    if (faltas.length) conferir.push(`${descricao(n)}: ${faltas.join('; ')}.`);
  }

  const secoes: SecaoDaFolha[] = [
    {
      titulo: 'O gasto por tipo',
      tabela: {
        cabecalho: ['Tipo', 'Notas', 'Valor'],
        linhas: [
          ...d.porTipo.filter((t) => t.notas > 0).map((t) => [t.tipo, String(t.notas),
            t.totalCentavos === 0 && t.semValor > 0 ? 'sem valor lançado' : reais(t.totalCentavos)]),
          ['Total da casa', String(valem.length), reais(gasto)],
        ],
      },
    },
    conferir.length
      ? { titulo: 'O que está a conferir', itens: conferir }
      : { titulo: 'O que está a conferir', paragrafos: ['Todas as notas do período têm valor lançado, a nota fiscal ou o DANFE e o comprovante de pagamento.'] },
    {
      titulo: 'As notas do período, em ordem',
      tabela: {
        cabecalho: ['Nº', 'Data', 'Tipo', 'Fornecedor', 'CNPJ', 'Número', 'Valor', 'Papéis'],
        linhas: valem.map((n) => [String(numero.get(n)), dataBR(n.em), n.tipo ?? '', n.fornecedor ?? '', n.cnpj ?? '',
          n.nota ?? '', n.totalCentavos != null ? reais(n.totalCentavos) : 'sem valor lançado',
          n.papeis.length ? [...new Set(n.papeis.map((p) => NOME_DO_PAPEL[p.tipo] ?? p.tipo))].join(', ') : 'nenhum']),
      },
    },
  ];
  const itens = valem.flatMap((n) => n.itensDaNota.map((i) => [String(numero.get(n)), i.medicamento,
    `${Number(i.quantidade).toLocaleString('pt-BR')} ${i.unidade}`,
    i.valorUnitarioCentavos != null ? reais(i.valorUnitarioCentavos) : '',
    i.valorUnitarioCentavos != null ? reais(valorDoItem(i.quantidade, i.valorUnitarioCentavos)) : '']));
  if (itens.length) {
    secoes.push({ titulo: 'Os itens das notas', tabela: { cabecalho: ['Nº', 'Item', 'Quantidade', 'Valor unitário', 'Valor do item'], linhas: itens } });
  }
  if (retiradas.length) {
    secoes.push({
      titulo: 'As notas retiradas', paragrafos: ['Notas lançadas por engano e retiradas da soma, com o motivo.'],
      tabela: {
        cabecalho: ['Data', 'Fornecedor', 'Número', 'Valor', 'Retirada por', 'Motivo'],
        linhas: retiradas.map((n) => [dataBR(n.em), n.fornecedor ?? '', n.nota ?? '',
          n.totalCentavos != null ? reais(n.totalCentavos) : 'sem valor lançado', n.retirada!.por ?? '', n.retirada!.motivo ?? '']),
      },
    });
  }
  const mudancas = valem.flatMap((n) => n.mudancas.filter((m) => m.tipo === 'corrigida' || m.tipo === 'papel_tirado').map((m) => [
    String(numero.get(n)), dataBR(m.em), m.por ?? '',
    m.tipo === 'papel_tirado' ? 'papel tirado da nota' : m.campos.map((c) => NOME_DO_CAMPO[c] ?? c).join(', '),
    m.motivo ?? '']));
  if (mudancas.length) {
    secoes.push({ titulo: 'As correções das notas', tabela: { cabecalho: ['Nº', 'Data', 'Por', 'O que mudou', 'Motivo'], linhas: mudancas } });
  }
  const papeis = valem.flatMap((n) => n.papeis.slice().sort((a, b) => (ORDEM_DO_PAPEL[a.tipo] ?? 9) - (ORDEM_DO_PAPEL[b.tipo] ?? 9))
    .map((p) => ({ legenda: `${descricao(n)}: ${NOME_DO_PAPEL[p.tipo] ?? p.tipo}${p.pagina ? `, página ${p.pagina}` : ''}`,
      foto: p.foto, semFoto: p.semFoto })));
  if (papeis.length) secoes.push({ titulo: 'Os papéis das notas', quebraAntes: true, imagens: papeis });

  return {
    titulo: 'Prestação de contas do mês',
    subtitulo: d.casa,
    identificacao: [
      { rotulo: 'Período', valor: `${dataBR(d.de)} a ${dataBR(d.ate)}` },
      { rotulo: 'Situação do período', valor: d.fechamento
        ? `fechado em ${dataBR(d.fechamento.em)}${d.fechamento.por ? ` por ${d.fechamento.por}` : ''}`
        : 'em aberto, os valores podem mudar até o fechamento' },
      { rotulo: semValor.length ? 'Gasto das notas com valor' : 'Gasto da casa', valor: reais(gasto) },
      { rotulo: 'Notas', valor: String(valem.length) },
      ...(semValor.length ? [{ rotulo: 'Notas sem valor lançado', valor: String(semValor.length) }] : []),
      ...(retiradas.length ? [{ rotulo: 'Notas retiradas, fora da soma', valor: String(retiradas.length) }] : []),
      ...(conferir.length ? [{ rotulo: 'Notas a conferir', valor: quantos(conferir.length, 'nota', 'notas') }] : []),
    ],
    secoes,
    geradoPor: d.geradoPor, cargo: d.cargo, assinatura: true,
    ressalva: 'Valores referentes às notas de compra da unidade no período, por tipo de gasto. As notas sem valor lançado não entram na soma.',
  };
}
