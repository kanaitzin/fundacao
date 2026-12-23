import type { NextFunction, Request, Response } from 'express';
import { ExpressAdapter } from '@nestjs/platform-express';

/**
 * O TAMANHO DO CORPO DA REQUISIÇÃO (fase 179).
 *
 * O anexo viaja em base64 dentro do JSON, e o Nest liga o leitor de JSON com o
 * padrão do Express: 100 KB. Medido em 30/09 contra o servidor de verdade: a
 * foto de 50 KB entrava, a de 90 KB dava 500. A foto reduzida no aparelho
 * (fase 175) tem perto de meio megabyte, e o dossiê aceita 15 MB: nenhum anexo
 * de verdade entrava. A suíte e a simulação anexavam imagem mínima, e por isso
 * ninguém viu.
 *
 * O limite daqui é o do maior anexo aceito (15 MB), crescido do base64 (4/3) e
 * com folga. Quem recusa o arquivo grande demais continua sendo o serviço, com
 * a frase dele; este limite só garante que o arquivo CHEGA até ele.
 *
 * MORA NO KERNEL E É LIGADO PELO `AppModule`, não pelo `main.ts` (a lição da
 * fase 155): a suíte monta o app pelo módulo e tem de testar o servidor que
 * sobe. O Nest liga os leitores dentro do `init()`, antes de qualquer
 * middleware de módulo, e pula o leitor que já está ligado; por isso o limite
 * entra no próprio registro dos leitores.
 *
 * O CORPO QUE NÃO VEIO (fase 264). Até o Express 4, o leitor deixava `{}` no
 * pedido sem corpo; desde o Express 5 deixa `undefined`. Os controladores leem
 * `body.campo` e contavam com o `{}`: o `POST` sem corpo nenhum viraria 500 em
 * vez da recusa com frase. O `{}` volta aqui, depois dos leitores, num lugar só.
 *
 * O CORPO GRANDE É DE QUEM ENTROU, E NINGUÉM MANDA COMPRIMIDO (fase 404). A revisão de
 * segurança de 23/12 parou o servidor sem conta nenhuma: 24 KB comprimidos viravam 24 MB na
 * leitura, três segundos de sistema parado por pedido, e o limite do proxy conta só o que passa
 * na rede. A tela nunca comprime o que manda, então o comprimido é recusado sem abrir. E o
 * corpo que passa de 256 KB, que é sempre um anexo, só é lido depois de a sessão ser conferida
 * no banco: um cabeçalho inventado já não basta.
 */
export const LIMITE_DO_CORPO = '25mb';
const CORPO_PEQUENO = 256 * 1024;
export const GRANDE_DEMAIS = 'O arquivo é grande demais para enviar. Tire a foto de novo ou digitalize '
  + 'em qualidade menor, e tente outra vez.';

/** Quem confere a sessão: o `AuthService` se apresenta ao nascer (o kernel não importa módulo). */
export const sessaoDoCorpoGrande: { conferir: ((token: string) => Promise<unknown>) | null } = { conferir: null };

function recusar(req: Request, res: Response, status: number, message: string) {
  req.resume(); // o que ainda vem pela rede é jogado fora, sem ser lido nem guardado
  res.status(status).json({ statusCode: status, error: 'Erro', message });
}

async function corpoGrandeSoDeQuemEntrou(req: Request, res: Response, next: NextFunction) {
  const comprimido = String(req.headers['content-encoding'] ?? 'identity').trim().toLowerCase();
  if (comprimido && comprimido !== 'identity') {
    return recusar(req, res, 415, 'O pedido veio comprimido, e o sistema não lê assim. Nada foi salvo.');
  }
  const declarado = req.headers['content-length'];
  const grande = req.headers['transfer-encoding'] !== undefined || Number(declarado ?? 0) > CORPO_PEQUENO;
  if (!grande) return next();
  if (Number(declarado ?? 0) > 25 * 1024 * 1024) return recusar(req, res, 413, GRANDE_DEMAIS);
  const autorizacao = String(req.headers.authorization ?? '');
  try {
    if (!autorizacao.startsWith('Bearer ') || !sessaoDoCorpoGrande.conferir) throw new Error('sem sessão');
    await sessaoDoCorpoGrande.conferir(autorizacao.slice(7));
  } catch (e) {
    /* O banco que não respondeu não é sessão terminada: a pessoa tentaria entrar à toa. */
    const doServico = (e as { getStatus?: () => number })?.getStatus?.();
    if (e instanceof Error && e.message !== 'sem sessão' && doServico !== 401) {
      return recusar(req, res, 503, 'O sistema demorou para responder e o que você fez NÃO foi salvo. Espere um instante e tente de novo.');
    }
    return recusar(req, res, 401, 'Sua sessão terminou. Entre de novo para continuar. O que você digitou nesta tela não foi salvo.');
  }
  return next();
}

const MARCA = Symbol.for('rede-acolher.limite-do-corpo');
const proto = ExpressAdapter.prototype as any;

if (!proto[MARCA]) {
  const original = proto.registerParserMiddleware;
  proto.registerParserMiddleware = function (this: any, prefix?: string, rawBody?: boolean) {
    this.use(corpoGrandeSoDeQuemEntrou);
    this.useBodyParser('json', rawBody, { limit: LIMITE_DO_CORPO, inflate: false });
    this.useBodyParser('urlencoded', rawBody, { limit: '256kb', extended: true, inflate: false });
    const r = original.call(this, prefix, rawBody);
    this.use(function corpoQueNaoVeio(req: { body?: unknown }, _res: unknown, next: () => void) {
      if (req.body === undefined) req.body = {};
      next();
    });
    return r;
  };
  proto[MARCA] = true;
}
