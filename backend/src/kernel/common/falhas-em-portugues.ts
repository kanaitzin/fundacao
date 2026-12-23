import {
  ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { caminhoParaOLog, mensagemParaOLog } from './sem-conteudo-no-log';

/**
 * O QUE A PESSOA LÊ QUANDO O SISTEMA FALHA.
 *
 * Sem este filtro, uma falha não prevista chega à tela como
 * **"Internal server error"** — em inglês, sem pista nenhuma. Foi o que
 * aconteceu ao abrir uma internação para uma criança que não existe: violação
 * de chave estrangeira, 500, e a educadora às onze da noite lendo uma frase
 * que não é dela e não diz o que fazer.
 *
 * E o oposto é pior: repassar a mensagem do Postgres. `new row violates
 * row-level security policy for table "life_milestone"` conta a quem está do
 * outro lado o nome da tabela, a existência da política e a forma do banco —
 * e ainda assim não ajuda ninguém.
 *
 * A regra é uma só: **o detalhe técnico vai para o log, com o caminho e o
 * usuário; a pessoa recebe uma frase em português que diz o que aconteceu e,
 * quando dá, o que fazer.**
 *
 * Este filtro é a última linha. O certo continua sendo cada serviço tratar o
 * erro que ele sabe que pode acontecer, com uma frase que conhece o contexto —
 * "esta criança já tem uma internação aberta" é melhor do que qualquer coisa
 * que se possa escrever aqui. O filtro existe para o que ninguém previu.
 */
const FORMATO = 'Um dos campos veio num formato que o sistema não reconhece: uma data, '
  + 'uma hora, um número ou um item da lista. Confira o que foi preenchido e tente de novo.';

/** A espera que acabou (fase 219): limite de tempo, linha travada, gravações cruzadas. */
const ESPERA = 'O sistema demorou para responder e o que você fez NÃO foi salvo. Espere um '
  + 'instante e tente de novo.';

/**
 * Os códigos do Postgres que a gente sabe traduzir.
 *
 * A tradução é por CLASSE de erro, e não por tabela: uma frase por tabela
 * envelheceria com o esquema, e uma frase por código diz a coisa certa em
 * qualquer lugar.
 */
const PORTUGUES: Record<string, { status: number; frase: string }> = {
  // Chave estrangeira: apontaram para uma coisa que não existe.
  '23503': {
    status: HttpStatus.BAD_REQUEST,
    frase: 'Um dos itens indicados não existe mais, ou foi digitado errado. Recarregue a '
      + 'tela e tente de novo.',
  },
  // Unicidade: já existe.
  '23505': {
    status: HttpStatus.BAD_REQUEST,
    frase: 'Isto já está registrado. Recarregue a tela: provavelmente alguém registrou '
      + 'antes de você, ou o toque foi contado duas vezes.',
  },
  // Restrição de conferência: o dado não cabe na regra.
  '23514': {
    status: HttpStatus.BAD_REQUEST,
    frase: 'Alguma informação não está no formato que o sistema aceita. Confira os '
      + 'campos preenchidos.',
  },
  // Campo obrigatório vazio.
  '23502': {
    status: HttpStatus.BAD_REQUEST,
    frase: 'Falta preencher um campo obrigatório.',
  },
  /*
   * O FORMATO QUE O BANCO NÃO RECONHECE (fase 155): um identificador que não
   * é identificador, uma data que não é data, uma hora, um número. Medido em
   * 25/09 passando corpo vazio e corpo com lixo por TODA rota de escrita: 28
   * das 174 respondiam 500 em 35 casos, e 29 deles eram esta classe. Era a
   * frase "alguma coisa falhou aqui dentro" para quem só preencheu um campo
   * errado — e isso é culpa do campo, não do sistema.
   */
  '22P02': { status: HttpStatus.BAD_REQUEST, frase: FORMATO },
  '22007': { status: HttpStatus.BAD_REQUEST, frase: FORMATO },
  '22008': { status: HttpStatus.BAD_REQUEST, frase: FORMATO },
  '22003': { status: HttpStatus.BAD_REQUEST, frase: FORMATO },
  /*
   * `no_data_found` — as funções do banco o usam para "não existe": o
   * compromisso, a dose, a saída, a escala. É a regra 8: fora do alcance
   * responde igual a inexistente.
   */
  'P0002': {
    status: HttpStatus.NOT_FOUND,
    frase: 'Não encontrado, ou fora do seu alcance. Recarregue a tela e tente de novo.',
  },
  /*
   * A ESPERA QUE ACABOU (fase 219): a consulta passou do limite, a linha
   * estava travada por outra pessoa, duas gravações se cruzaram. Nada foi
   * salvo, e tentar de novo costuma resolver.
   */
  '57014': { status: HttpStatus.SERVICE_UNAVAILABLE, frase: ESPERA },
  '55P03': { status: HttpStatus.SERVICE_UNAVAILABLE, frase: ESPERA },
  '40001': { status: HttpStatus.SERVICE_UNAVAILABLE, frase: ESPERA },
  '40P01': { status: HttpStatus.SERVICE_UNAVAILABLE, frase: ESPERA },
  '25P03': { status: HttpStatus.SERVICE_UNAVAILABLE, frase: ESPERA },
  // RLS: fora do alcance. Nunca dizer QUAL tabela.
  '42501': {
    status: HttpStatus.FORBIDDEN,
    frase: 'Isto está fora do seu alcance. Se você precisa deste acesso para o seu '
      + 'trabalho, fale com a coordenação.',
  },
};

/** A frase e o status de uma falha que o sistema conhece; nada, se ninguém a previu. */
function conhecida(erro: unknown): { status: number; frase: string } | undefined {
  const e = erro as { code?: string; message?: string };
  /* Todas as conexões ocupadas: o `pg` não dá código, só a frase. */
  if (/timeout exceeded when trying to connect/i.test(String(e?.message ?? ''))) {
    return { status: HttpStatus.SERVICE_UNAVAILABLE, frase: ESPERA };
  }
  return PORTUGUES[String(e?.code ?? '')];
}

/**
 * O QUE A FILA DIZ DE CADA REGISTRO (fase 404). Ela responde por item, e não por pedido, e por
 * isso o filtro não a alcança: a mensagem crua do banco voltava ao aparelho. `passageira` é a
 * falha do momento (o banco ocupado): o registro continua na fila e tenta de novo.
 */
export function falhaDoItem(erro: unknown): { frase: string; passageira: boolean } {
  if (erro instanceof HttpException) {
    const corpo = erro.getResponse();
    const m = typeof corpo === 'string' ? corpo : (corpo as { message?: unknown })?.message;
    const frase = Array.isArray(m) ? m.join(' ') : String(m ?? '');
    return { frase: !frase || emIngles(m) ? fraseDoStatus(erro.getStatus()) : frase, passageira: erro.getStatus() === 503 };
  }
  const c = conhecida(erro);
  if (c) return { frase: c.frase, passageira: c.status === HttpStatus.SERVICE_UNAVAILABLE };
  const codigo = String((erro as { code?: string })?.code ?? '');
  /* 08, 53 e 57: conexão perdida, banco cheio ou reiniciando. */
  const passageira = /^(08|53|57)/.test(codigo) || /ECONN|EPIPE|Connection terminated/i.test(`${codigo} ${(erro as Error)?.message ?? ''}`);
  return { frase: passageira ? ESPERA : 'O sistema não conseguiu gravar este registro.', passageira };
}

/*
 * REGISTRADO NO `AppModule`, e não só no `main.ts` (fase 155). Enquanto morava
 * no `main.ts`, as suítes — que montam o app pelo módulo — rodavam SEM ele: a
 * suíte testava um servidor e a produção servia outro.
 */
@Catch()
export class FalhasEmPortugues implements ExceptionFilter {
  private readonly log = new Logger('Falha');

  catch(erro: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    /* Recusa que o próprio serviço escreveu passa intacta: ela conhece o
     * contexto, e nada aqui vai escrever uma frase melhor. */
    if (erro instanceof HttpException) {
      const corpo = erro.getResponse();
      const status = erro.getStatus();
      const mensagem = typeof corpo === 'string' ? corpo : (corpo as { message?: unknown })?.message;
      /*
       * AS FRASES QUE O NEST ESCREVE EM INGLÊS (fase 173). As recusas dos
       * serviços são nossas e passam intactas; mas o `ParseUUIDPipe`, a rota
       * inexistente e a guarda padrão respondem em inglês, e o ensaio contra o
       * servidor viu a tela dos acompanhamentos receber "The value passed as
       * UUID is not a string". A tela esconde frase em inglês atrás de uma
       * genérica; aqui ela vira uma frase em português que diz o que houve.
       */
      if (emIngles(mensagem)) {
        res.status(status).json({ statusCode: status, message: fraseDoStatus(status) });
        return;
      }
      res.status(status).json(
        typeof corpo === 'string' ? { statusCode: status, message: corpo } : corpo);
      return;
    }

    /*
     * O CORPO GRANDE DEMAIS (fase 179): o leitor do corpo recusa antes de
     * qualquer serviço, e a recusa chegava como "alguma coisa falhou". É culpa
     * do tamanho, não do sistema, e a pessoa precisa saber o que fazer.
     */
    const doLeitor = erro as { type?: string; status?: number };
    if (doLeitor?.type === 'entity.too.large' || doLeitor?.status === 413) {
      res.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE, error: 'Erro',
        message: 'O arquivo é grande demais para enviar. Tire a foto de novo ou digitalize '
          + 'em qualidade menor, e tente outra vez.',
      });
      return;
    }
    if (doLeitor?.type === 'entity.parse.failed') {
      res.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST, error: 'Erro', message: FORMATO,
      });
      return;
    }

    const bruto = erro as { code?: string; message?: string; constraint?: string };
    const codigo = String(bruto?.code ?? '');
    const conhecido = conhecida(erro);

    /*
     * O detalhe técnico vai para o LOG, com o caminho e quem estava. É o que
     * permite descobrir o que aconteceu sem que a pessoa precise ler nada
     * disso — e sem pedir a ela que "mande o print do erro".
     */
    const quem = (req as any).user?.id ?? 'sem sessão';
    /* SEM O QUE A PESSOA ESCREVEU (fase 338): a consulta da URL vai só com as chaves, e a
       mensagem do banco sem o valor que ele repete. Medido passando um nome e um CPF por
       toda rota de escrita: 24 de 238 os deixavam aqui. */
    this.log.error(
      `${req.method} ${caminhoParaOLog(req)} · usuário ${quem} · `
      + `${codigo || 'sem código'} ${bruto?.constraint ?? ''} :: ${mensagemParaOLog(erro)}`);

    if (conhecido) {
      res.status(conhecido.status).json({
        statusCode: conhecido.status, error: 'Erro', message: conhecido.frase,
      });
      return;
    }

    /*
     * O que ninguém previu. A frase não promete que alguém já sabe — promete
     * que ficou registrado, que é a única coisa verdadeira neste ponto. E
     * não pede para "tentar mais tarde": se a pessoa está registrando uma
     * dose às 23h, ela precisa saber que aquilo NÃO foi salvo.
     */
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Erro',
      message: 'Alguma coisa falhou aqui dentro e o que você fez NÃO foi salvo. '
        + 'A falha ficou registrada com o horário. Tente de novo; se repetir, avise a '
        + 'coordenação e diga o que estava fazendo.',
    });
  }
}

/** Uma frase (ou lista de frases) que o próprio Nest escreveu, em inglês. */
function emIngles(m: unknown): boolean {
  const frases = Array.isArray(m) ? m.map(String) : typeof m === 'string' ? [m] : [];
  return frases.some((f) => !/[À-ÿ]/.test(f)
    && /\b(the|is|are|not|failed|expected|should|must|cannot|resource|unauthorized|forbidden|found|request)\b/i.test(f));
}

function fraseDoStatus(status: number): string {
  if (status === HttpStatus.UNAUTHORIZED) return 'Sua sessão terminou. Entre de novo para continuar.';
  if (status === HttpStatus.FORBIDDEN) {
    return 'Isto está fora do seu alcance. Se você precisa deste acesso para o seu trabalho, fale com a coordenação.';
  }
  if (status === HttpStatus.NOT_FOUND) return 'Não encontrado, ou fora do seu alcance. Recarregue a tela e tente de novo.';
  if (status === HttpStatus.TOO_MANY_REQUESTS) return 'Muitas tentativas seguidas. Espere um pouco e tente de novo.';
  return FORMATO;
}
