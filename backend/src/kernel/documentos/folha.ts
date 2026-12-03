import { isoNaInstituicao } from '../common/tempo';
/**
 * A FOLHA — o que um documento do Rede Acolher é, antes de virar arquivo.
 *
 * Este arquivo NÃO IMPORTA NADA, de propósito, e é lido pelas duas pontas: o
 * servidor monta a folha e a transforma em .docx; a tela desenha a MESMA folha
 * na pré-visualização. É a garantia de que quem confere na tela confere o
 * documento que vai sair — e não uma segunda versão dele, que divergiria no
 * primeiro ajuste.
 *
 * Até 02/09/2026 a folha da ATA, da ocorrência, da saúde e dos combinados era
 * montada NO NAVEGADOR (`frontend/src/docx.ts`). Funcionava para o protótipo,
 * que roda sem servidor, mas deixava o sistema real sem resposta para a
 * pergunta que importa: **quem tirou este documento do sistema, e para quê?**
 * Arquivo gerado no navegador não passa por auditoria nenhuma.
 *
 * Três coisas que a folha sempre carrega, e nenhuma delas é enfeite:
 *
 *  * a PROCEDÊNCIA de cada seção. Quem lê precisa distinguir o que o sistema
 *    contou do que uma pessoa escreveu, sem ter que perguntar;
 *  * o campo que só uma pessoa preenche sai VISÍVEL como pendência. Espaço
 *    vazio que parece preenchido é pior do que espaço vazio;
 *  * a ressalva, quando o documento precisa dizer o que ele NÃO é.
 */

export interface LinhaIdentificacao {
  rotulo: string;
  valor: string;
}

export interface SecaoDaFolha {
  titulo: string;
  /** Parágrafos de corpo, justificados. */
  paragrafos?: string[];
  /** Lista com marcador. */
  itens?: string[];
  /** Quadro simples — usado na saúde, na grade e nas passagens. */
  tabela?: {
    cabecalho: string[];
    linhas: string[][];
    /**
     * Foto numa célula, na MESMA posição de `linhas` (fase 92, a portaria).
     * Quando há foto, ela ocupa a célula no lugar do texto; o texto continua
     * em `linhas` e é o que a tela mostra, porque a pré-visualização não
     * carrega imagem. Só o arquivo exportado leva a foto.
     */
    fotos?: (FotoNaCelula | null)[][];
  };
  /**
   * Imagens inteiras, uma abaixo da outra, com legenda (fase 161: a nota
   * fiscal digitalizada; 163: a internação). Só o arquivo exportado leva a
   * imagem — a tela mostra a legenda. PDF não entra como imagem: a legenda diz
   * que o arquivo está no sistema.
   */
  imagens?: {
    legenda: string; foto: FotoNaCelula | null;
    /** Por que a foto não está no papel (fase 237); sem ele, o papel diz que o arquivo está no registro. */
    semFoto?: string;
  }[];
  /**
   * Um gráfico de barras dos números da casa (fase 236). Sai no Word como quadro
   * de células pintadas, sem imagem: igual no servidor, no protótipo e no papel,
   * e com o número escrito ao lado de cada barra. Nunca põe criança contra
   * criança nem pessoa contra pessoa: é a casa, no período.
   */
  grafico?: { barras: { rotulo: string; valor: number }[] };
  /** Começa em página nova: a seção de anexos do relatório da internação. */
  quebraAntes?: boolean;
  /** Campo que só uma pessoa preenche: sai com a marca e o espaço em branco. */
  aPreencher?: string;
  /** De onde a informação veio. Sai em letra menor, abaixo da seção. */
  procedencia?: string;
}

export interface FotoNaCelula {
  /** image/jpeg ou image/png. WEBP não imprime no Word e sai como texto. */
  tipo: string;
  dados: Uint8Array;
}

export interface Folha {
  /** Página deitada — para quadro largo, como a folha da portaria. */
  paisagem?: boolean;
  /**
   * Capa institucional na primeira página (fase 165): o timbre grande,
   * centralizado, o nome da Fundação e da Rede Acolher, o título e a
   * identificação. O relatório da internação tem capa; a folha de serviço não.
   */
  capa?: boolean;
  /** Vira o título na primeira folha e a base do nome do arquivo. */
  titulo: string;
  subtitulo?: string;
  identificacao: LinhaIdentificacao[];
  secoes: SecaoDaFolha[];
  /** Rascunho recebe tarja na primeira folha: ninguém entrega sem saber. */
  rascunho?: boolean;
  geradoPor: string;
  cargo: string;
  /** Linha de assinatura no fim, com nome e cargo. */
  assinatura?: boolean;
  /** Frase final, quando o documento precisa dizer o que ele não é. */
  ressalva?: string;
}

/** Quem pediu a folha — vai para o rodapé e para a auditoria. */
export interface AutorDaFolha {
  nome: string;
  cargo: string;
}

/*
 * As duas formatações que toda folha usa.
 *
 * Ficam aqui, e não em `kernel/common/tempo.ts`, porque este arquivo é lido
 * também pelo navegador e não pode importar nada. E são sempre em
 * `America/Sao_Paulo`: um `new Date('2026-08-01')` cru é meia-noite em UTC, ou
 * seja, 31 de julho na casa — e o documento sairia com a data de ontem.
 */
export const FUSO = 'America/Sao_Paulo';

export function diaBR(iso: string | Date): string {
  const base = iso instanceof Date
    ? iso
    : new Date(isoNaInstituicao(String(iso).slice(0, 10)));
  return base.toLocaleDateString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: FUSO,
  });
}

export function hhmmBR(iso: string | Date): string {
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit', minute: '2-digit', timeZone: FUSO,
  });
}

