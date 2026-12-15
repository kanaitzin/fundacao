/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: os benefícios e os dados bancários.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha } from '../../../backend/src/kernel/documentos/folha';
import { folhaDosBeneficios } from '../../../backend/src/modules/people/beneficios-folha';
import { timbreEmBytes } from '../timbre';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';

export function rotasBeneficios(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- benefícios e dados bancários (§6.10): a outra metade da mesma porta
  //
  // Três rotas que o servidor serve com RLS, reautenticação e log por
  // visualização, e que não tinham tela. Aqui valem as mesmas fricções: a
  // consulta pede finalidade, a alteração também, e a tentativa de quem não
  // pode fica escrita.

  if (rota === '/people/benefits/kinds' && metodo === 'GET') {
    return {
      tipos: aCasa.TIPOS_BENEFICIO_MOCK, situacoes: aCasa.SITUACOES_BENEFICIO_MOCK,
      aviso: 'Esta área exige a sua senha de novo e registra cada visualização, alteração e '
        + 'exportação, com a finalidade que você declarar. Nada daqui aparece em linha do '
        + 'tempo, ATA, notificação, relatório geral ou busca.',
    };
  }

  if (seg[0] === 'people' && seg[2] === 'benefits' && seg[3] === 'view' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      // A recusa fica registrada: quem responde pela criança precisa saber que
      // alguém tentou abrir a conta dela.
      aCasa.BENEFICIO_HIST = [{ personId: seg[1], quem: aCasa.eu.fullName, acao: 'tentativa recusada',
        quando: new Date().toISOString(), finalidade: null, recusada: true }, ...aCasa.BENEFICIO_HIST];
      return new aCasa.Recusa(403,
        'Somente a coordenação da casa atual e o Gestor Geral acessam esta área.');
    }
    if (!aCasa.cofreLiberado) {
      return new aCasa.Recusa(403, 'Confirme sua senha para acessar benefícios e dados bancários.');
    }
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 5) return new aCasa.Recusa(400, 'Informe a finalidade do acesso.');
    aCasa.BENEFICIO_HIST = [{ personId: seg[1], quem: aCasa.eu.fullName, acao: 'consulta',
      quando: new Date().toISOString(), finalidade, recusada: false }, ...aCasa.BENEFICIO_HIST];
    const registros = aCasa.BENEFICIOS.filter((x) => x.personId === seg[1])
      .sort((a, x) => Number(x.pendenciaBancaria) - Number(a.pendenciaBancaria))
      .map((x) => ({
        ...x,
        tipoRotulo: aCasa.TIPOS_BENEFICIO_MOCK.find((t) => t.cod === x.tipo)?.label ?? x.tipo,
        situacaoRotulo: aCasa.SITUACOES_BENEFICIO_MOCK.find((s) => s.cod === x.situacao)?.label
          ?? x.situacao,
      }));
    return {
      registros, pendencias: registros.filter((r) => r.pendenciaBancaria).length,
      ultimoAcesso: null,
      aviso: 'Cada visualização, edição, impressão e exportação desta área é registrada.',
    };
  }

  if (seg[0] === 'people' && seg[2] === 'benefits' && seg[3] === 'history' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Somente a coordenação da casa atual e o Gestor Geral acessam esta área.');
    }
    return aCasa.BENEFICIO_HIST.filter((h) => h.personId === seg[1]);
  }

  if (seg[0] === 'people' && seg[2] === 'benefits' && seg[3] === 'export' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Sem permissão para exportar esta área.');
    }
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 5) return new aCasa.Recusa(400, 'Informe a finalidade da exportação.');
    aCasa.BENEFICIO_HIST = [{ personId: seg[1], quem: aCasa.eu.fullName, acao: 'exportação',
      quando: new Date().toISOString(), finalidade, recusada: false }, ...aCasa.BENEFICIO_HIST];
    /* A folha em Word, pelo MESMO montador do servidor (conserto de 22/10). */
    const f = folhaDosBeneficios(aCasa.kid(seg[1])?.nome ?? 'acolhido', finalidade,
      aCasa.BENEFICIOS.filter((x) => x.personId === seg[1])
        .sort((a, x) => Number(x.pendenciaBancaria) - Number(a.pendenciaBancaria))
        .map((x) => ({ ...x,
          tipoRotulo: aCasa.TIPOS_BENEFICIO_MOCK.find((t) => t.cod === x.tipo)?.label ?? x.tipo,
          situacaoRotulo: aCasa.SITUACOES_BENEFICIO_MOCK.find((t) => t.cod === x.situacao)?.label ?? x.situacao })),
      { nome: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role) });
    return { ok: true, formato: 'docx', nomeArquivo: nomeDaFolha(f.titulo),
      conteudoBase64: aCasa.gerarDocx(f as any, timbreEmBytes()),
      aviso: 'Documento gerado em Word. A exportação ficou registrada com o seu nome, a finalidade e o horário.' };
  }

  if (seg[0] === 'people' && seg[2] === 'benefits' && seg.length === 3 && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Sem permissão para editar benefícios.');
    }
    if (!aCasa.cofreLiberado) {
      return new aCasa.Recusa(403, 'Confirme sua senha para acessar benefícios e dados bancários.');
    }
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 5) return new aCasa.Recusa(400, 'Informe a finalidade da alteração.');
    if (!aCasa.TIPOS_BENEFICIO_MOCK.some((t) => t.cod === b.tipo)) {
      return new aCasa.Recusa(400,
        `Escolha o tipo do benefício: ${aCasa.TIPOS_BENEFICIO_MOCK.map((t) => t.label).join(', ')}.`);
    }
    if (b.pendenciaBancaria && !String(b.pendenciaNota ?? '').trim()) {
      return new aCasa.Recusa(400,
        'Escreva qual é a pendência bancária, para a próxima coordenação saber o que falta fazer.');
    }
    // O CHECK da migração 055, em forma de frase: senha não entra aqui.
    const comCaraDeSenha = /(senha|password|passwd)\s*[:=]/i;
    for (const campo of ['observacoes', 'pendenciaNota', 'ondeEstaGuardado']) {
      const valor = String((b as Record<string, unknown>)[campo] ?? '');
      if (valor && comCaraDeSenha.test(valor)) {
        return new aCasa.Recusa(400,
          `O campo "${campo}" parece conter uma senha. A senha tem lugar próprio e cifrado no `
          + 'cofre de acessos; aqui fica só ONDE ela está guardada e quem responde por ela.');
      }
    }
    const campos = {
      tipo: String(b.tipo), numero: (b.numero as string) ?? null,
      banco: (b.banco as string) ?? null, agencia: (b.agencia as string) ?? null,
      agenciaNome: (b.agenciaNome as string) ?? null, conta: (b.conta as string) ?? null,
      operacao: (b.operacao as string) ?? null, situacao: String(b.situacao ?? 'ativo'),
      pendenciaBancaria: !!b.pendenciaBancaria,
      pendenciaNota: (b.pendenciaNota as string) ?? null,
      observacoes: (b.observacoes as string) ?? null,
      temAcessoGov: !!b.temAcessoGov,
      responsavelPeloAcesso: (b.responsavelPeloAcesso as string) ?? null,
      ondeEstaGuardado: (b.ondeEstaGuardado as string) ?? null,
      atualizadoEm: new Date().toISOString(), atualizadoPor: aCasa.eu.fullName,
    };
    const existente = b.id ? aCasa.BENEFICIOS.find((x) => x.id === b.id && x.personId === seg[1]) : null;
    if (b.id && !existente) {
      return new aCasa.Recusa(404, 'Registro de benefício não encontrado para este acolhido.');
    }
    if (existente) Object.assign(existente, campos);
    else aCasa.BENEFICIOS.push({ id: aCasa.uid(), personId: seg[1], ...campos });
    aCasa.BENEFICIO_HIST = [{ personId: seg[1], quem: aCasa.eu.fullName,
      acao: existente ? 'alteração' : 'cadastro',
      quando: new Date().toISOString(), finalidade, recusada: false }, ...aCasa.BENEFICIO_HIST];
    return { ok: true, id: existente?.id ?? aCasa.BENEFICIOS[aCasa.BENEFICIOS.length - 1].id };
  }

  /** Reautenticação: o campo é `password`, e a sessão aberta não basta. */
  if (rota === '/auth/reauth' && metodo === 'POST') {
    if (String(b.password ?? '').length < 4) {
      return new aCasa.Recusa(401, 'Senha incorreta');
    }
    aCasa.cofreLiberado = true;
    return { ok: true };
  }

  if (seg[0] === 'people' && seg[2] === 'credentials' && seg[3] === 'view' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente a coordenação da casa acessa o cofre de acessos.');
    }
    if (!aCasa.cofreLiberado) return new aCasa.Recusa(403, 'Confirme sua senha para abrir o cofre de acessos.');
    // Listar JÁ É um ato auditado — por isso é POST, e não GET.
    return aCasa.COFRE.filter((c) => c.personId === seg[1]).map((c) => ({
      id: c.id,
      tipo: aCasa.TIPOS_CREDENCIAL.find((t) => t.cod === c.tipoCodigo)?.label ?? c.tipoCodigo,
      tipoCodigo: c.tipoCodigo, qual: c.qual, login: c.login, dica: c.dica,
      responsavel: c.responsavel, observacao: c.observacao, atualizadoEm: c.atualizadoEm,
    }));
  }

  if (seg[0] === 'people' && seg[2] === 'credentials' && seg[3] === 'history' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente a coordenação da casa acessa o cofre de acessos.');
    }
    return aCasa.COFRE_HIST.filter((h) => h.personId === seg[1]);
  }

  if (seg[0] === 'people' && seg[2] === 'credentials' && seg[4] === 'reveal' && metodo === 'POST') {
    if (!aCasa.cofreLiberado) return new aCasa.Recusa(403, 'Confirme sua senha para abrir o cofre de acessos.');
    const c = aCasa.COFRE.find((x) => x.id === seg[3]);
    if (!c) return new aCasa.Recusa(404, 'Acesso não encontrado.');
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 5) {
      return new aCasa.Recusa(400, 'Descreva para que precisa deste acesso (mínimo 5 caracteres).');
    }
    // O Gestor Geral entra pela EXCEÇÃO, e a exceção pede motivo institucional.
    if (aCasa.eu.role === 'gestor_geral' && finalidade.length < 20) {
      return new aCasa.Recusa(400, 'Acesso excepcional do Gestor Geral: descreva o motivo '
        + 'institucional (mínimo 20 caracteres). Fica registrado como exceção.');
    }
    const excepcional = aCasa.eu.role === 'gestor_geral';
    aCasa.COFRE_HIST = [{ personId: c.personId, quem: aCasa.eu.fullName,
      acao: excepcional ? 'abertura excepcional' : 'abertura',
      quando: new Date().toISOString(), finalidade, excepcional }, ...aCasa.COFRE_HIST];
    return { senha: c.senha, excepcional,
      aviso: excepcional
        ? 'Acesso excepcional do Gestor Geral registrado como exceção, com o motivo informado.'
        : 'Abertura registrada com o seu nome, o horário e a finalidade.' };
  }

  if (seg[0] === 'people' && seg[2] === 'credentials' && seg.length === 3 && metodo === 'POST') {
    if (aCasa.eu.role !== 'coordenador') {
      return new aCasa.Recusa(403, 'O cofre de acessos é da coordenação da casa. O Gestor Geral '
        + 'tem acesso excepcional e justificado.');
    }
    if (!aCasa.cofreLiberado) return new aCasa.Recusa(403, 'Confirme sua senha para abrir o cofre de acessos.');
    if (!aCasa.TIPOS_CREDENCIAL.some((t) => t.cod === b.tipo)) {
      return new aCasa.Recusa(400, 'Tipo de acesso desconhecido.');
    }
    const senha = String(b.senha ?? '').trim();
    if (!senha) return new aCasa.Recusa(400, 'Informe a senha a guardar.');
    if (b.tipo === 'outro' && !String(b.qual ?? '').trim()) {
      return new aCasa.Recusa(400, 'Descreva qual é o acesso.');
    }
    // A "cifra" do protótipo é de mentira; o que importa aqui é a FORMA: a
    // tela nunca mais vê a senha, só a dica.
    const dica = `${senha[0]}${'•'.repeat(Math.max(senha.length - 2, 1))}`
      + `${senha[senha.length - 1]} (${senha.length})`;
    const existente = aCasa.COFRE.find((c) => c.personId === seg[1] && c.tipoCodigo === b.tipo
      && (c.qual ?? '') === String(b.qual ?? ''));
    if (existente) {
      existente.senha = senha; existente.dica = dica;
      existente.login = (b.login as string) ?? existente.login;
      existente.responsavel = (b.responsavel as string) ?? existente.responsavel;
      existente.observacao = (b.observacao as string) ?? existente.observacao;
      existente.atualizadoEm = new Date().toISOString();
    } else {
      aCasa.COFRE.push({ id: aCasa.uid(), personId: seg[1], tipoCodigo: String(b.tipo),
        qual: (b.qual as string) ?? null, login: (b.login as string) ?? null,
        dica, senha, responsavel: (b.responsavel as string) ?? null,
        observacao: (b.observacao as string) ?? null, atualizadoEm: new Date().toISOString() });
    }
    aCasa.COFRE_HIST = [{ personId: seg[1], quem: aCasa.eu.fullName,
      acao: existente ? 'troca de senha' : 'cadastro',
      quando: new Date().toISOString(), finalidade: null, excepcional: false }, ...aCasa.COFRE_HIST];
    return { id: aCasa.uid(), substituiu: !!existente,
      aviso: existente
        ? 'Acesso atualizado. A troca fica registrada com a data e o seu nome.'
        : 'Acesso guardado e cifrado. Só a coordenação desta casa abre — e cada abertura '
          + 'fica registrada.' };
  }
  return SEGUE;
}
