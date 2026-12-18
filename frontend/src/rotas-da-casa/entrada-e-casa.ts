/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: a entrada, a conta, o protótipo, a casa e a folha da noite.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { FRASE_DA_SENHA, senhaAceita } from '../../../backend/src/kernel/common/senha.regra';
import { isoNaInstituicao } from '../../../backend/src/kernel/common/tempo';
import { folhaDaNoiteLimpa, oQueFaltaNaFolhaDaNoite, podeEscreverAFolhaDaNoite } from '../../../backend/src/modules/houses/folha-da-noite.regra';
import { horaNaInstituicao as horaDaTurnoNaInstituicao, INICIO_DO_DIURNO, INICIO_DO_NOTURNO, periodoDaHora } from '../turno';
import type { Casa } from '../mock-casa';
import { ALCANCE_POR_CARGO } from '../../../backend/src/modules/identity/alcance';
import { recusaDosFavoritos } from '../../../backend/src/modules/identity/favoritos.regra';
import { SEGUE } from './segue';

/* OS FAVORITOS DE CADA PESSOA (fase 390): na casa-modelo, por pessoa, como no servidor. */
const FAVORITOS = new Map<string, string[] | null>();

export function rotasEntradaECasa(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- entrada
  // Passo 1 da entrada: esta conta já tem senha?
  if (rota === '/auth/primeiro-acesso') {
    const u = aCasa.USUARIOS[String(b.email ?? '').toLowerCase().trim()];
    // Conta que não existe responde como as que têm senha: quem digita um
    // e-mail errado não descobre por aqui quem trabalha na Fundação.
    return { temSenha: !u || u.senha !== null };
  }
  /*
   * Convite de primeiro acesso. No protótipo o "e-mail" não sai daqui: o
   * token de mentira é sempre o mesmo, e os dados são fictícios.
   * O que este trecho demonstra é o CAMINHO — conferir antes de pedir senha,
   * gastar o convite uma vez, e o link vencido não contar de quem era.
   */
  if (rota === '/auth/esqueci-a-senha') {
    if (!String(b.email ?? '').trim()) return new aCasa.Recusa(400, 'Informe o e-mail.');
    const emailPedido = String(b.email).toLowerCase().trim();
    const u = aCasa.USUARIOS[emailPedido];
    if (u && !aCasa.EMAIL_A_CONFIRMAR.has(u.id)) aCasa.gravarEsqueci({ email: emailPedido, gasto: false });
    return {
      ok: true,
      aviso: 'Se este e-mail estiver cadastrado, enviamos para ele um link para criar uma senha '
        + 'nova. O link vale uma hora e serve uma vez. Confira também a caixa de spam. Se não chegar, '
        + 'a coordenação pode reenviar o seu acesso.',
      /* Só aqui, e para todo e-mail igual: o protótipo não manda e-mail. */
      linkDoPrototipo: `?convite=${aCasa.linkDoEsqueci(emailPedido)}`,
    };
  }
  if ((rota === '/auth/convite/conferir' || rota === '/auth/convite/concluir')
      && (String(b.convite ?? '') === aCasa.CONVITE_ESQUECI || String(b.convite ?? '').startsWith(`${aCasa.CONVITE_ESQUECI}.`))) {
    const doLinkNovo = String(b.convite) !== aCasa.CONVITE_ESQUECI;
    const pedidoEsqueci = doLinkNovo ? aCasa.pedidoDoLink(String(b.convite)) : aCasa.lerEsqueci();
    const u = pedidoEsqueci && !pedidoEsqueci.gasto ? aCasa.USUARIOS[pedidoEsqueci.email] : null;
    if (!u || !pedidoEsqueci) {
      return new aCasa.Recusa(410, 'Convite inválido ou vencido. Peça um novo à coordenação.');
    }
    if (rota === '/auth/convite/conferir') {
      return { valido: true, nome: u.fullName, email: pedidoEsqueci.email, motivo: 'esqueci' };
    }
    if (!senhaAceita(b.novaSenha)) return new aCasa.Recusa(400, FRASE_DA_SENHA);
    if (doLinkNovo) aCasa.gastarOLink(String(b.convite)); else aCasa.gravarEsqueci({ ...pedidoEsqueci, gasto: true });
    u.senha = String(b.novaSenha);
    aCasa.eu = u;
    aCasa.sessaoVencida = false;
    return { ok: true, token: 'prototipo' };
  }
  if (rota === '/auth/convite/conferir') {
    if (String(b.convite ?? '') !== aCasa.CONVITE_DEMO || aCasa.conviteGasto) {
      return new aCasa.Recusa(410, 'Convite inválido ou vencido. Peça um novo à coordenação.');
    }
    return { valido: true, nome: aCasa.eu.fullName, email: aCasa.EMAIL_DEMO };
  }
  if (rota === '/auth/convite/concluir') {
    if (String(b.convite ?? '') !== aCasa.CONVITE_DEMO || aCasa.conviteGasto) {
      return new aCasa.Recusa(410, 'Convite inválido ou vencido. Peça um novo à coordenação.');
    }
    if (!senhaAceita(b.novaSenha)) return new aCasa.Recusa(400, FRASE_DA_SENHA);
    aCasa.conviteGasto = true;                 // uma vez só, também aqui
    aCasa.eu.senha = String(b.novaSenha);
    return { ok: true, token: 'prototipo' };
  }
  if (rota.startsWith('/staff/') && rota.endsWith('/convite')) {
    if (aCasa.EMAIL_A_CONFIRMAR.has(seg[1])) {
      return new aCasa.Recusa(400, 'Confirme o e-mail desta pessoa em Confirmar o e-mail antes de enviar o convite.');
    }
    return {
      ok: true,
      expiraEm: new Date(Date.now() + 24 * 3600_000).toISOString(),
      aviso: 'Convite enviado para o e-mail institucional. Vale 24 horas e serve uma vez. '
           + 'No protótipo nenhum e-mail é enviado de verdade.',
    };
  }
  if (rota === '/auth/login') {
    const u = aCasa.USUARIOS[String(b.email ?? '').toLowerCase().trim()];
    if (!u) return new aCasa.Recusa(401, 'E-mail ou senha inválidos.');
    if (u.senha !== null && b.password !== u.senha) {
      return new aCasa.Recusa(401, 'E-mail ou senha inválidos.');
    }
    aCasa.eu = u;
    aCasa.sessaoVencida = false;
    return { token: 'prototipo' };
  }
  if (rota === '/auth/logout') return { ok: true };
  /*
   * Só no protótipo: o seletor "Ver como" troca o cargo da sessão de mentira
   * também aqui dentro. Sem isto, a tela mudava de cargo e o servidor de
   * mentira continuava respondendo com o cargo do login — e as áreas
   * restritas devolviam 403 para um cargo que, na tela, podia entrar.
   */
  if (rota === '/prototipo/cargo') {
    /*
     * TROCAR DE CARGO TROCA DE PESSOA.
     *
     * Antes esta linha era `eu.role = ...`: o cargo mudava e a PESSOA ficava.
     * O §6 do documento já listava isso como lição — "qualquer verificação de
     * autoria no mock valia para todos os cargos, e a demonstração mentia
     * justamente sobre a política mais estreita do sistema" — e a linha
     * continuava aqui. O preço apareceu na fase 79: a cobrança de relato é do
     * Mário (`u1`), o protótipo abre como Marcelo (`u0`), e "Falta o seu
     * relato" NUNCA aparecia para quem escolhia "Ver como: educador". A tela
     * existia, o servidor respondia, e a demonstração escondia a entrega.
     *
     * Pior: `eu` é uma referência para dentro do `USUARIOS`, então a
     * atribuição corrompia o cargo da conta do Marcelo pelo resto da sessão —
     * depois de "ver como educador", a conta dele ERA educador.
     *
     * A coordenação é a exceção, e é de propósito: é o cargo do Marcelo, e o
     * protótipo é aberto no nome dele. Nos outros ele vê com os olhos de
     * outra pessoa, e o nome no alto da tela diz de quem são os olhos.
     */
    const alvo = String(b.role ?? aCasa.eu.role);
    const pessoa = aCasa.PESSOA_DO_CARGO[alvo];
    if (pessoa) aCasa.eu = pessoa;
    aCasa.cofreLiberado = false;   // trocar de cargo fecha o cofre: a porta é por pessoa.
    return { ok: true, id: aCasa.eu.id, fullName: aCasa.eu.fullName, role: aCasa.eu.role, todasAsCasas: aCasa.TODAS_AS_CASAS.has(aCasa.eu.id),
             profissao: aCasa.profissaoDe(aCasa.eu.id, aCasa.eu.role),
             email: Object.keys(aCasa.USUARIOS).find((e) => aCasa.USUARIOS[e].id === aCasa.eu.id) };
  }
  if (rota === '/auth/password') {
    if (!senhaAceita(b.novaSenha)) return new aCasa.Recusa(400, FRASE_DA_SENHA);
    // Vale enquanto a página estiver aberta: a partir daqui a conta pede senha.
    aCasa.eu.senha = String(b.novaSenha ?? '');
    return { ok: true, aviso: 'Senha criada. No protótipo ela vale só nesta janela.' };
  }
  if (rota === '/users/me/favoritos') {
    if (metodo === 'GET') return { telas: FAVORITOS.get(aCasa.eu.id) ?? null };
    const areas = new Set(ALCANCE_POR_CARGO.find((a) => a.cargo === aCasa.eu.role)?.areas.map((x) => x.area) ?? []);
    const recusa = b.telas === undefined ? 'Mande a lista das telas escolhidas.'
      : recusaDosFavoritos(b.telas, (tela) => areas.has(tela));
    if (recusa) return new aCasa.Recusa(400, recusa);
    FAVORITOS.set(aCasa.eu.id, b.telas);
    return { telas: b.telas };
  }
  if (rota === '/users/me') {
    return {
      id: aCasa.eu.id, email: Object.keys(aCasa.USUARIOS).find((e) => aCasa.USUARIOS[e].id === aCasa.eu.id),
      fullName: aCasa.eu.fullName, role: aCasa.eu.role,
      mustChangePassword: false, semSenha: aCasa.eu.senha === null,
      /* A Subgerência não tem casa de trabalho (1634), e quem atende todas as casas
         por função (Gestor Geral, Enfermagem, Líder Noturno Geral) também não: como no
         servidor, o vínculo de casa é de quem trabalha numa casa (fase 315). */
      assignments: aCasa.TODAS_AS_CASAS.has(aCasa.eu.id) || ['gestor_geral', 'enfermagem', 'lider_noturno_geral'].includes(aCasa.eu.role)
        ? [] : [{ code: aCasa.CASA.code, name: aCasa.CASA.name, role: aCasa.eu.role }],
      todasAsCasas: aCasa.TODAS_AS_CASAS.has(aCasa.eu.id),
      profissao: aCasa.profissaoDe(aCasa.eu.id, aCasa.eu.role),
      liderDaPortaria: aCasa.eu.role === 'portaria' && aCasa.LIDER_DA_PORTARIA.has(aCasa.eu.id),
    };
  }
  /*
   * AS CASAS DO ALCANCE (fase 98). Devolvia SEMPRE uma só, e por isso o
   * seletor de casas do Gestor Geral nascia com um cartão — a entrega ficava
   * invisível no protótipo, que é a armadilha da §6.14. Quem é transversal
   * (gestor, enfermagem) enxerga as oito, como no servidor.
   */
  if (rota === '/houses') {
    return ['gestor_geral', 'enfermagem'].includes(aCasa.eu.role) || aCasa.TODAS_AS_CASAS.has(aCasa.eu.id) ? aCasa.CASAS : [aCasa.CASA];
  }
  /**
   * `GET /houses/directory` no formato do servidor: código, nome, tipo e se é
   * a casa da pessoa. O mock devolvia `CASAS` cru (id/code/name/kind), e a
   * tela lê `codigo`/`nome`/`propria` — a lista aparecia sem nome nenhum.
   */
  if (rota === '/houses/directory') {
    return aCasa.CASAS.map((c) => ({
      id: c.id, codigo: c.code, nome: c.name, tipo: c.kind, propria: c.id === aCasa.CASA.id,
    }));
  }
  if (rota.startsWith('/houses/') && rota.endsWith('/occupancy')) {
    const ocupadas = aCasa.todosKids().length;
    return {
      capacidade: aCasa.LIMITE.valor, ocupadas, vagas: Math.max(0, aCasa.LIMITE.valor - ocupadas),
      acimaDoLimite: ocupadas > aCasa.LIMITE.valor,
      podeAlterar: ['coordenador', 'gestor_geral'].includes(aCasa.eu.role),
    };
  }
  /*
   * O LIMITE DA UNIDADE — motivo obrigatório, e a mudança não some.
   *
   * As oito casas nascem com 20, que é o número praticado, e até 01/09/2026
   * não havia por onde mudar: a tarja "acima do limite" da admissão apontava
   * para um teto que ninguém conseguia corrigir.
   */
  if (rota.startsWith('/houses/') && rota.endsWith('/capacity-history')
      && metodo === 'GET') {
    return aCasa.MUDANCAS_DE_LIMITE;
  }
  if (rota.startsWith('/houses/') && rota.endsWith('/capacity') && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Somente a coordenação da casa e o Gestor Geral alteram o limite.');
    }
    const nova = Number(b.capacidade);
    if (!Number.isInteger(nova) || nova < 1 || nova > 60) {
      return new aCasa.Recusa(400, 'O limite precisa estar entre 1 e 60.');
    }
    if (nova === aCasa.LIMITE.valor) return new aCasa.Recusa(400, 'O limite informado já é o atual.');
    if (String(b.motivo ?? '').trim().length < 15) {
      return new aCasa.Recusa(400,
        'Descreva o motivo da mudança de limite (mínimo 15 caracteres).');
    }
    const anterior = aCasa.LIMITE.valor;
    aCasa.MUDANCAS_DE_LIMITE.unshift({ de: anterior, para: nova,
      motivo: String(b.motivo).trim(), autor: aCasa.eu.fullName, em: new Date().toISOString() });
    aCasa.LIMITE.valor = nova;
    return { capacidade: nova, anterior,
      aviso: `Limite da unidade alterado de ${anterior} para ${nova}. A mudança fica `
        + 'registrada com o seu nome.' };
  }

  /*
   * O HORÁRIO DOS TURNOS DA CASA (fase 159) — o mesmo contrato do servidor.
   *
   * A mudança vale a partir de AMANHÃ, e a demonstração é sempre de hoje: por
   * isso o horário de hoje continua o padrão, e o cartão mostra "a partir de
   * amanhã" com o que foi gravado. É o que o servidor faz, e não um atalho.
   */
  /* A FOLHA DA NOITE (fase 357): o mesmo contrato e a mesma regra do servidor. */
  if (/^\/houses\/[^/]+\/folha-da-noite$/.test(rota)) {
    const folha = () => {
      const f = aCasa.FOLHA_DA_NOITE[0];
      return {
        versao: f?.id ?? null, telefones: f?.telefones ?? [], orientacoes: f?.orientacoes ?? [],
        escritaPor: f?.por ?? null, escritaEm: f?.em ?? null, versoes: aCasa.FOLHA_DA_NOITE.length,
        podeEscrever: podeEscreverAFolhaDaNoite(aCasa.eu.role),
      };
    };
    if (metodo === 'GET') return folha();
    if (metodo === 'POST') {
      if (!podeEscreverAFolhaDaNoite(aCasa.eu.role)) {
        return new aCasa.Recusa(403, 'A folha da noite é escrita pela equipe técnica e pela coordenação da casa, e pela Subgerência.');
      }
      const falta = oQueFaltaNaFolhaDaNoite(b.telefones, b.orientacoes);
      if (falta) return new aCasa.Recusa(400, falta);
      if ((b.versao ?? null) !== (aCasa.FOLHA_DA_NOITE[0]?.id ?? null)) {
        return new aCasa.Recusa(409, 'Outra pessoa gravou a folha da noite antes de você. Feche, abra de novo e escreva por cima da versão nova.');
      }
      const limpa = folhaDaNoiteLimpa(b.telefones, b.orientacoes);
      aCasa.FOLHA_DA_NOITE.unshift({ ...limpa, id: `fn-${aCasa.cfg.casa.code}-${aCasa.FOLHA_DA_NOITE.length + 1}`, por: aCasa.eu.fullName, em: new Date().toISOString() });
      return { ...folha(), aviso: 'Folha da noite gravada. A versão de antes fica guardada.' };
    }
  }
  if (/^\/houses\/[^/]+\/turnos$/.test(rota) && metodo === 'GET') {
    const ultima = aCasa.HORARIOS_DA_CASA[0];
    const turno = (de: string, ate: string) => ({
      diurno: { de, ate }, noturno: { de: aCasa.somaMinutosMock(ate, 1), ate: aCasa.somaMinutosMock(de, -1) } });
    return {
      hoje: turno(INICIO_DO_DIURNO, aCasa.somaMinutosMock(INICIO_DO_NOTURNO, -1)),
      amanha: ultima ? { ...turno(ultima.diurno.de, ultima.diurno.ate), desde: ultima.desde } : null,
      agora: { dia: aCasa.HOJE, turno: periodoDaHora(horaDaTurnoNaInstituicao(new Date())) },
      podeMudar: ['coordenador', 'lider_diurno', 'equipe_tecnica'].includes(aCasa.eu.role),
      historico: aCasa.HORARIOS_DA_CASA,
      aviso: 'A mudança vale a partir do dia seguinte. As ATAs que já passaram '
        + 'continuam com o horário que tinham.',
    };
  }
  if (/^\/houses\/[^/]+\/turnos$/.test(rota) && metodo === 'POST') {
    if (!['coordenador', 'lider_diurno', 'equipe_tecnica'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'O horário dos turnos é definido pela coordenação, pela equipe técnica ou pelo Líder Diurno da casa.');
    }
    const de = String(b.diurnoDe ?? ''); const ate = String(b.diurnoAte ?? '');
    const hora = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!hora.test(de) || !hora.test(ate)) {
      return new aCasa.Recusa(400, 'Informe o início e o fim do diurno como 08:00 e 20:00.');
    }
    if (!(de > '00:00' && de < ate && ate < '23:59')) {
      return new aCasa.Recusa(400, 'O diurno precisa começar depois da meia-noite e terminar antes das 23:59, '
        + 'e o início vem antes do fim. O noturno é o resto do dia.');
    }
    const desde = new Date(new Date(isoNaInstituicao(aCasa.HOJE)).getTime() + 86400_000)
      .toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
    aCasa.HORARIOS_DA_CASA.unshift({ diurno: { de, ate }, desde,
      motivo: String(b.motivo ?? '').trim() || null, autor: aCasa.eu.fullName, em: new Date().toISOString() });
    return { vigenteDesde: desde,
      aviso: `Horário gravado. Vale a partir de ${desde.split('-').reverse().join('/')}: diurno das ${de} `
        + `às ${ate}, noturno das ${aCasa.somaMinutosMock(ate, 1)} às ${aCasa.somaMinutosMock(de, -1)}.` };
  }
  return SEGUE;
}
