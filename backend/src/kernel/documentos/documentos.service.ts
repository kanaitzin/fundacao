import { Inject, Injectable, BadRequestException } from '@nestjs/common';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { larguraDasColunas, pdfDaFolha, type MaosDoPdf } from './pdf-da-folha';
import { xlsxDaFolha } from './xlsx-da-folha';
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Header, Footer, ImageRun, PageNumber, PageOrientation, BorderStyle, Table, TableRow, TableCell,
    WidthType, PageBreak, LineRuleType, TableLayoutType,
} from 'docx';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedUser } from '../contracts';
import {
  Folha, PASSOS_DA_BARRA, dimensoesDaImagem, imagemGrandeDemais, SecaoDaFolha, diaBR, nomeDaPlanilha, nomeDoArquivo, passosDaBarra, planilhaDaFolha,
} from './folha';

/**
 * A FOLHA VIRANDO ARQUIVO — no servidor, e não no navegador.
 *
 * Mora no kernel porque quatro partições precisam dele (shifts, incidents,
 * nursing/medications, alignments) e **partição não importa partição**. Cada
 * uma monta a folha do documento que é dela; quem sabe transformar folha em
 * .docx com o timbre da Fundação é este serviço, uma vez só.
 *
 * Sai em Word, e não em PDF, por uso e não por tecnologia: quem assina precisa
 * poder mexer. Um PDF fechado empurraria a equipe a refazer o documento no
 * Word da máquina dela, e aí o que vai ao Juízo deixa de ter relação com o que
 * está no sistema. A conversão para PDF é da pessoa, na hora de enviar.
 *
 * **Toda exportação é registrada antes de o arquivo existir.** Era exatamente
 * isto que faltava enquanto o documento era montado no navegador: o arquivo
 * saía do sistema e ninguém conseguia responder, meses depois, quem o tirou e
 * para quê. Aqui a finalidade é obrigatória, e a auditoria guarda o nome de
 * quem pediu, o documento e a finalidade — nunca o conteúdo.
 */

const AZUL = '1F3864';
/* As células do gráfico sem linha: a barra é a cor, e a grade por cima a picotaria. */
const SEM_BORDA = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};
const CINZA = '595959';
/* O ACABAMENTO DO PAPEL (fase 314), dentro da ABNT. O TEXTO do corpo é todo preto
   (NBR 14724: cor só em ilustração) e as seções são numeradas (NBR 6024), como no
   protótipo, que é a folha que a Fundação aprovou. A cor fica no que é desenho: o
   timbre, o fio embaixo do título de cada seção, o fundo do cabeçalho dos quadros
   e as barras do gráfico. O protótipo usa as mesmas (`frontend/src/docx.ts`): quem
   confere um, confere o outro. */
const FIO = 'B8C4D6';
const FUNDO_DO_CABECALHO = 'DCE6F2';
const FUNDO_DO_ROTULO = 'EEF3F9';
const FIO_DO_QUADRO = { style: BorderStyle.SINGLE, size: 4, color: FIO };
const BORDAS_DO_QUADRO = {
  top: FIO_DO_QUADRO, bottom: FIO_DO_QUADRO, left: FIO_DO_QUADRO, right: FIO_DO_QUADRO,
  insideHorizontal: FIO_DO_QUADRO, insideVertical: FIO_DO_QUADRO,
};

/*
 * O PADRÃO DO PAPEL (fase 165). O pedido de 25/09 descreve o documento
 * institucional: A4, margem de 3 cm no topo e à esquerda e de 2 cm embaixo e à
 * direita, Arial 12, texto justificado, entrelinha de 1,5. O protótipo já saía
 * no padrão da ABNT; o servidor saía em Calibri 11 com margens de 1,9 cm, e a
 * folha que o Marcelo aprovou não era a que o sistema de verdade entregava.
 */
const FONTE = 'Arial';
const CORPO = 24;         // 12 pt, em meios-pontos
const MENOR = 20;         // 10 pt: tabela, identificação
const NOTA = 18;          // 9 pt: legenda, procedência, ressalva
const ENTRELINHA = 360;   // 1,5
const CM = 567;           // um centímetro, em twips
const A4 = { width: 11906, height: 16838 };

