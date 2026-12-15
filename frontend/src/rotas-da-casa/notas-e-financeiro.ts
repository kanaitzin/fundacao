/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: as notas, os papéis e o financeiro da casa.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { formatarChave } from '../../../backend/src/kernel/common/chave-da-nota.regra';
import { formatarCnpj, normalizarCnpj } from '../../../backend/src/kernel/common/cnpj';
import { valorDoItem } from '../../../backend/src/kernel/common/dinheiro.regra';
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha } from '../../../backend/src/kernel/documentos/folha';
import { pdfDaFolha } from '../../../backend/src/kernel/documentos/pdf-da-folha';
import { xlsxDaFolha } from '../../../backend/src/kernel/documentos/xlsx-da-folha';
import { folhaDaPrestacao, type NotaNaPrestacao } from '../../../backend/src/modules/medications/prestacao-folha';
import { ErroApi } from '../api';
import { CASA_MODELO } from '../casas-ficticias';
import { timbreEmBytes } from '../timbre';
import { NOTAS_DAS_CASAS } from './comum';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';

type NotaMock = Casa['COMPRAS_MED'][number];

export function rotasNotasEFinanceiro(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  /* OS PAPÉIS E A NOTA QUE SE CORRIGE E SE RETIRA (fase 342), como o servidor. */
  if (seg[0] === 'medications' && seg[1] === 'purchases' && seg.length >= 3
      && (seg[2] === 'papeis' || ['corrigir', 'retirar', 'papeis'].includes(seg[3] ?? ''))) {
    if (!aCasa.LANCAM_NOTA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(404, 'Esta nota não foi encontrada, ou está fora do seu alcance.');
    }
    const agora = aCasa.instanteAgora();
    /* O período fechado e o tipo do cargo valem para todo caminho (fase 343). */
    const daNota = seg[2] === 'papeis'
      ? aCasa.COMPRAS_MED.find((x) => (x.papeis ?? []).some((pp) => pp.id === seg[3]))
      : aCasa.COMPRAS_MED.find((x) => x.id === seg[2]);
    if (daNota && !(seg[4] === 'file' && metodo === 'GET')) {
      if (aCasa.diaFechadoMock(daNota.em)) return new aCasa.Recusa(409, aCasa.RECUSA_PERIODO_FECHADO);
      if (!aCasa.mexeNoTipo(aCasa.eu.role, aCasa.tipoDaNota(daNota))) return new aCasa.Recusa(403, aCasa.RECUSA_TIPO_DO_CARGO);
    }
    if (seg[2] === 'papeis') {
      const c = aCasa.COMPRAS_MED.find((x) => (x.papeis ?? []).some((pp) => pp.id === seg[3]));
      const papel = c?.papeis?.find((pp) => pp.id === seg[3]);
      if (!c || !papel) return new aCasa.Recusa(404, 'Esta nota fiscal não foi encontrada, ou está fora do seu alcance.');
      if (seg[4] === 'file' && metodo === 'GET') {
        return { arquivo: { nome: papel.nome, tipo: papel.mime, conteudo: papel.conteudo }, referencia: null, nome: papel.nome };
      }
      if (seg[4] === 'tirar' && metodo === 'POST') {
        if (papel.tirado) return new aCasa.Recusa(400, 'Nada mudou na nota: os valores escritos são os que já estavam.');
        if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva o motivo, com pelo menos 5 letras: ele fica guardado junto do que mudou.');
        papel.tirado = { em: agora, por: aCasa.eu.fullName, motivo: String(b.motivo).trim() };
        (c.mudancas ??= []).push({ tipo: 'papel_tirado', em: agora, por: aCasa.eu.fullName, motivo: String(b.motivo).trim(),
          antes: { papel: papel.nome, tipo: papel.tipo }, depois: {} });
        aCasa.recontarPapeis(c);
        return { ok: true };
      }
    }
    const c = aCasa.COMPRAS_MED.find((x) => x.id === seg[2]);
    if (!c || metodo !== 'POST') return new aCasa.Recusa(404, 'Esta nota não foi encontrada, ou está fora do seu alcance.');
    if (seg[3] === 'papeis') {
      if (!aCasa.TIPOS_DE_PAPEL_MOCK.includes(String(b.tipo))) return new aCasa.Recusa(400, 'Papel 1: diga se é a nota, o DANFE, o DACTE ou o comprovante.');
      if (String(b.conteudo ?? '').length < 8) return new aCasa.Recusa(400, 'Papel 1: a foto ou o arquivo não chegou. Tire a foto de novo.');
      const id = aCasa.uid();
      (c.papeis ??= []).push({ id, tipo: String(b.tipo), nome: String(b.nomeArquivo || aCasa.NOME_DO_PAPEL_MOCK[String(b.tipo)]),
        mime: aCasa.mimeDoConteudo(String(b.conteudo)), em: agora, por: aCasa.eu.fullName, conteudo: String(b.conteudo) });
      aCasa.recontarPapeis(c);
      return { id };
    }
    if (seg[3] === 'retirar') {
      if (typeof b.retirar !== 'boolean') return new aCasa.Recusa(400, 'Diga se a nota sai da conta ou volta para ela.');
      if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva o motivo, com pelo menos 5 letras: ele fica guardado junto do que mudou.');
      if (b.retirar === !!c.retirada) return new aCasa.Recusa(400, 'Nada mudou na nota: os valores escritos são os que já estavam.');
      if (!b.retirar && aCasa.TIPOS_DE_GASTO.find((t) => t.id === aCasa.tipoDaNota(c))?.arquivado) {
        return new aCasa.Recusa(400, 'O tipo desta nota saiu da lista. Ela fica retirada; se o gasto vale, lance de novo no tipo certo.');
      }
      if (!b.retirar) {
        const outra = aCasa.notaJaLancada(c.cnpj ?? null, c.nota, c.chave ?? null, c.id);
        if (outra) return new aCasa.Recusa(409, `Nota repetida: esta nota já foi lançada por ${outra.compradoPor}. Uma nota com o mesmo CNPJ e o mesmo número, ou com a mesma chave, já está lançada nesta casa.`);
      }
      (c.mudancas ??= []).push({ tipo: b.retirar ? 'retirada' : 'devolvida', em: agora, por: aCasa.eu.fullName,
        motivo: String(b.motivo).trim(), antes: { retirada: !!c.retirada }, depois: { retirada: b.retirar } });
      c.retirada = b.retirar ? { em: agora, por: aCasa.eu.fullName, motivo: String(b.motivo).trim() } : null;
      return { ok: true };
    }
    /* corrigir */
    if (c.retirada) return new aCasa.Recusa(400, 'Esta nota está retirada. Devolva a nota antes de corrigir.');
    const entrada = b.campos && typeof b.campos === 'object' ? b.campos as Record<string, any> : {};
    if (!Object.keys(entrada).length) return new aCasa.Recusa(400, 'Diga o que muda na nota.');
    const novos: Record<string, unknown> = {};
    if ('em' in entrada) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(entrada.em ?? ''))) return new aCasa.Recusa(400, 'Diga a data da nota, como está no papel.');
      if (String(entrada.em) > aCasa.HOJE) return new aCasa.Recusa(400, 'A data da nota está no futuro. Confira o dia que está no papel.');
      novos.em = String(entrada.em);
    }
    if ('cnpj' in entrada || 'nota' in entrada || 'chave' in entrada) {
      const lido = aCasa.conferirCnpjENotaMock(entrada);
      if (lido instanceof aCasa.Recusa) return lido;
      if ('cnpj' in entrada || ('chave' in entrada && lido.cnpj)) novos.cnpj = lido.cnpj;
      if ('nota' in entrada || ('chave' in entrada && lido.nota)) novos.nota = lido.nota;
      if ('chave' in entrada) novos.chave = lido.chave;
    }
    for (const k of ['fornecedor', 'observacao']) if (k in entrada) novos[k] = entrada[k] == null ? null : String(entrada[k]).trim();
    if ('totalCentavos' in entrada) novos.totalCentavos = entrada.totalCentavos;
    if ('tipoId' in entrada) {
      const t = aCasa.TIPOS_DE_GASTO.find((x) => x.id === entrada.tipoId && !x.arquivado);
      if (!t) return new aCasa.Recusa(400, 'Escolha o tipo do gasto na lista desta casa.');
      if (!aCasa.mexeNoTipo(aCasa.eu.role, t.id)) return new aCasa.Recusa(403, aCasa.RECUSA_TIPO_DO_CARGO);
      novos.tipo = t.id;
    }
    if ('em' in novos && aCasa.diaFechadoMock(String(novos.em))) return new aCasa.Recusa(409, aCasa.RECUSA_PERIODO_FECHADO);
    if ('itensDaNota' in entrada) novos.itens = (entrada.itensDaNota as any[] ?? []).map((i) => ({
      medicamento: String(i.medicamento), quantidade: Number(i.quantidade), unidade: i.unidade ?? 'unidade',
      valorUnitarioCentavos: i.valorUnitarioCentavos ?? null, lote: i.lote ?? null, validade: i.validade ?? null }));
    const atual: Record<string, unknown> = { em: c.em, fornecedor: c.fornecedor, cnpj: c.cnpj ? normalizarCnpj(c.cnpj) : null,
      nota: c.nota, chave: c.chave ?? null, totalCentavos: c.totalCentavos, observacao: c.observacao,
      itens: c.itensDaNota ?? [], tipo: aCasa.tipoDaNota(c) };
    const antes: Record<string, unknown> = {}, depois: Record<string, unknown> = {};
    let troca = false;
    for (const [k, v] of Object.entries(novos)) {
      const vazio = v == null || v === '' || (Array.isArray(v) && v.length === 0);
      if (vazio) return new aCasa.Recusa(400, 'O que já está lançado só se troca por outro valor. Para tirar a nota da conta, use Retirar a nota.');
      const velho = atual[k];
      if (JSON.stringify(velho) === JSON.stringify(v)) continue;
      const tinha = !(velho == null || velho === '' || (Array.isArray(velho) && velho.length === 0));
      if (tinha) troca = true;
      antes[k] = velho; depois[k] = v;
    }
    if (!Object.keys(depois).length) return new aCasa.Recusa(400, 'Nada mudou na nota: os valores escritos são os que já estavam.');
    if (troca && String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva o motivo, com pelo menos 5 letras: ele fica guardado junto do que mudou.');
    if ('cnpj' in depois || 'nota' in depois || 'chave' in depois) {
      const cnpjN = (depois.cnpj ?? atual.cnpj) as string | null;
      const notaN = (depois.nota ?? atual.nota) as string | null;
      const chaveN = (depois.chave ?? atual.chave) as string | null;
      const outra = aCasa.notaJaLancada(cnpjN ? formatarCnpj(cnpjN) : null, notaN, chaveN, c.id);
      if (outra) return new aCasa.Recusa(409, `Nota repetida: esta nota já foi lançada por ${outra.compradoPor}. Uma nota com o mesmo CNPJ e o mesmo número, ou com a mesma chave, já está lançada nesta casa.`);
      if (!b.mesmoNoutraCasa && aCasa.notaNoutraCasa(cnpjN ? formatarCnpj(cnpjN) : null, notaN, chaveN, c)) return new aCasa.Recusa(409, aCasa.RECUSA_NOUTRA_CASA);
    }
    if ('em' in depois) c.em = String(depois.em);
    if ('fornecedor' in depois) c.fornecedor = String(depois.fornecedor);
    if ('cnpj' in depois) c.cnpj = formatarCnpj(String(depois.cnpj));
    if ('nota' in depois) c.nota = String(depois.nota);
    if ('chave' in depois) c.chave = String(depois.chave);
    if ('totalCentavos' in depois) c.totalCentavos = Number(depois.totalCentavos);
    if ('observacao' in depois) c.observacao = String(depois.observacao);
    if ('tipo' in depois) c.tipoId = String(depois.tipo);
    if ('itens' in depois) {
      c.itensDaNota = depois.itens as any;
      c.itens = (depois.itens as any[]).map((i) => `${i.quantidade} × ${i.medicamento}`).join('; ');
    }
    (c.mudancas ??= []).push({ tipo: troca ? 'corrigida' : 'completada', em: agora, por: aCasa.eu.fullName,
      motivo: String(b.motivo ?? '').trim() || null, antes, depois });
    const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
    return { ok: true, mudou: Object.keys(depois).length,
      totalDosItensCentavos: 'itens' in depois && comValor.length
        ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null };
  }

  /* O FINANCEIRO DA CASA (fase 343), como o servidor. */
  if (rota.startsWith('/medications/financeiro/')) {
    if (!aCasa.LANCAM_NOTA.includes(aCasa.eu.role)) return new aCasa.Recusa(404, 'Unidade não encontrada, ou fora do seu alcance.');
    const parte = seg[2];
    const resumoDe = (de: string, ate: string) => {
      const doPeriodo = aCasa.COMPRAS_MED.filter((c) => c.em >= de && c.em <= ate);
      const valem = doPeriodo.filter((c) => !c.retirada);
      const soma = (c: NotaMock) => {
        const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
        return comValor.length ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null;
      };
      return {
        de, ate, gastoCentavos: valem.reduce((n, c) => n + (c.totalCentavos ?? 0), 0), notas: valem.length,
        porTipo: aCasa.TIPOS_DE_GASTO.filter((t) => !t.arquivado || valem.some((c) => aCasa.tipoDaNota(c) === t.id)).map((t) => {
          const dele = valem.filter((c) => aCasa.tipoDaNota(c) === t.id);
          return { tipoId: t.id, tipo: t.nome, daFundacao: t.daFundacao, notas: dele.length,
            totalCentavos: dele.reduce((n, c) => n + (c.totalCentavos ?? 0), 0),
            semValor: dele.filter((c) => c.totalCentavos == null).length };
        }),
        aConferir: {
          semValor: valem.filter((c) => c.totalCentavos == null).length,
          semNota: valem.filter((c) => !c.temAnexo).length,
          semComprovante: valem.filter((c) => !c.temComprovante).length,
          somaDiferente: valem.filter((c) => { const x = soma(c); return x != null && c.totalCentavos != null && x !== c.totalCentavos; }).length,
          retiradas: doPeriodo.length - valem.length,
        },
      };
    };
    const periodo = (d: string) => {
      const p = aCasa.periodoDaCasaMock(d);
      const fechamento = aCasa.FECHAMENTOS.find((f) => !f.reaberto && f.de <= p.ate && f.ate >= p.de) ?? null;
      return { ...p, diaDoFechamento: aCasa.DIA_DO_FECHAMENTO, fechamento,
        fechamentos: aCasa.FECHAMENTOS.slice().sort((x, y) => y.ate.localeCompare(x.ate)) };
    };
    if (parte === 'tipos' && metodo === 'GET') {
      return aCasa.TIPOS_DE_GASTO.filter((t) => !t.arquivado).map(({ arquivado: _a, ...t }) => ({ ...t, criadoPor: null }));
    }
    if (parte === 'tipos' && metodo === 'POST' && !seg[3]) {
      if (!['equipe_tecnica', 'coordenador'].includes(aCasa.eu.role)) return new aCasa.Recusa(403, 'Os tipos da casa são criados pela técnica e pela coordenação.');
      const nome = String(b.nome ?? '').trim().replace(/\s+/g, ' ');
      if (nome.length < 3 || nome.length > 60) return new aCasa.Recusa(400, 'Escreva o nome do tipo, de 3 a 60 letras.');
      if (aCasa.TIPOS_DE_GASTO.some((t) => t.daFundacao && t.arquivado && aCasa.nomeSemAcento(t.nome) === aCasa.nomeSemAcento(nome))) {
        return new aCasa.Recusa(400, 'Este tipo saiu da lista da Fundação e não volta como tipo da casa. A comida das casas é comprada pelo Pão e fica com as cozinhas.');
      }
      if (aCasa.TIPOS_DE_GASTO.some((t) => !t.arquivado && t.nome.toLowerCase() === nome.toLowerCase())) {
        return new aCasa.Recusa(409, 'Esta casa já tem um tipo com este nome.');
      }
      const id = aCasa.uid();
      aCasa.TIPOS_DE_GASTO.push({ id, codigo: null, nome, daFundacao: false });
      return { id };
    }
    if (parte === 'tipos' && seg[4] === 'arquivar' && metodo === 'POST') {
      const t = aCasa.TIPOS_DE_GASTO.find((x) => x.id === seg[3] && !x.arquivado && !x.daFundacao);
      if (!t || !['equipe_tecnica', 'coordenador'].includes(aCasa.eu.role)) {
        return new aCasa.Recusa(404, 'Este tipo não foi encontrado. Os oito tipos da Fundação não se arquivam.');
      }
      t.arquivado = true;
      return { ok: true };
    }
    /* A prestação do mês (fase 344): a mesma folha do servidor (`folhaDaPrestacao`) e os mesmos
       escritores do PDF e do Excel, para o arquivo do protótipo ser o do sistema. */
    if (parte === 'prestacao' && metodo === 'POST') {
      const formato = ['docx', 'pdf', 'xlsx'].includes(String(b.formato)) ? String(b.formato) as 'docx' | 'pdf' | 'xlsx' : null;
      if (!formato) return new aCasa.Recusa(400, 'Escolha o formato: Word, PDF ou Excel.');
      if (String(b.finalidade ?? '').trim().length < 10) {
        return new aCasa.Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
      }
      const p = periodo(String(b.dia || aCasa.HOJE));
      const resumo = resumoDe(p.de, p.ate);
      const nomeDoTipo = (c: NotaMock) => aCasa.TIPOS_DE_GASTO.find((t) => t.id === aCasa.tipoDaNota(c))?.nome ?? null;
      const bytesDe = (x: string) => Uint8Array.from(atob(x.replace(/^data:[^,]*,/, '')), (ch) => ch.charCodeAt(0));
      const notas: NotaNaPrestacao[] = aCasa.COMPRAS_MED.filter((c) => c.em >= p.de && c.em <= p.ate).map((c) => {
        const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
        const soma = comValor.length ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null;
        return {
          em: c.em, tipo: nomeDoTipo(c), fornecedor: c.fornecedor, cnpj: c.cnpj ?? null, nota: c.nota, chave: c.chave ?? null,
          totalCentavos: c.totalCentavos, itens: c.itens, compradoPor: c.compradoPor,
          itensDaNota: (c.itensDaNota ?? []).map((i) => ({ medicamento: i.medicamento, quantidade: i.quantidade,
            unidade: i.unidade, valorUnitarioCentavos: i.valorUnitarioCentavos })),
          somaDosItensCentavos: soma, somaDiferenteDoTotal: soma != null && c.totalCentavos != null && soma !== c.totalCentavos,
          temAnexo: !!c.temAnexo, temComprovante: !!c.temComprovante,
          retirada: c.retirada ? { em: c.retirada.em, por: c.retirada.por, motivo: c.retirada.motivo } : null,
          mudancas: (c.mudancas ?? []).map((m) => ({ tipo: m.tipo, em: m.em.slice(0, 10), por: m.por, motivo: m.motivo,
            campos: Object.keys(m.depois ?? {}) })),
          papeis: c.retirada ? [] : aCasa.papeisQueValem(c).map((pp) => ({ tipo: pp.tipo, nome: pp.nome,
            foto: formato !== 'xlsx' && /^image\/(png|jpeg)$/.test(pp.mime) ? { tipo: pp.mime, dados: bytesDe(pp.conteudo) } : null,
            ...(formato !== 'xlsx' && !/^image\//.test(pp.mime) ? { semFoto: 'O arquivo está no registro, em PDF.' } : {}) })),
        };
      });
      const fechado = aCasa.FECHAMENTOS.find((f) => !f.reaberto && f.de <= p.ate && f.ate >= p.de) ?? null;
      const crua = folhaDaPrestacao({
        casa: `${aCasa.CASA.code} · ${aCasa.CASA.name}`, de: p.de, ate: p.ate,
        fechamento: fechado ? { em: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(fechado.em)), por: fechado.por } : null,
        porTipo: resumo.porTipo, notas, geradoPor: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role),
      });
      const folha = (aCasa.cfg.casa.id === CASA_MODELO ? crua : aCasa.comOsNomesDaCasa(crua)) as typeof crua;
      if (formato === 'docx') {
        return { nomeArquivo: nomeDaFolha(folha.titulo), conteudoBase64: aCasa.gerarDocx(folha as any, timbreEmBytes()),
          tipo: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' };
      }
      const quando = `${new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}`;
      const emBase64 = (u: Uint8Array) => { let bin = ''; for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(bin); };
      const base = nomeDaFolha(folha.titulo).replace(/\.docx$/, '');
      if (formato === 'xlsx') {
        return { nomeArquivo: `${base}.xlsx`, conteudoBase64: emBase64(xlsxDaFolha(folha, timbreEmBytes(), quando)),
          tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          aviso: 'Planilha gerada para o Excel, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' };
      }
      /* O PNG vira JPEG pelo próprio navegador, como o servidor faz pelo canvas dele. */
      const paraJpeg = async (tipo: string, dados: Uint8Array) => {
        try {
          const img = await createImageBitmap(new Blob([dados as BlobPart], { type: tipo }));
          const tela = document.createElement('canvas');
          tela.width = img.width; tela.height = img.height;
          const g = tela.getContext('2d')!;
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, img.width, img.height); g.drawImage(img, 0, 0);
          return { jpeg: bytesDe(tela.toDataURL('image/jpeg', 0.85)), largura: img.width, altura: img.height };
        } catch { return null; }
      };
      return pdfDaFolha(folha, timbreEmBytes(), quando, { paraJpeg }).then((pdf) => ({
        nomeArquivo: `${base}.pdf`, conteudoBase64: emBase64(pdf), tipo: 'application/pdf',
        aviso: 'Documento gerado em PDF, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' }));
    }
    if (parte === 'periodo' && metodo === 'GET') return periodo(q.get('dia') || aCasa.HOJE);
    if (parte === 'resumo' && metodo === 'GET') return resumoDe(q.get('de') || aCasa.HOJE, q.get('ate') || aCasa.HOJE);
    if (parte === 'dia-do-fechamento' && metodo === 'POST') {
      if (aCasa.eu.role !== 'coordenador') return new aCasa.Recusa(403, 'O dia do fechamento é escolhido pela coordenação da casa.');
      const d = Number(b.diaDoMes);
      if (!Number.isInteger(d) || d < 0 || d > 28) return new aCasa.Recusa(400, 'Escolha o dia do fechamento: de 1 a 28, ou o último dia do mês.');
      aCasa.DIA_DO_FECHAMENTO = d;
      return { ok: true };
    }
    if (parte === 'fechar' && metodo === 'POST') {
      if (aCasa.eu.role !== 'coordenador') return new aCasa.Recusa(403, 'O mês é fechado pela coordenação da casa.');
      const p = aCasa.periodoDaCasaMock(String(b.dia || aCasa.HOJE));
      if (p.ate > aCasa.HOJE) return new aCasa.Recusa(400, `O período vai até ${p.ate.split('-').reverse().join('/')}. Ele fecha a partir desse dia.`);
      if (aCasa.FECHAMENTOS.some((f) => !f.reaberto && f.de <= p.ate && f.ate >= p.de)) return new aCasa.Recusa(409, 'Este período já está fechado.');
      const id = aCasa.uid();
      const resumo = resumoDe(p.de, p.ate);
      aCasa.FECHAMENTOS.push({ id, ...p, em: aCasa.instanteAgora(), por: aCasa.eu.fullName, resumo, reaberto: null });
      return { id, ...p, resumo };
    }
    if (parte === 'fechamentos' && seg[4] === 'reabrir' && metodo === 'POST') {
      const f = aCasa.FECHAMENTOS.find((x) => x.id === seg[3] && !x.reaberto);
      if (!f || aCasa.eu.role !== 'coordenador') return new aCasa.Recusa(404, 'Este fechamento não foi encontrado, ou já foi reaberto.');
      if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva o motivo de reabrir, com pelo menos 5 letras.');
      f.reaberto = { em: aCasa.instanteAgora(), por: aCasa.eu.fullName, motivo: String(b.motivo).trim() };
      return { ok: true };
    }
  }
  if (rota.startsWith('/medications/purchases') && metodo === 'GET') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador',
          'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Sem acesso às compras de medicamento.');
    }
    /* O período pedido, como o servidor (fase 341): a lista devolvia todas as notas, e o
       gasto do mês no protótipo não era o do mês. */
    const ateC = q.get('ate') || aCasa.HOJE;
    const deC = q.get('de') || `${ateC.slice(0, 7)}-01`;
    const tipoPedido = q.get('tipo');
    const idDoTipo = tipoPedido ? (aCasa.TIPOS_DE_GASTO.find((t) => t.id === tipoPedido || t.codigo === tipoPedido)?.id ?? '-') : null;
    const linhas = aCasa.COMPRAS_MED.filter((c) => c.em >= deC && c.em <= ateC && (!idDoTipo || aCasa.tipoDaNota(c) === idDoTipo)).map((c) => {
      const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
      const somaDosItensCentavos = comValor.length
        ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null;
      const { arquivo: _a, papeis: _p, ...resto } = c;
      return { ...resto, somaDosItensCentavos,
        chave: c.chave ? formatarChave(c.chave) : null,
        papeis: aCasa.papeisQueValem(c).map(({ conteudo: _c, tirado: _t, ...pp }) => pp),
        temComprovante: aCasa.papeisQueValem(c).some((pp) => pp.tipo === 'comprovante'),
        mudancas: c.mudancas ?? [], retirada: c.retirada ?? null,
        tipoId: aCasa.tipoDaNota(c), tipo: aCasa.TIPOS_DE_GASTO.find((t) => t.id === aCasa.tipoDaNota(c))?.nome ?? null,
        somaDiferenteDoTotal: somaDosItensCentavos != null && c.totalCentavos != null && somaDosItensCentavos !== c.totalCentavos };
    });
    const valem = linhas.filter((c) => !c.retirada);
    return {
      linhas,
      gastoCentavos: valem.reduce((n, c) => n + (c.totalCentavos ?? 0), 0),
      semAnexo: valem.filter((c) => !c.temAnexo).length,
      semValor: valem.filter((c) => c.totalCentavos == null).length,
      somaDiferente: valem.filter((c) => c.somaDiferenteDoTotal).length,
      semComprovante: valem.filter((c) => !c.temComprovante).length,
      retiradas: linhas.length - valem.length,
    };
  }
  if (rota === '/medications/purchases' && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador',
          'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Registram compra a Enfermagem, a equipe técnica, o líder '
        + 'e a coordenação.');
    }
    const itensNf = Array.isArray(b.itensDaNota) ? (b.itensDaNota as any[]) : [];
    const tipoNovo = b.tipoId ? aCasa.TIPOS_DE_GASTO.find((t) => t.id === b.tipoId && !t.arquivado) : aCasa.TIPOS_DE_GASTO[0];
    if (!tipoNovo) throw new ErroApi(400, 'Escolha o tipo do gasto na lista desta casa.');
    if (!aCasa.mexeNoTipo(aCasa.eu.role, tipoNovo.id)) throw new ErroApi(403, aCasa.RECUSA_TIPO_DO_CARGO);
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(b.em ?? '')) && aCasa.diaFechadoMock(String(b.em))) throw new ErroApi(409, aCasa.RECUSA_PERIODO_FECHADO);
    if (String(b.itens ?? '').trim().length < 3 && itensNf.length === 0) {
      throw new ErroApi(400, 'Escreva o que foi comprado. Uma nota sem itens não presta '
        + 'contas de nada.');
    }
    const lido = aCasa.conferirCnpjENotaMock(b);
    if (lido instanceof aCasa.Recusa) throw new ErroApi(lido.status, lido.message);
    const cnpj = lido.cnpj ?? '';
    const papeisNovos = Array.isArray(b.papeis) ? (b.papeis as any[]) : [];
    for (const [n, pp] of papeisNovos.entries()) {
      if (!aCasa.TIPOS_DE_PAPEL_MOCK.includes(String(pp?.tipo))) throw new ErroApi(400, `Papel ${n + 1}: diga se é a nota, o DANFE, o DACTE ou o comprovante.`);
      if (String(pp?.conteudo ?? '').length < 8) throw new ErroApi(400, `Papel ${n + 1}: a foto ou o arquivo não chegou. Tire a foto de novo.`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.em ?? ''))) {
      throw new ErroApi(400, 'Diga a data da nota, como está no papel.');
    }
    if (String(b.em) > aCasa.HOJE) {
      throw new ErroApi(400, 'A data da nota está no futuro. Confira o dia que está no papel.');
    }
    const cnpjFmt = cnpj ? formatarCnpj(cnpj) : null;
    const numero = lido.nota ?? '';
    const repetida = aCasa.notaJaLancada(cnpjFmt, numero, lido.chave, null);
    if (repetida) {
      throw new ErroApi(409, `Nota repetida: esta nota já foi lançada por ${repetida.compradoPor}. `
        + 'Uma nota com o mesmo CNPJ e o mesmo número, ou com a mesma chave, já está lançada nesta casa.');
    }
    if (!b.mesmoNoutraCasa && aCasa.notaNoutraCasa(cnpjFmt, numero, lido.chave, null)) throw new ErroApi(409, aCasa.RECUSA_NOUTRA_CASA);
    const idDaNota = aCasa.uid();
    const soma = itensNf.reduce((n, i) => n + (i.valorUnitarioCentavos != null
      ? Math.round(Number(i.quantidade) * Number(i.valorUnitarioCentavos)) : 0), 0);
    const temValor = itensNf.some((i) => i.valorUnitarioCentavos != null);
    aCasa.COMPRAS_MED.unshift({
      cnpj: cnpjFmt,
      itensDaNota: itensNf.map((i) => ({ medicamento: String(i.medicamento), quantidade: Number(i.quantidade),
        unidade: i.unidade ?? 'unidade', valorUnitarioCentavos: i.valorUnitarioCentavos ?? null,
        lote: i.lote ?? null, validade: i.validade ?? null })),
      id: idDaNota, em: b.em, chave: lido.chave, retirada: null, mudancas: [], tipoId: tipoNovo.id,
      itens: String(b.itens ?? '').trim()
        || itensNf.map((i) => `${i.quantidade} × ${i.medicamento}`).join('; '),
      fornecedor: b.fornecedor || null,
      totalCentavos: b.totalCentavos ?? (temValor ? soma : null),
      nota: numero || null, observacao: null,
      temAnexo: false, nomeDoAnexo: b.anexoNome ?? null,
      referencia: b.anexoRef ?? null,
      papeis: [...(String(b.conteudo ?? '').trim() ? [{ tipo: 'nota', conteudo: String(b.conteudo), nomeArquivo: b.anexoNome }] : []), ...papeisNovos]
        .map((pp) => ({ id: aCasa.uid(), tipo: String(pp.tipo), nome: String(pp.nomeArquivo || aCasa.NOME_DO_PAPEL_MOCK[String(pp.tipo)]),
          mime: aCasa.mimeDoConteudo(String(pp.conteudo)), em: aCasa.instanteAgora(), por: aCasa.eu.fullName, conteudo: String(pp.conteudo) })),
      compradoPor: aCasa.eu.fullName,
    });
    aCasa.recontarPapeis(aCasa.COMPRAS_MED[0]);
    NOTAS_DAS_CASAS.push({ casa: aCasa.CASA.code, nota: aCasa.COMPRAS_MED[0] });
    const total = b.totalCentavos ?? null;
    return { id: idDaNota, totalDosItensCentavos: temValor ? soma : null,
             aviso: temValor && total != null && soma !== total
               ? `A soma dos itens dá ${aCasa.reaisMock(soma)} e o total da nota é ${aCasa.reaisMock(total)}. Se há frete `
                 + 'ou desconto, está certo; senão, confira a nota.' : null };
  }
  /* Abrir a receita: as duas formas, como o servidor (fase 108). */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[2] === 'documents'
      && seg[4] === 'file' && metodo === 'GET') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(404, 'Esta receita não foi encontrada, ou está fora do seu alcance.');
    }
    for (const lista of Object.values(aCasa.RECEITAS)) {
      const r: any = (lista as any[]).find((x) => x.id === seg[3]);
      if (!r) continue;
      return r.arquivo
        ? { arquivo: { nome: r.nomeDoArquivo || r.nome, tipo: r.mime ?? 'image/png',
                       conteudo: r.arquivo }, referencia: null, nome: r.nome }
        : { arquivo: null, referencia: r.referencia ?? null, nome: r.nome };
    }
    return new aCasa.Recusa(404, 'Esta receita não foi encontrada, ou está fora do seu alcance.');
  }

  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'documents') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Anexam e leem receita a Enfermagem, a equipe técnica e a '
        + 'coordenação.');
    }
    if (metodo === 'GET') return aCasa.RECEITAS[seg[2]] ?? [];
    const conteudo = String(b.conteudo ?? '').trim();
    if (!conteudo && !String(b.anexoRef ?? '').trim()) {
      return new aCasa.Recusa(400, 'Anexe a receita digitalizada, ou informe onde ela está no '
        + 'Drive da instituição. Uma das duas. A receita é o que autoriza a prescrição.');
    }
    if (b.tipo && !['receita', 'bula'].includes(String(b.tipo))) {
      return new aCasa.Recusa(400, 'O papel é receita ou bula.');
    }
    const idR = `rc${Date.now()}`;
    /*
     * E CAI NO PERFIL DA CRIANÇA (fase 125) — só quando há ARQUIVO.
     *
     * O servidor espelha em `document`, apontando para o mesmo objeto. Aqui o
     * espelho é um id: o que importa para a tela é que ele EXISTE, porque é o
     * que decide a frase que a Enfermagem lê. Um mock que devolvesse sempre
     * nulo ensaiaria uma tela que não existe (§6.14).
     */
    const espelho = conteudo ? `doc-espelho-${idR}` : null;
    aCasa.RECEITAS[seg[2]] = [
      { id: idR, nome: String(b.nome ?? 'Receita'), em: b.em ?? null,
        tipo: b.tipo === 'bula' ? 'bula' : 'receita',
        prescritor: b.prescritor ?? null, anexadoPor: aCasa.eu.fullName,
        anexadoEm: new Date().toISOString(),
        temArquivo: !!conteudo, nomeDoArquivo: conteudo ? String(b.nomeArquivo ?? '') : null,
        arquivo: conteudo || null, mime: conteudo ? 'image/png' : null,
        referencia: conteudo ? null : String(b.anexoRef ?? '').trim(),
        noDossie: espelho },
      ...(aCasa.RECEITAS[seg[2]] ?? []),
    ];
    return { id: idR, noDossie: espelho,
      aviso: espelho
        ? 'Guardado, e também no dossiê da criança — é o mesmo arquivo, não uma cópia.'
        : 'Guardado na prescrição. Como veio por referência, e não como arquivo, ele não '
          + 'entra no dossiê: uma linha na pasta que não abre não ajuda ninguém.' };
  }
  return SEGUE;
}