/**
 * O nome do arquivo.
 *
 * Sem CPF, sem diagnóstico e sem conteúdo judicial — a regra 3 vale para o
 * nome do arquivo tanto quanto para o conteúdo, porque nome de arquivo aparece
 * em lista de downloads, em anexo de e-mail e na tela de quem está do lado.
 */
export function nomeDoArquivo(titulo: string): string {
  const limpo = titulo
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: FUSO });
  return `${limpo || 'documento'}-${hoje}.docx`;
}

/**
 * O cargo por extenso, para o rodapé e a linha de assinatura.
 *
 * O código do cargo é do banco; quem lê o documento lê o nome. Fica aqui
 * porque quatro partições geram documento e nenhuma pode importar a outra —
 * a alternativa seria a mesma tabela copiada quatro vezes, envelhecendo em
 * ritmos diferentes.
 */
export const CARGO_NO_DOCUMENTO: Record<string, string> = {
  gestor_geral: 'Gestor Geral',
  coordenador: 'Coordenação da unidade',
  equipe_tecnica: 'Equipe técnica',
  enfermagem: 'Enfermagem',
  lider_diurno: 'Líder Diurno',
  lider_noturno_geral: 'Líder Noturno Geral',
  educador: 'Educador social',
  cozinha: 'Cozinha',
  portaria: 'Portaria',
};

/** O código cru só aparece quando o cargo é desconhecido — e aí ele é a pista. */
export const cargoNoDocumento = (code: string): string => CARGO_NO_DOCUMENTO[code] ?? code;


/** As barras do gráfico no papel: vinte passos, cada um uma célula pintada (fase 236). */
export const PASSOS_DA_BARRA = 20;

/** Quantos passos esta barra pinta: o maior valor pinta todos, e valor acima de zero pinta ao menos um. */
export function passosDaBarra(valor: number, maximo: number): number {
  if (!(valor > 0) || !(maximo > 0)) return 0;
  return Math.max(1, Math.round((valor / maximo) * PASSOS_DA_BARRA));
}

/**
 * A planilha de uma folha (fase 236): cada quadro da folha, com o título da seção
 * em cima, em CSV do Excel em português (ponto e vírgula, aspas quando precisa e a
 * marca do UTF-8 no começo, para o acento abrir certo). Os gráficos entram como
 * quadro de rótulo e número. Sem fórmula: célula que começa com =, +, - ou @ ganha
 * um apóstrofo, para o Excel não executar nada.
 */
export function planilhaDaFolha(f: Folha): string {
  const celula = (v: string | number) => {
    let t = String(v ?? '');
    if (/^[=+\-@]/.test(t)) t = `'${t}`;
    return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const linha = (l: (string | number)[]) => l.map(celula).join(';');
  const saida: string[] = [linha([f.titulo]), ...(f.subtitulo ? [linha([f.subtitulo])] : [])];
  for (const i of f.identificacao) saida.push(linha([i.rotulo, i.valor]));
  for (const s of f.secoes) {
    if (s.tabela?.linhas.length) {
      saida.push('', linha([s.titulo]), linha(s.tabela.cabecalho), ...s.tabela.linhas.map(linha));
    }
    if (s.grafico?.barras.length) {
      saida.push('', linha([s.titulo]), ...s.grafico.barras.map((b) => linha([b.rotulo, b.valor])));
    }
  }
  if (f.ressalva) saida.push('', linha([f.ressalva]));
  return `\uFEFF${saida.join('\r\n')}\r\n`;
}

/** O nome da planilha: o mesmo do documento, com a extensão dela. */
export const nomeDaPlanilha = (titulo: string) => nomeDoArquivo(titulo).replace(/\.docx$/, '.csv');

/**
 * A largura e a altura de um PNG ou JPEG, lidas do cabeçalho — o Word precisa
 * do tamanho para não deformar a imagem, e não há biblioteca de imagem aqui.
 * Mora aqui, e não no serviço, porque o Word do protótipo também a usa (05/11).
 */
/**
 * A IMAGEM GRANDE DEMAIS (fase 347): um PNG de 200 KB pode ter 8000 por 8000 px, e desenhá-lo pede
 * mais de meio gigabyte de memória. O tamanho do arquivo não diz isso; o cabeçalho diz. Acima de
 * 10 mil px de lado ou de 50 milhões de px, a imagem não entra nem é desenhada. A foto do celular
 * já sai reduzida do aparelho (fase 175), e a de 50 MP tem 8160 por 6120.
 */
export const LADO_MAXIMO_DA_IMAGEM = 10_000;
export const PIXELS_MAXIMOS_DA_IMAGEM = 50_000_000;
export function imagemGrandeDemais(b: Uint8Array): boolean {
  const m = dimensoesDaImagem(b);
  return !!m && (m.largura > LADO_MAXIMO_DA_IMAGEM || m.altura > LADO_MAXIMO_DA_IMAGEM
    || m.largura * m.altura > PIXELS_MAXIMOS_DA_IMAGEM);
}

export function dimensoesDaImagem(b: Uint8Array): { largura: number; altura: number } | null {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { largura: v.getUint32(16), altura: v.getUint32(20) };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marca = b[i + 1];
      /* Depois do SOS só vem a imagem comprimida: o tamanho já teria aparecido. */
      if (marca === 0xda || marca === 0xd9) return null;
      if (marca === 0xff) { i++; continue; }
      const tam = (b[i + 2] << 8) + b[i + 3];
      /* SOF0..SOF15, menos DHT (C4), JPG (C8) e DAC (CC). */
      if (marca >= 0xc0 && marca <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marca)) {
        return { altura: (b[i + 5] << 8) + b[i + 6], largura: (b[i + 7] << 8) + b[i + 8] };
      }
      i += 2 + tam;
    }
  }
  return null;
}