@Injectable()
export class DocumentosService {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  /** O timbre vive no repositório; sem ele o documento sai mesmo assim. */
  private timbre(): Buffer | null {
    const caminho = process.env.TIMBRE_PATH ?? join(process.cwd(), 'assets', 'timbre.png');
    return existsSync(caminho) ? readFileSync(caminho) : null;
  }

  /**
   * Gera o arquivo e REGISTRA a saída.
   *
   * `finalidade` é obrigatória e curta demais é recusada: "relatório" não
   * responde nada a quem for apurar de onde saiu uma cópia.
   */
  async exportar(user: AuthenticatedUser, folha: Folha, ctx: {
    entidade: string; entidadeId?: string; houseId?: string | null; finalidade: string;
  }): Promise<{ nomeArquivo: string; conteudoBase64: string; aviso: string }> {
    const finalidade = (ctx.finalidade ?? '').trim();
    if (finalidade.length < 10) {
      throw new BadRequestException('Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }

    /* Registrar ANTES de gerar. Se a geração falhar, fica o registro de uma
     * tentativa — que é informação. A ordem inversa perderia a saída que deu
     * certo e o processo morreu antes de auditar. */
    await this.audit.log({
      action: 'documento.export',
      actorId: user.id,
      institutionId: user.institutionId,
      houseId: ctx.houseId ?? null,
      entity: ctx.entidade,
      entityId: ctx.entidadeId,
      purpose: finalidade,
      // Metadado, nunca conteúdo (§20): o título já diz o bastante.
      detail: { titulo: folha.titulo, secoes: folha.secoes.length, formato: 'docx' },
    });

    const arquivo = await this.gerar(folha);
    return {
      nomeArquivo: nomeDoArquivo(folha.titulo),
      conteudoBase64: arquivo.toString('base64'),
      aviso: folha.rascunho
        ? 'Documento gerado em Word, marcado como RASCUNHO na primeira página. '
          + 'Exportação registrada com o seu nome, a finalidade e o horário.'
        : 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, '
          + 'a finalidade e o horário. Converta para PDF na hora de enviar.',
    };
  }

  /**
   * A planilha da mesma folha (fase 236), com o mesmo registro do Word: quem, para
   * quê e quando. Leva os quadros e os gráficos, em CSV do Excel em português.
   */
  async exportarPlanilha(user: AuthenticatedUser, folha: Folha, ctx: {
    entidade: string; entidadeId?: string; houseId?: string | null; finalidade: string;
  }): Promise<{ nomeArquivo: string; conteudoBase64: string; tipo: string; aviso: string }> {
    const finalidade = (ctx.finalidade ?? '').trim();
    if (finalidade.length < 10) {
      throw new BadRequestException('Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    await this.audit.log({
      action: 'documento.export', actorId: user.id, institutionId: user.institutionId,
      houseId: ctx.houseId ?? null, entity: ctx.entidade, entityId: ctx.entidadeId, purpose: finalidade,
      detail: { titulo: folha.titulo, secoes: folha.secoes.length, formato: 'csv' },
    });
    return {
      nomeArquivo: nomeDaPlanilha(folha.titulo),
      conteudoBase64: Buffer.from(planilhaDaFolha(folha), 'utf8').toString('base64'),
      tipo: 'text/csv',
      aviso: 'Planilha gerada, para abrir no Excel. Exportação registrada com o seu nome, a finalidade e o horário.',
    };
  }

  /**
   * A MESMA FOLHA EM WORD, PDF OU EXCEL (fase 344; pedido do dono em 02/12: *baixar em Excel
   * planilha, em PDF ou Word, tudo timbrado como Pão*), com o mesmo registro de saída: quem, para
   * quê, quando e em que formato.
   */
  async exportarComo(user: AuthenticatedUser, folha: Folha, ctx: {
    entidade: string; entidadeId?: string; houseId?: string | null; finalidade: string;
  }, formato: 'docx' | 'pdf' | 'xlsx'): Promise<{ nomeArquivo: string; conteudoBase64: string; tipo: string; aviso: string }> {
    if (formato === 'docx') {
      const r = await this.exportar(user, folha, ctx);
      return { ...r, tipo: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
    }
    const finalidade = (ctx.finalidade ?? '').trim();
    if (finalidade.length < 10) {
      throw new BadRequestException('Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    await this.audit.log({
      action: 'documento.export', actorId: user.id, institutionId: user.institutionId,
      houseId: ctx.houseId ?? null, entity: ctx.entidade, entityId: ctx.entidadeId, purpose: finalidade,
      detail: { titulo: folha.titulo, secoes: folha.secoes.length, formato },
    });
    const timbre = this.timbre();
    const quando = `${diaBR(new Date())} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}`;
    const base = nomeDoArquivo(folha.titulo).replace(/\.docx$/, '');
    if (formato === 'pdf') {
      const pdf = await pdfDaFolha(folha, timbre ? new Uint8Array(timbre) : null, quando, MAOS_DO_SERVIDOR);
      return { nomeArquivo: `${base}.pdf`, conteudoBase64: Buffer.from(pdf).toString('base64'), tipo: 'application/pdf',
        aviso: 'Documento gerado em PDF, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' };
    }
    const xlsx = xlsxDaFolha(folha, timbre ? new Uint8Array(timbre) : null, quando);
    return { nomeArquivo: `${base}.xlsx`, conteudoBase64: Buffer.from(xlsx).toString('base64'),
      tipo: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      aviso: 'Planilha gerada para o Excel, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' };
  }

  /** A folha virando .docx. Sem efeito nenhum: não lê banco, não registra. */
  async gerar(f: Folha): Promise<Buffer> {
    const img = this.timbre();

    const cabecalho = new Header({
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: img
            ? [new ImageRun({ type: 'png', data: img, transformation: { width: 70, height: 70 } })]
            : [],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({
            text: 'FUNDAÇÃO O PÃO DOS POBRES DE SANTO ANTÔNIO',
            bold: true, size: 24, color: AZUL,
          })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 120 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: AZUL, space: 6 } },
          children: [new TextRun({
            text: 'Programa de Acolhimento Institucional · Rede Acolher', size: 20, color: CINZA,
          })],
        }),
      ],
    });

    const rodape = new Footer({
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF', space: 6 } },
          children: [new TextRun({
            // Documento que circula sozinho continua dizendo de onde veio.
            text: `Documento gerado pelo Rede Acolher em ${diaBR(new Date())} por ${f.geradoPor}.`,
            size: 16, color: CINZA,
          })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({
            children: ['Página ', PageNumber.CURRENT, ' de ', PageNumber.TOTAL_PAGES],
            size: 16, color: CINZA,
          })],
        }),
      ],
    });

    const filhos: (Paragraph | Table)[] = [];

    if (f.rascunho) {
      // Antes do título, porque é a primeira coisa que precisa ser lida.
      filhos.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        shading: { fill: 'FFF2CC' },
        children: [new TextRun({
          text: 'RASCUNHO. Este documento ainda não foi aprovado e não deve ser entregue.',
          bold: true, color: '7F6000', size: 20,
        })],
      }));
    }

        if (f.capa) filhos.push(...this.capa(f, img));

    filhos.push(new Paragraph({
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: f.subtitulo ? 60 : 200 },
      children: [new TextRun({ text: f.titulo.toUpperCase(), bold: true, size: CORPO, color: '000000' })],
    }));
    if (f.subtitulo) {
      filhos.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [new TextRun({ text: f.subtitulo, size: CORPO })],
      }));
    }

    // Bloco de identificação, em quadro, porque é o que se confere primeiro.
    if (f.identificacao.length) {
      filhos.push(this.tituloDaSecao(1, 'Identificação', false));
      filhos.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: BORDAS_DO_QUADRO,
        rows: f.identificacao.map((l) => new TableRow({
          children: [
            new TableCell({
              width: { size: 28, type: WidthType.PERCENTAGE },
              shading: { fill: FUNDO_DO_ROTULO },
              children: [new Paragraph({ children: [new TextRun({ text: l.rotulo, bold: true, size: MENOR })] })],
            }),
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: l.valor, size: MENOR })] })],
            }),
          ],
        })),
      }));
      filhos.push(new Paragraph({ text: '', spacing: { after: 200 } }));
    }

    /* A numeração progressiva (NBR 6024): a identificação é a seção 1, quando existe. */
    const primeira = f.identificacao.length ? 2 : 1;
    f.secoes.forEach((s, i) => filhos.push(...this.secao(s, primeira + i, !!f.paisagem)));

    if (f.ressalva) {
      filhos.push(new Paragraph({
        spacing: { before: 300, after: 120 },
        shading: { fill: 'F7F7F7' },
                alignment: AlignmentType.JUSTIFIED,
        children: [new TextRun({ text: f.ressalva, italics: true, size: NOTA, color: CINZA })],
      }));
    }

    if (f.assinatura) {
      filhos.push(new Paragraph({
        alignment: AlignmentType.CENTER, spacing: { before: 600 },
        children: [new TextRun({ text: '_________________________________________', size: 22 })],
      }));
      filhos.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: f.geradoPor, size: 20 })],
      }));
      filhos.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: f.cargo, size: 18, color: CINZA })],
      }));
    }

    const doc = new Document({
      creator: 'Rede Acolher',
      title: f.titulo,
            styles: { default: { document: {
        run: { font: FONTE, size: CORPO },
        /* O tipo da entrelinha vai escrito: sem ele, o LibreOffice lê 360 como
           altura EXATA de linha e corta toda imagem numa faixa fina (achado de
           22/10, na nota fiscal e no raio-x da internação). */
        paragraph: { spacing: { line: ENTRELINHA, lineRule: LineRuleType.AUTO } },
      } } },
      sections: [{
        properties: {
          /* Na capa não vai cabeçalho: o timbre já está nela, grande. */
          titlePage: !!f.capa,
          page: {
            size: f.paisagem ? { ...A4, orientation: PageOrientation.LANDSCAPE } : A4,
            margin: { top: 3 * CM, left: 3 * CM, bottom: 2 * CM, right: 2 * CM },
          },
        },
        headers: { default: cabecalho, ...(f.capa ? { first: new Header({ children: [] }) } : {}) },
        footers: { default: rodape },
        children: filhos,
      }],
    });

    return Packer.toBuffer(doc);
  }

    /**
   * A CAPA (fase 165): o timbre centralizado e grande, a Fundação e a Rede
   * Acolher, o título e a identificação em linhas centralizadas. Termina em
   * quebra de página, e o corpo recomeça pelo título, como num relatório
   * impresso.
   */
  private capa(f: Folha, img: Buffer | null): Paragraph[] {
    const centro = (text: string, o: { size?: number; bold?: boolean; color?: string; after?: number } = {}) =>
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: o.after ?? 80 },
        children: [new TextRun({ text, size: o.size ?? CORPO, bold: o.bold, color: o.color })],
      });
    return [
      new Paragraph({ text: '', spacing: { before: 1200 } }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 300 },
        children: img
          ? [new ImageRun({ type: 'png', data: img, transformation: { width: 150, height: 150 } })]
          : [],
      }),
      centro('FUNDAÇÃO O PÃO DOS POBRES DE SANTO ANTÔNIO', { bold: true, color: AZUL }),
      centro('Programa de Acolhimento Institucional', { size: MENOR, color: CINZA }),
      centro('Rede Acolher', { size: MENOR, color: CINZA, after: 1600 }),
      centro(f.titulo.toUpperCase(), { size: 28, bold: true, after: 200 }),
      ...(f.subtitulo ? [centro(f.subtitulo, { color: CINZA, after: 600 })] : []),
      ...f.identificacao.map((l) => centro(`${l.rotulo}: ${l.valor}`, { size: MENOR })),
      new Paragraph({ children: [new PageBreak()] }),
    ];
  }

  /** O título de uma seção: número, nome em caixa alta, preto, com o fio embaixo. */
  private tituloDaSecao(n: number, titulo: string, quebraAntes: boolean): Paragraph {
    return new Paragraph({
      heading: HeadingLevel.HEADING_2,
      pageBreakBefore: quebraAntes,
      keepNext: true,
      spacing: { before: 240, after: 100 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: FIO, space: 2 } },
      /* A caixa alta é formatação (`allCaps`), e não texto trocado: quem procura o
         título no arquivo continua achando como ele foi escrito. */
      children: [new TextRun({ text: `${n}  ${titulo}`, bold: true, size: CORPO, color: '000000', allCaps: true })],
    });
  }

  private secao(s: SecaoDaFolha, n: number, paisagem = false): (Paragraph | Table)[] {
    const saida: (Paragraph | Table)[] = [this.tituloDaSecao(n, s.titulo, !!s.quebraAntes)];

    for (const p of s.paragrafos ?? []) {
      /* Justificado e com entrelinha: o documento é lido no papel, às vezes em
       * voz alta numa audiência, e às vezes por quem já leu outros vinte
       * naquele dia. */
      saida.push(new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
                spacing: { after: 60, line: ENTRELINHA, lineRule: LineRuleType.AUTO },
        children: [new TextRun({ text: p, size: CORPO })],
      }));
    }

    for (const i of s.itens ?? []) {
      saida.push(new Paragraph({
        bullet: { level: 0 },
        spacing: { after: 40 },
                alignment: AlignmentType.JUSTIFIED,
        children: [new TextRun({ text: i, size: CORPO })],
      }));
    }

    /* Tabela sem linha nenhuma deixava o título solto no papel, e quem recebe
       não sabe se faltou o dado ou a página (achado de 22/10, nas notas). */
    if (s.tabela && !s.tabela.linhas.length && !(s.paragrafos ?? []).length && !(s.itens ?? []).length) {
      saida.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: 'Sem registro.', size: CORPO })] }));
    }

    if (s.tabela && s.tabela.linhas.length) {
      /* A largura de cada coluna pelo texto, como no PDF (fase 344): com as colunas iguais, o Word
         partia a data, o valor e a palavra no meio. O quadro com foto 3×4 segue com as colunas iguais. */
      const larguras = s.tabela.fotos?.length ? null
        : larguraDasColunas(s.tabela.cabecalho, s.tabela.linhas, paisagem ? 700 : 453.5, 9, 3.5).map((x) => Math.floor(x * 20));
      saida.push(new Table({
        /* A margem da célula é a do PDF (3 pt): com a do Word (5,4 pt), a conta não fechava. */
        ...(larguras
          ? { width: { size: larguras.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: larguras, layout: TableLayoutType.FIXED,
              margins: { left: 60, right: 60, marginUnitType: WidthType.DXA } }
          : { width: { size: 100, type: WidthType.PERCENTAGE } }),
        borders: BORDAS_DO_QUADRO,
        rows: [
          new TableRow({
            tableHeader: true,
            children: s.tabela.cabecalho.map((c, k) => new TableCell({
              ...(larguras ? { width: { size: larguras[k], type: WidthType.DXA } } : {}),
              shading: { fill: FUNDO_DO_CABECALHO },
              children: [new Paragraph({ children: [new TextRun({ text: c, bold: true, size: 18 })] })],
            })),
          }),
          ...s.tabela.linhas.map((l, i) => new TableRow({
            cantSplit: true,
            children: l.map((v, j) => {
              const foto = s.tabela!.fotos?.[i]?.[j] ?? null;
              /*
               * A foto entra no tamanho de um 3×4 impresso (cerca de 2,6 × 3,5
               * cm). WEBP o Word não abre: sai o texto da célula, e a pessoa
               * vê a foto no sistema.
               */
              const tipo = foto?.tipo === 'image/jpeg' ? 'jpg' : foto?.tipo === 'image/png' ? 'png' : null;
              return new TableCell({
                ...(larguras ? { width: { size: larguras[j], type: WidthType.DXA } } : {}),
                children: [new Paragraph({
                  children: foto && tipo
                    ? [new ImageRun({ type: tipo, data: foto.dados, transformation: { width: 75, height: 100 } })]
                    : [new TextRun({ text: v, size: 18 })],
                })],
              });
            }),
          })),
        ],
      }));
      saida.push(new Paragraph({ text: '', spacing: { after: 120 } }));
    }

    /* O GRÁFICO (fase 236): um quadro de células pintadas, com o rótulo à esquerda e
       o número à direita. Sem imagem: sai nítido em qualquer impressora, e o número
       escrito é o que vale; a barra só ajuda a ver. */
    if (s.grafico?.barras.length) {
      const maximo = Math.max(...s.grafico.barras.map((b) => b.valor), 0);
      /* Largura fixa, em vinte avos de ponto: em porcentagem o LibreOffice espremia o
         rótulo numa coluna de três letras (achado na 236, abrindo o Word). Cabe na
         página em pé (16 cm) e sobra na deitada. */
      const ROTULO = 3100, PASSO = 250, VALOR = 970;
      const vazia = (largura: number, fill?: string) => new TableCell({
        width: { size: largura, type: WidthType.DXA },
        shading: fill ? { fill } : undefined,
        borders: SEM_BORDA,
        children: [new Paragraph({ children: [new TextRun({ text: '', size: 14 })] })],
      });
      saida.push(new Table({
        width: { size: ROTULO + PASSO * PASSOS_DA_BARRA + VALOR, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [ROTULO, ...Array.from({ length: PASSOS_DA_BARRA }, () => PASSO), VALOR],
        rows: s.grafico.barras.map((b) => {
          const pintados = passosDaBarra(b.valor, maximo);
          return new TableRow({
            cantSplit: true,
            children: [
              new TableCell({ width: { size: ROTULO, type: WidthType.DXA }, borders: SEM_BORDA,
                children: [new Paragraph({ children: [new TextRun({ text: b.rotulo, size: 18 })] })] }),
              ...Array.from({ length: PASSOS_DA_BARRA }, (_, k) => vazia(PASSO, k < pintados ? AZUL : undefined)),
              new TableCell({ width: { size: VALOR, type: WidthType.DXA }, borders: SEM_BORDA,
                children: [new Paragraph({ alignment: AlignmentType.RIGHT,
                  children: [new TextRun({ text: String(b.valor), size: 18, bold: true })] })] }),
            ],
          });
        }),
      }));
      saida.push(new Paragraph({ text: '', spacing: { after: 120 } }));
    }

    for (const im of s.imagens ?? []) {
      const tipo = im.foto?.tipo === 'image/jpeg' ? 'jpg' : im.foto?.tipo === 'image/png' ? 'png' : null;
      const medida = im.foto && tipo ? dimensoesDaImagem(im.foto.dados) : null;
      if (im.foto && tipo && medida) {
        /* Cabe na largura útil da página (cerca de 16 cm) sem deformar: a nota
           fiscal torta ou esticada não se lê, e é para ser lida. */
        const escala = Math.min(1, 560 / medida.largura, 720 / medida.altura);
        saida.push(new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new ImageRun({ type: tipo, data: im.foto.dados, transformation: {
            width: Math.round(medida.largura * escala), height: Math.round(medida.altura * escala) } })],
        }));
      }
      saida.push(new Paragraph({
        spacing: { after: 200 },
        children: [new TextRun({ text: medida ? im.legenda
          : im.semFoto ? `${im.legenda}. ${im.semFoto}.`
          : `${im.legenda}. Documento em PDF ou outro formato, disponível no registro eletrônico.`,
          size: 18, italics: true })],
      }));
    }

    if (s.aPreencher) {
      /* O vazio precisa PARECER vazio. Um campo em branco que passa
       * despercebido vira documento entregue pela metade. */
      saida.push(new Paragraph({
        spacing: { after: 120 },
        shading: { fill: 'F7F7F7' },
        border: { left: { style: BorderStyle.SINGLE, size: 12, color: 'BFBFBF', space: 8 } },
        children: [new TextRun({
          text: `A preencher: ${s.aPreencher}.`,
          italics: true, size: 20, color: '808080',
        })],
      }));
      for (let i = 0; i < 3; i++) saida.push(new Paragraph({ text: '' }));
    }

    if (s.procedencia) {
      saida.push(new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({
          text: `Procedência: ${s.procedencia}`, italics: true, size: 16, color: CINZA,
        })],
      }));
    }

    return saida;
  }
}

/* A medida da imagem mora na folha (`folha.ts`), que o protótipo também lê (05/11). */
export { dimensoesDaImagem };

/** O PDF no servidor: a imagem que não é JPEG passa pelo canvas, com o fundo branco, e a página vai comprimida. */
const MAOS_DO_SERVIDOR: MaosDoPdf = {
  comprimir: (b) => new Uint8Array(deflateSync(b)),
  paraJpeg: async (_tipo, dados) => {
    if (imagemGrandeDemais(dados)) throw new Error('imagem_grande_demais');
    const img = await loadImage(Buffer.from(dados));
    const c = createCanvas(img.width, img.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, img.width, img.height);
    ctx.drawImage(img, 0, 0);
    return { jpeg: new Uint8Array(await c.encode('jpeg', 88)), largura: img.width, altura: img.height };
  },
};
