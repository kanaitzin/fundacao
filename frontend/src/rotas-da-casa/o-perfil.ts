/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: o que o perfil da criança lê e registra: a saúde, a família, as visitas e a portaria.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { bytesDoBase64, recusaDosAnexos } from '../../../backend/src/kernel/arquivos/anexos-da-mensagem.regra';
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha } from '../../../backend/src/kernel/documentos/folha';
import { acompanhaCrianca, FRASE_NAO_ACOMPANHA } from '../../../backend/src/modules/identity/quem-acompanha.regra';
import { QUEM_VE_CPF_INTEIRO } from '../../../backend/src/modules/people/cpf-na-portaria.regra';
import { QUEM_POE_FOTO } from '../../../backend/src/modules/people/foto.regra';
import { DECIDE_A_ESPERA, LE_METRICAS_DE_VISITA, MARCA_QUEM_NAO_ENTRA, NAO_PODE_ENTRAR, REGISTRA_O_DESFECHO } from '../../../backend/src/modules/people/portao-das-casas.regra';
import { QUEM_LE_O_ULTIMO_CONTATO, ultimoContato, VINCULO_QUE_NAO_CONTA } from '../../../backend/src/modules/people/ultimo-contato.regra';
import { TODOS_OS_VINCULOS, VINCULOS_DO_CONTATO } from '../../../backend/src/modules/people/vinculo.regra';
import { DIAS_DA_SEMANA } from '../../../backend/src/modules/routine/rotina-vocabulario';
import { timbreEmBytes } from '../timbre';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';

export function rotasOPerfil(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  /* ALERGIA, CONDIÇÃO E RESTRIÇÃO (fase 166), com as regras do servidor. */
  if (seg[0] === 'people' && (seg[2] === 'health-conditions' || seg[2] === 'food-restrictions')
      && seg.length === 3 && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Alergias, condições de saúde e restrições alimentares são registradas pela '
        + 'Enfermagem, pela equipe técnica e pela coordenação.');
    }
    const k = aCasa.kid(seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    if (seg[2] === 'health-conditions') {
      if (!['alergia', 'intolerancia', 'condicao'].includes(String(b.tipo))) {
        return new aCasa.Recusa(400, 'Diga se é alergia, intolerância ou outra condição de saúde.');
      }
      const desc = String(b.descricao ?? '').trim();
      if (desc.length < 3) return new aCasa.Recusa(400, 'Escreva a que a criança é alérgica, ou qual é a condição.');
      const rotulo = b.tipo === 'alergia' ? `Alergia a ${desc}` : b.tipo === 'intolerancia' ? `Intolerância a ${desc}` : desc;
      k.condicoesExtras = [...(k.condicoesExtras ?? []), { id: aCasa.uid(), kind: b.tipo, description: desc, rotulo,
        severity: b.gravidade || null, essential_alert: !!b.alertaEssencial, source: null, review_on: null }];
      return { ok: true, aviso: 'Registrado. Aparece no perfil e no resumo de saúde.' };
    }
    const rest = String(b.restricao ?? '').trim();
    if (rest.length < 2) return new aCasa.Recusa(400, 'Escreva o que a criança não pode comer.');
    k.restricoesExtras = [...(k.restricoesExtras ?? []), { id: aCasa.uid(), restriction: rest,
      substitution: b.substituicao || null, guidance: b.orientacao || null, review_on: null }];
    return { ok: true, aviso: 'Registrado. A restrição aparece na chamada do almoço e na folha da cozinha.' };
  }
  if (seg[0] === 'people' && (seg[1] === 'health-conditions' || seg[1] === 'food-restrictions')
      && seg[3] === 'end' && metodo === 'POST') {
    if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva por que isto deixou de valer.');
    for (const k of aCasa.todosKids()) {
      if (seg[1] === 'health-conditions') {
        if (seg[2] === `h1-${k.id}`) { k.alerta = undefined; return { ok: true, aviso: 'Encerrado. O registro continua no histórico, com o motivo.' }; }
        const antes = (k.condicoesExtras ?? []).length;
        k.condicoesExtras = (k.condicoesExtras ?? []).filter((c: any) => c.id !== seg[2]);
        if (k.condicoesExtras.length < antes) return { ok: true, aviso: 'Encerrado. O registro continua no histórico, com o motivo.' };
      } else {
        if (seg[2] === `r1-${k.id}`) { k.restricao = undefined; return { ok: true, aviso: 'Encerrado. O registro continua no histórico, com o motivo.' }; }
        const antes = (k.restricoesExtras ?? []).length;
        k.restricoesExtras = (k.restricoesExtras ?? []).filter((c: any) => c.id !== seg[2]);
        if (k.restricoesExtras.length < antes) return { ok: true, aviso: 'Encerrado. O registro continua no histórico, com o motivo.' };
      }
    }
    return new aCasa.Recusa(404, 'Registro não encontrado, ou já encerrado.');
  }

  if (rota === '/nursing/hospitalizations/kinds') {
    return {
      tiposDeNota: aCasa.TIPOS_DE_NOTA_INT,
      categoriasDoAnexo: aCasa.CATEGORIAS_DO_ANEXO_INT,
      desfechos: [
        { cod: 'alta', label: 'Alta — volta para a casa' },
        { cod: 'transferencia_hospitalar', label: 'Transferência para outro hospital' },
        { cod: 'obito', label: 'Óbito' },
      ],
      nota: 'O relato diário não é obrigatório e não vira pendência de ninguém. '
        + 'Ele existe porque a equipe visita todo dia, e o que foi visto lá se perde '
        + 'se não for escrito no mesmo dia.',
    };
  }

  if (rota === '/nursing/hospitalizations' || rota.startsWith('/nursing/hospitalizations?')) {
    if (metodo === 'GET') {
      if (!aCasa.QUEM_VE_INT.includes(aCasa.eu.role)
          && !aCasa.INTERNACOES.some((i) => i.acompanhantes.some((a: any) => a.quem === aCasa.eu.fullName))) {
        return new aCasa.Recusa(403, 'A internação não é do educador social.');
      }
      const todas = q.get('encerradas') === '1';
      return aCasa.INTERNACOES.filter((i) => todas || i.status === 'em_andamento').map(aCasa.resumoInternacao);
    }
    if (metodo === 'POST') {
      if (!aCasa.QUEM_ABRE_INT.includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403,
          'Abrir e encerrar internação é da equipe técnica e da coordenação.');
      }
      if (!String(b.hospital ?? '').trim()) {
        return new aCasa.Recusa(400, 'Escreva em que hospital a criança está.');
      }
      if (String(b.motivo ?? '').trim().length < 10) {
        return new aCasa.Recusa(400,
          'Escreva por que a criança foi internada. Quem ler daqui a um ano precisa '
          + 'saber o que aconteceu. "internação" não explica nada.');
      }
      if (aCasa.estaInternado(String(b.personId))) {
        return new aCasa.Recusa(400,
          'Esta criança já tem uma internação aberta. Encerre a anterior antes.');
      }
      aCasa.INTERNACOES.unshift({
        id: `int-${aCasa.proximaInternacao++}`, acolhidoId: String(b.personId),
        hospital: String(b.hospital).trim(), motivo: String(b.motivo).trim(),
        desde: b.desde ? String(b.desde) : new Date().toISOString(), ate: null, status: 'em_andamento', desfecho: null,
        abertaPor: aCasa.eu.fullName, encerradaPor: null, observacaoDoDesfecho: null,
        diario: [], medicacaoNoHospital: [], acompanhantes: [],
      });
      return {
        id: aCasa.INTERNACOES[0].id,
        aviso: 'Internação aberta. A criança sai da chamada e da grade de medicação da '
          + 'casa enquanto estiver internada, e continua ocupando a vaga. As doses que '
          + 'estavam previstas não foram apagadas nem marcadas como não administradas — '
          + 'o sistema não conclui o que não viu.',
      };
    }
  }

  /* Tirar a autorização de ler o diário (fase 372), com o motivo; a linha continua. */
  if (seg[0] === 'nursing' && seg[1] === 'hospitalizations' && seg[2] === 'leitores' && seg[4] === 'tirar'
      && metodo === 'POST') {
    if (!aCasa.QUEM_ABRE_INT.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Tirar a leitura do diário é da equipe técnica e da coordenação.');
    }
    const l = aCasa.INTERNACOES.flatMap((x: any) => x.leitoresDoDiario ?? []).find((x: any) => x.id === seg[3] && !x.tirouEm);
    if (!l) return new aCasa.Recusa(404, 'Internação não encontrada, ou fora do seu alcance.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 5) return new aCasa.Recusa(400, 'Escreva o motivo, com pelo menos 5 letras.');
    if (motivo.length > 300) return new aCasa.Recusa(400, 'O motivo passa de 300 letras. Escreva mais curto.');
    Object.assign(l, { tirouPor: aCasa.eu.fullName, tirouEm: new Date().toISOString(), motivo });
    return { ok: true };
  }

  if (seg[0] === 'nursing' && seg[1] === 'hospitalizations' && seg.length >= 3) {
    const i = aCasa.INTERNACOES.find((x) => x.id === seg[2]);
    if (!i) return new aCasa.Recusa(404, 'Internação não encontrada, ou fora do seu alcance.');
    const souAcompanhante = i.acompanhantes.some((a: any) => a.quem === aCasa.eu.fullName);
    /* O acompanhante grava só no período dele (fase 375, nursing/1795); depois, só lê. */
    const meusPeriodos = i.acompanhantes.filter((a: any) => a.quem === aCasa.eu.fullName);
    const acompanhoAgora = meusPeriodos.some((a: any) => (!a.de || a.de <= aCasa.HOJE) && (!a.ate || a.ate > aCasa.HOJE));
    const podeEscrever = aCasa.QUEM_VE_INT.includes(aCasa.eu.role) || acompanhoAgora;
    /* O educador autorizado lê o diário desta internação, sem escrever nele (fase 372). */
    const autorizado = aCasa.eu.role === 'educador'
      && (i.leitoresDoDiario ?? []).some((l: any) => l.userId === aCasa.eu.id && !l.tirouEm);
    if (seg[3] === 'leitores' && seg.length === 4 && metodo === 'POST') {
      if (!aCasa.QUEM_ABRE_INT.includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403, 'Autorizar a leitura do diário é da equipe técnica e da coordenação.');
      }
      const alvo = aCasa.EQUIPE_CASA.find((m) => m.id === b.userId);
      if (!alvo || alvo.cargo !== 'educador' || aCasa.DESATIVADOS.has(alvo.id)) {
        return new aCasa.Recusa(400, 'A autorização do diário é para educador da casa, com a conta ativa.');
      }
      i.leitoresDoDiario = i.leitoresDoDiario ?? [];
      const ja = i.leitoresDoDiario.find((l: any) => l.userId === alvo.id && !l.tirouEm);
      if (ja) return { id: ja.id, ok: true };
      const novo = { id: `leitor-${aCasa.uid()}`, userId: alvo.id, quem: alvo.nome, autorizou: aCasa.eu.fullName,
                     em: new Date().toISOString(), tirouPor: null, tirouEm: null, motivo: null };
      i.leitoresDoDiario.unshift(novo);
      return { id: novo.id, ok: true };
    }
    /* O educador lê a internação da casa, sem o diário (fase 369, 1773). */
    if (seg.length === 3 && metodo === 'GET' && aCasa.eu.role === 'educador' && !souAcompanhante && !autorizado) {
      return { ...aCasa.resumoInternacao(i), observacaoDoDesfecho: i.observacaoDoDesfecho,
               encerradaPor: i.encerradaPor, leODiario: false, podeEscrever: false,
               diario: [], medicacaoNoHospital: [], acompanhantes: [] };
    }
    if (!aCasa.QUEM_VE_INT.includes(aCasa.eu.role) && !souAcompanhante && !(autorizado && metodo === 'GET')) {
      return new aCasa.Recusa(403, 'A internação não é do educador social.');
    }
    if (metodo !== 'GET' && (seg[3] === 'notes' || seg[3] === 'medications') && !podeEscrever) {
      const ate = meusPeriodos.map((a: any) => a.ate).filter(Boolean).sort().pop();
      return new aCasa.Recusa(403, ate && !autorizado
        ? `O seu acompanhamento desta internação terminou em ${ate.split('-').reverse().join('/')}. `
          + 'Você continua lendo o diário; quem registra agora é quem acompanha, a Enfermagem, '
          + 'a equipe técnica, os líderes e a coordenação.'
        : 'Este registro é de quem acompanha a internação, da equipe técnica, do líder, da Enfermagem e da coordenação.');
    }

    if (seg.length === 3 && metodo === 'GET') {
      return { ...aCasa.resumoInternacao(i), observacaoDoDesfecho: i.observacaoDoDesfecho,
               encerradaPor: i.encerradaPor, leODiario: true, podeEscrever,
               leitoresDoDiario: (i.leitoresDoDiario ?? []).filter((l: any) => !autorizado || l.userId === aCasa.eu.id),
               diario: i.diario.map((n: any) => ({
                 ...n, anexos: aCasa.anexosDaNotaInt(n).map(({ conteudo: _c, ...a }: any) => a) })),
               medicacaoNoHospital: i.medicacaoNoHospital, acompanhantes: i.acompanhantes };
    }
    if (seg[3] === 'notes' && metodo === 'POST') {
      if (!String(b.texto ?? '').trim()) {
        return new aCasa.Recusa(400,
          'Escreva o que aconteceu. O anexo sozinho, daqui a um ano, não diz o que foi feito.');
      }
      const tipo = String(b.tipo ?? 'relato');
      /* Até dez anexos por registro (fase 233); o anexo único de antes é a lista de um. */
      const lista: any[] = (Array.isArray(b.anexos) && b.anexos.length ? b.anexos
        : b.conteudo ? [{ conteudo: b.conteudo, nomeArquivo: b.nomeArquivo, categoria: b.categoria }] : [])
        .map((a: any) => ({ ...a, categoria: a?.categoria ?? b.categoria }));
      const recusa = recusaDosAnexos(lista.map((a) => bytesDoBase64(String(a.conteudo ?? ''))));
      if (recusa) return new aCasa.Recusa(400, recusa);
      if (lista.some((a) => !aCasa.CATEGORIAS_DO_ANEXO_INT.some((c) => c.cod === a.categoria))) {
        return new aCasa.Recusa(400, 'Diga que documento é o anexo: receita, atestado, relatório médico, '
          + 'exame, encaminhamento, foto de documento ou outro.');
      }
      if (new Set(lista.map((a) => a.conteudo)).size < lista.length) {
        return new aCasa.Recusa(409, 'O mesmo arquivo está duas vezes nesta mensagem. Tire uma das cópias.');
      }
      /* O mesmo arquivo duas vezes é recusado, como no servidor (1622). */
      const repetido = i.diario.find((n: any) => aCasa.anexosDaNotaInt(n).some((x: any) => lista.some((a) => a.conteudo === x.conteudo)));
      if (repetido) {
        return new aCasa.Recusa(409, `Este mesmo arquivo já foi anexado a esta internação, no registro de `
          + `${String(repetido.dia).split('-').reverse().join('/')}, por ${repetido.por}. Não é preciso enviar de novo.`);
      }
      const idNota = `nota-${i.diario.length + 1}`;
      const anexos = lista.map((a, k) => {
        const cod = a.categoria;
        return { id: `${idNota}-anexo-${k + 1}`, nome: a.nomeArquivo || `anexo-${k + 1}`,
                 tipo: String(a.conteudo).startsWith('JVBER') ? 'application/pdf' : 'image/jpeg',
                 categoria: cod, categoriaRotulo: aCasa.CATEGORIAS_DO_ANEXO_INT.find((c) => c.cod === cod)?.label ?? null,
                 conteudo: a.conteudo };
      });
      const primeiro = anexos[0];
      i.diario.unshift({
        id: idNota, dia: aCasa.HOJE, tipo,
        tipoRotulo: aCasa.TIPOS_DE_NOTA_INT.find((t) => t.cod === tipo)?.label ?? tipo,
        texto: String(b.texto).trim(), temAnexo: !!primeiro, anexos,
        nomeDoArquivo: primeiro?.nome ?? null, por: aCasa.eu.fullName, cargo: aCasa.eu.role,
        categoria: primeiro?.categoria ?? null, categoriaRotulo: primeiro?.categoriaRotulo ?? null,
        tipoDoArquivo: primeiro?.tipo ?? null,
        em: new Date().toISOString(),
      });
      return { ok: true, id: idNota, anexos: anexos.length };
    }
    if (seg[3] === 'notes' && (seg[5] === 'anexo' || seg[5] === 'anexos') && metodo === 'GET') {
      const n = i.diario.find((x: any) => x.id === seg[4]);
      const lista = n ? aCasa.anexosDaNotaInt(n) : [];
      const a = seg[5] === 'anexos' ? lista.find((x: any) => x.id === seg[6]) : lista[0];
      if (!a) return new aCasa.Recusa(404, 'Este registro não tem anexo.');
      /* O que foi anexado nesta sessão volta como entrou; o que não tem conteúdo
         guardado volta como PDF fictício. */
      return { nome: a.nome ?? 'documento.pdf', tipo: a.tipo ?? 'application/pdf',
               conteudo: a.conteudo ?? btoa('%PDF-1.7 documento do hospital, fictício') };
    }
    if ((seg[3] === 'folha' && metodo === 'GET') || (seg[3] === 'export' && metodo === 'POST')) {
      if (!aCasa.QUEM_BAIXA_INT.includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403, 'O relatório da internação é baixado pela equipe técnica, pela '
          + 'coordenação e pelos líderes. Quem acompanha a internação consulta o diário na tela.');
      }
      const f = aCasa.folhaDaInternacaoMock(i, aCasa.eu);
      if (seg[3] === 'folha') return f;
      if (String(b.finalidade ?? '').trim().length < 10) {
        return new aCasa.Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
      }
      return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: aCasa.gerarDocx(f as any, timbreEmBytes()),
               aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a '
                 + 'finalidade e o horário. No sistema de verdade, as imagens e as páginas dos PDFs '
                 + 'anexados entram dentro do documento.' };
    }

    if (seg[3] === 'medications' && metodo === 'POST') {
      if (!String(b.medicamento ?? '').trim()) {
        return new aCasa.Recusa(400, 'Escreva qual medicamento o hospital administrou.');
      }
      i.medicacaoNoHospital.unshift({
        id: `intmed-${i.medicacaoNoHospital.length + 1}`, quando: new Date().toISOString(),
        medicamento: String(b.medicamento).trim(), dose: b.dose || null, via: b.via || null,
        observacao: b.observacao || null,
        /* A origem vai SEMPRE escrita, como no servidor. */
        origem: 'Administrada pelo hospital', registradoPor: aCasa.eu.fullName,
      });
      return { ok: true,
        aviso: 'Registrado como administrado PELO HOSPITAL. Ele entra no histórico de '
          + 'saúde da criança com essa origem, e não na grade da casa.' };
    }
    if (seg[3] === 'companion' && metodo === 'POST') {
      if (!aCasa.QUEM_ABRE_INT.includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403, 'Designar acompanhante é da equipe técnica e da coordenação.');
      }
      const escolhido = aCasa.EQUIPE_CASA.find((m: any) => m.id === b.userId);
      if (escolhido && !acompanhaCrianca(escolhido.cargo)) return new aCasa.Recusa(400, FRASE_NAO_ACOMPANHA);
      for (const a of i.acompanhantes) if (!a.ate) a.ate = aCasa.HOJE;
      /* A tela manda `userId`; o mock traduz para o nome, como o servidor faz
       * com `app_user_display_name`. */
      i.acompanhantes.unshift({
        id: `acomp-${i.acompanhantes.length + 1}`,
        quem: escolhido?.nome ?? String(b.quem ?? 'Educador'), de: aCasa.HOJE, ate: null,
        observacao: b.observacao || null, designadoPor: aCasa.eu.fullName,
      });
      return { ok: true };
    }
    if (seg[3] === 'close' && metodo === 'POST') {
      if (!aCasa.QUEM_ABRE_INT.includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403,
          'Abrir e encerrar internação é da equipe técnica e da coordenação.');
      }
      if (!['alta', 'transferencia_hospitalar', 'obito'].includes(String(b.desfecho))) {
        return new aCasa.Recusa(400, 'Informe como a internação terminou.');
      }
      i.status = 'encerrada';
      /* A alta fecha o período de quem acompanhava (fase 376, nursing/1800). */
      for (const a of i.acompanhantes) if (!a.ate || a.ate > aCasa.HOJE) a.ate = (a.de && a.de > aCasa.HOJE) ? a.de : aCasa.HOJE;
      i.ate = b.ate ? String(b.ate) : new Date().toISOString();
      i.desfecho = String(b.desfecho);
      i.observacaoDoDesfecho = b.observacao || null;
      i.encerradaPor = aCasa.eu.fullName;
      return { ok: true,
        aviso: b.desfecho === 'alta'
          ? 'Internação encerrada. A criança volta à chamada, à grade e à rotina da casa a '
            + 'partir de hoje. Confira com a Enfermagem se a medicação mudou no hospital.'
          : 'Internação encerrada.' };
    }
  }

  if (rota === '/people/contacts/kinds') {
    return {
      /* A mesma lista do servidor (fase 330): o vínculo no gênero da pessoa. */
      vinculos: VINCULOS_DO_CONTATO,
      /* Os dias e a nota da visita, como o servidor os manda (1500, regra 14). A
         lista vem do MESMO vocabulário do backend, e não de uma cópia: a
         numeração da semana errada aqui faria a demonstração ensinar terça no
         lugar de quarta. */
      dias: DIAS_DA_SEMANA,
      notaDaVisita: 'O dia e a hora são deste visitante, e não da casa: a avó que vem de '
        + 'ônibus vem no sábado de manhã, e o padrinho que trabalha vem à noite. Sai '
        + 'impresso na folha da guarita — quem está no portão às 21h de uma terça precisa '
        + 'dele para não ter de escolher entre barrar um familiar autorizado e deixar '
        + 'entrar quem não é da hora.',
      nota: 'O vínculo diz quem é, não quem vale mais. Contato com aproximação suspensa '
        + 'entra marcado, com o motivo — quem descobre isso às 23h descobre tarde.',
    };
  }

  /* ------- O que o plantão vê no perfil (fase 93) — as recusas do servidor ------- */
  if (rota.startsWith('/people/profile-fields') && metodo === 'GET') {
    return {
      podeDecidir: aCasa.DECIDE_CAMPOS.includes(aCasa.eu.role),
      campos: aCasa.CAMPOS_DO_PERFIL.map((c) => {
        const d = aCasa.CAMPOS_DESLIGADOS[c.code];
        return { ...c, visivel: !d, decisao: d ?? null };
      }),
      foraDoAlcance: aCasa.FORA_DO_ALCANCE,
    };
  }
  if (rota === '/people/profile-fields' && metodo === 'POST') {
    if (!aCasa.DECIDE_CAMPOS.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Ligar e desligar campos do perfil é da coordenação da casa.');
    }
    const campo = aCasa.CAMPOS_DO_PERFIL.find((c) => c.code === b.campo);
    if (!campo) {
      return new aCasa.Recusa(400, 'Este campo não está na lista do que pode ser ligado e desligado. '
        + `A lista é fechada: ${aCasa.CAMPOS_DO_PERFIL.map((c) => c.rotulo).join(', ')}.`);
    }
    if (typeof b.visivel !== 'boolean') return new aCasa.Recusa(400, 'Diga se o campo fica à vista do plantão ou não.');
    const motivo = String(b.motivo ?? '').trim();
    if (!b.visivel && motivo.length < 15) {
      return new aCasa.Recusa(400, 'Escreva por que este campo sai da vista do plantão. Quem estiver com a criança '
        + 'vai ler este motivo quando procurar o dado.');
    }
    if (b.visivel) delete aCasa.CAMPOS_DESLIGADOS[campo.code];
    else aCasa.CAMPOS_DESLIGADOS[campo.code] = { por: aCasa.eu.fullName, em: new Date().toISOString(), motivo };
    return { ok: true, aviso: b.visivel
      ? `${campo.rotulo}: à vista do plantão de novo.`
      : `${campo.rotulo}: fora da vista do plantão. Quem procurar o dado vai ler que a coordenação `
        + 'desligou, e o motivo — o campo não some sem explicação.' };
  }

  /* ---------------- As visitas (fase 160) — o portão e o perfil, com as recusas do servidor ---------------- */
  /* ---------------- O portão das oito casas (fase 354) ---------------- */
  /* Quem define o limite (06/12): a gestão e a Subgerência, a coordenação da casa (cada cópia é uma
     casa, e a coordenação de uma casa só pede à dela) e o líder da portaria. */
  const defineLimite = () => aCasa.eu.role === 'gestor_geral' || aCasa.eu.role === 'coordenador'
    || (aCasa.eu.role === 'portaria' && aCasa.LIDER_DA_PORTARIA.has(aCasa.eu.id) && !aCasa.DESATIVADOS.has(aCasa.eu.id));
  if (rota === '/people/portaria/casas' && metodo === 'GET') {
    const registra = aCasa.REGISTRA_VISITA.includes(aCasa.eu.role);
    if (registra) { aCasa.semearVisitas(); aCasa.semearEsperas(); }
    const lim = aCasa.limiteDeVisitas();
    const naHora = registra ? aCasa.entradasNestaHora() : 0;
    const hoje = aCasa.diaDaInstituicao(new Date().toISOString());
    return {
      podeDefinirLimite: registra && defineLimite(),
      podeRegistrarDesfecho: REGISTRA_O_DESFECHO.includes(aCasa.eu.role),
      podeVerMetricas: LE_METRICAS_DE_VISITA.includes(aCasa.eu.role),
      podeDecidirEspera: DECIDE_A_ESPERA.includes(aCasa.eu.role),
      casas: registra ? [{
        id: aCasa.CASA.id, codigo: aCasa.CASA.code, nome: aCasa.CASA.name, limitePorHora: lim, entradasNaHora: naHora,
        naCasaAgora: aCasa.VISITAS.filter((v) => !v.saiu).length,
        aguardando: aCasa.ESPERAS.filter((w) => !w.desfecho).length,
        visitasHoje: aCasa.VISITAS.filter((v) => aCasa.diaDaInstituicao(v.entrou) === hoje).length,
        horaCheia: lim !== null && naHora >= lim, podeDefinirLimite: defineLimite(),
      }] : [],
    };
  }
  if (rota === '/people/portaria/esperas' && metodo === 'GET') {
    if (!aCasa.REGISTRA_VISITA.includes(aCasa.eu.role)) return [];
    aCasa.semearEsperas();
    return aCasa.ESPERAS.filter((w) => !w.desfecho).map((w) => {
      const c = aCasa.acharContato(w.contatoId); const k = aCasa.todosKids().find((x) => x.id === w.kidId);
      return { id: w.id, casaId: aCasa.CASA.id, visitante: (c as any)?.nomeSocial || c?.nome || 'Visitante',
        acolhido: k?.nome ?? '', chegouEm: w.chegou, nota: w.nota, decisao: w.decisao,
        decididoEm: w.decidiu, decididoPor: w.decididoPor, notaDaCasa: w.notaDaCasa };
    });
  }
  if (rota === '/people/portaria/visitas-do-dia' && metodo === 'GET') {
    if (!aCasa.REGISTRA_VISITA.includes(aCasa.eu.role)) return new aCasa.Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    aCasa.semearVisitas(); aCasa.semearEsperas();
    const dia = q.get('dia') || aCasa.diaDaInstituicao(new Date().toISOString());
    return aCasa.VISITAS.filter((v) => aCasa.diaDaInstituicao(v.entrou) === dia && Date.parse(v.entrou) <= Date.now())
      .sort((x, y) => y.entrou.localeCompare(x.entrou)).map((v) => {
        const c = aCasa.acharContato(v.contatoId); const k = aCasa.todosKids().find((x) => x.id === v.kidId);
        return { id: v.id, visitante: (c as any)?.nomeSocial || c?.nome || 'Visitante',
          /* De quem hoje não pode entrar, a portaria não lê a criança (revisões da 356). */
          acolhido: aCasa.eu.role === 'portaria' && aCasa.impedido(c) ? null : (k?.nome ?? ''),
          entrouEm: v.entrou, saiuEm: v.saiu,
          minutos: Math.round(((v.saiu ? Date.parse(v.saiu) : Date.now()) - Date.parse(v.entrou)) / 60000),
          ...(() => {
            /* A portaria lê só a observação que a portaria escreveu (decisão de 06/12). */
            const daPortaria = (cargo: string | null | undefined, nome: string | null) =>
              cargo ? cargo === 'portaria' : nome === 'Paulo Brandão';
            const souPortaria = aCasa.eu.role === 'portaria';
            const ent = v.nota ?? null; const sai = (v as any).notaSaida ?? null;
            const escondeEnt = souPortaria && !!ent && !daPortaria(v.porCargo, v.por);
            const escondeSai = souPortaria && !!sai && !daPortaria(v.saidaCargo, v.saidaPor);
            return { notaEntrada: escondeEnt ? null : ent, notaSaida: escondeSai ? null : sai,
              notaEntradaDaCasa: escondeEnt, notaSaidaDaCasa: escondeSai };
          })(),
          excecao: !!v.excecao,
          pelaEspera: aCasa.ESPERAS.some((w) => w.visitaId === v.id) };
      });
  }
  if (rota === '/people/portaria/esperas' && metodo === 'POST') {
    const c = aCasa.REGISTRA_VISITA.includes(aCasa.eu.role) ? aCasa.acharContato(String(b.contatoId ?? '')) : null;
    if (!c || !c.autorizadoAVisitar) return new aCasa.Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    if (aCasa.impedido(c)) return new aCasa.Recusa(403, NAO_PODE_ENTRAR);
    if (String(b.documento ?? '').trim().length < 2) {
      return new aCasa.Recusa(400, 'Diga qual documento foi conferido no portão (ex.: RG, CPF).');
    }
    if (String(b.documento).trim().length > 60) {
      return new aCasa.Recusa(400, 'O documento conferido passa do tamanho. Escreva só o tipo e o número.');
    }
    if (String(b.nota ?? '').trim().length > 500) return new aCasa.Recusa(400, aCasa.MUITO_LONGO_NO_PORTAO);
    if (aCasa.VISITAS.some((v) => v.contatoId === c.id && !v.saiu)) {
      return new aCasa.Recusa(409, 'Este visitante já está com uma visita aberta. Registre a saída antes.');
    }
    aCasa.semearEsperas();
    if (aCasa.ESPERAS.some((w) => w.contatoId === c.id && !w.desfecho)) {
      return new aCasa.Recusa(409, 'Este visitante já está aguardando a casa.');
    }
    const fora = aCasa.foraDoCombinado(c);
    if (fora) return new aCasa.Recusa(403, `${fora} A entrada fora do combinado só com exceção da coordenação, da equipe técnica ou do líder.`);
    const lim = aCasa.limiteDeVisitas();
    if (lim === null || aCasa.entradasNestaHora() < lim) {
      return new aCasa.Recusa(409, 'A hora desta casa ainda tem lugar. Registre a entrada.');
    }
    const kidId = aCasa.todosKids().find((k) => aCasa.contatosDe(k.id).includes(c))?.id ?? '';
    const w = { id: `esp-${aCasa.uid()}`, kidId, contatoId: c.id, documento: String(b.documento).trim(),
      nota: String(b.nota ?? '').trim() || null, chegou: new Date().toISOString(), por: aCasa.eu.fullName, porId: aCasa.eu.id,
      decisao: null, decidiu: null, decididoPor: null, notaDaCasa: null, desfecho: null, desfechoEm: null, visitaId: null };
    aCasa.ESPERAS.push(w);
    return { id: w.id, aviso: 'A casa foi avisada. A pessoa aguarda, e a resposta aparece aqui.' };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'esperas' && seg[4] === 'decisao' && metodo === 'POST') {
    aCasa.semearEsperas();
    const w = aCasa.REGISTRA_VISITA.includes(aCasa.eu.role) ? aCasa.ESPERAS.find((x) => x.id === seg[3]) : undefined;
    if (!w) return new aCasa.Recusa(404, 'Esta espera não foi encontrada.');
    if (typeof b.liberar !== 'boolean') return new aCasa.Recusa(400, 'Diga se a visita está liberada ou não.');
    if (!DECIDE_A_ESPERA.includes(aCasa.eu.role)) return new aCasa.Recusa(403, 'Quem libera a visita é a equipe da casa.');
    if (w.desfecho) return new aCasa.Recusa(409, 'Esta espera já terminou.');
    if (w.decisao) return new aCasa.Recusa(409, 'A casa já respondeu sobre esta espera.');
    if (!aCasa.esperaDeHoje(w.chegou)) return new aCasa.Recusa(409, aCasa.ESPERA_VENCIDA);
    const nota = String(b.nota ?? '').trim();
    if (nota.length > 500) return new aCasa.Recusa(400, aCasa.MUITO_LONGO_NO_PORTAO);
    if (!b.liberar && nota.length < 5) {
      return new aCasa.Recusa(400, 'Para não liberar, escreva o motivo. A portaria vai dizer à pessoa.');
    }
    w.decisao = b.liberar ? 'liberada' : 'nao_liberada'; w.decidiu = new Date().toISOString();
    w.decididoPor = aCasa.eu.fullName; w.notaDaCasa = nota || null;
    return { ok: true, aviso: b.liberar ? 'Visita liberada. A portaria registra a entrada.'
      : 'Visita não liberada, com o seu motivo. A portaria avisa a pessoa.' };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'esperas' && seg[4] === 'desfecho' && metodo === 'POST') {
    aCasa.semearEsperas();
    const w = aCasa.REGISTRA_VISITA.includes(aCasa.eu.role) ? aCasa.ESPERAS.find((x) => x.id === seg[3]) : undefined;
    if (!w) return new aCasa.Recusa(404, 'Esta espera não foi encontrada.');
    if (!REGISTRA_O_DESFECHO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem registra se a pessoa entrou ou foi embora é a portaria.');
    }
    if (typeof b.entrou !== 'boolean') return new aCasa.Recusa(400, 'Diga se a pessoa entrou ou foi embora.');
    if (w.desfecho) return new aCasa.Recusa(409, 'Esta espera já terminou.');
    if (String(b.nota ?? '').trim().length > 500) return new aCasa.Recusa(400, aCasa.MUITO_LONGO_NO_PORTAO);
    if (b.entrou && w.decisao !== 'liberada') return new aCasa.Recusa(403, 'A casa ainda não liberou esta visita.');
    if (b.entrou && !aCasa.esperaDeHoje(w.chegou)) return new aCasa.Recusa(409, aCasa.ESPERA_VENCIDA);
    if (b.entrou) {
      /* O que valia quando a pessoa chegou, conferido de novo na hora de entrar (fase 355). */
      const c = aCasa.acharContato(w.contatoId);
      if (!c || !c.autorizadoAVisitar) {
        return new aCasa.Recusa(403, 'A autorização de visita desta pessoa mudou depois que a casa liberou. Fale com a casa.');
      }
      const fora = aCasa.foraDoCombinado(c);
      if (fora) return new aCasa.Recusa(403, `${fora} A entrada fora do combinado só com exceção da coordenação, da equipe técnica ou do líder.`);
    }
    w.desfecho = b.entrou ? 'entrou' : 'foi_embora'; w.desfechoEm = new Date().toISOString();
    if (b.entrou) {
      if (aCasa.VISITAS.some((v) => v.contatoId === w.contatoId && !v.saiu)) {
        w.desfecho = null; w.desfechoEm = null;
        return new aCasa.Recusa(409, 'Este visitante já está com uma visita aberta. Registre a saída antes.');
      }
      const v = { id: `vis-${aCasa.uid()}`, kidId: w.kidId, contatoId: w.contatoId, documento: w.documento,
        entrou: w.desfechoEm, saiu: null as string | null, por: aCasa.eu.fullName, porCargo: aCasa.eu.role, saidaPor: null as string | null,
        nota: String(b.nota ?? '').trim() || w.nota, excecao: null, corrigida: false };
      aCasa.VISITAS.push(v); w.visitaId = v.id;
      return { ok: true, visitaId: v.id, aviso: 'Entrada registrada, liberada pela casa.' };
    }
    return { ok: true, visitaId: null, aviso: 'Registrado que a pessoa foi embora.' };
  }
  if (rota === '/people/portaria/limite' && metodo === 'POST') {
    if (!defineLimite()) {
      return new aCasa.Recusa(403, 'O limite de visitas por hora desta casa é da gestão, da coordenação dela e do líder da portaria.');
    }
    if (b.porHora !== null && b.porHora !== undefined && typeof b.porHora !== 'number') {
      return new aCasa.Recusa(400, 'O limite vai de 1 a 60 visitas por hora, ou fica sem limite.');
    }
    if (String(b.motivo ?? '').trim().length > 300) return new aCasa.Recusa(400, aCasa.MUITO_LONGO_NO_PORTAO);
    const por = b.porHora === null || b.porHora === undefined ? null : Number(b.porHora);
    if (por !== null && (!Number.isInteger(por) || por < 1 || por > 60)) {
      return new aCasa.Recusa(400, 'O limite vai de 1 a 60 visitas por hora, ou fica sem limite.');
    }
    aCasa.LIMITES_DE_VISITA.push({ porHora: por, motivo: String(b.motivo ?? '').trim() || null, por: aCasa.eu.fullName,
      em: new Date().toISOString() });
    return { ok: true, aviso: por === null ? 'Esta casa fica sem limite de visitas por hora.'
      : `Limite de ${por} ${por === 1 ? 'visita' : 'visitas'} por hora nesta casa.` };
  }
  if (rota === '/people/portaria/metricas' && metodo === 'GET') {
    if (!LE_METRICAS_DE_VISITA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'As métricas das visitas são da portaria, da coordenação e da gestão.');
    }
    aCasa.semearVisitas(); aCasa.semearEsperas();
    const ate = q.get('ate') || aCasa.HOJE;
    const de = q.get('de') || (() => { const d = new Date(`${ate}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 29); return d.toISOString().slice(0, 10); })();
    if (de > ate) return new aCasa.Recusa(400, 'Escolha um período de até um ano, com o início antes do fim.');
    const no = (iso: string) => { const d = aCasa.diaDaInstituicao(iso); return d >= de && d <= ate && Date.parse(iso) <= Date.now(); };
    const vs = aCasa.VISITAS.filter((v) => no(v.entrou));
    const ws = aCasa.ESPERAS.filter((w) => no(w.chegou));
    const fechadas = vs.filter((v) => v.saiu).map((v) => (Date.parse(v.saiu!) - Date.parse(v.entrou)) / 60000);
    const porHora = new Map<number, number>(); const porDia = new Map<number, number>();
    for (const v of vs) {
      const h = aCasa.horaDaInstituicao(v.entrou); porHora.set(h, (porHora.get(h) ?? 0) + 1);
      const d = new Date(`${aCasa.diaDaInstituicao(v.entrou)}T12:00:00Z`).getUTCDay(); porDia.set(d, (porDia.get(d) ?? 0) + 1);
    }
    const pico = [...porHora.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0];
    return {
      de, ate,
      casas: [{ casaId: aCasa.CASA.id, visitas: vs.length,
        minutosMedio: fechadas.length ? Math.round(fechadas.reduce((a, x) => a + x, 0) / fechadas.length) : null,
        minutosMaisLonga: fechadas.length ? Math.round(Math.max(...fechadas)) : null,
        comObservacao: vs.filter((v) => v.nota || (v as any).notaSaida).length,
        excecoes: vs.filter((v) => v.excecao).length, esperas: ws.length,
        liberadas: ws.filter((w) => w.decisao === 'liberada').length,
        naoLiberadas: ws.filter((w) => w.decisao === 'nao_liberada').length,
        foramEmbora: ws.filter((w) => w.desfecho === 'foi_embora').length,
        horaDePico: pico ? pico[0] : null, visitasNoPico: pico ? pico[1] : 0 }],
      porHora: [...porHora.entries()].map(([hora, visitas]) => ({ casaId: aCasa.CASA.id, hora, visitas })),
      porDiaDaSemana: [...porDia.entries()].map(([dia, visitas]) => ({ casaId: aCasa.CASA.id, dia, visitas })),
    };
  }
  if (rota === '/people/portaria/quem-nao-entra' && metodo === 'GET') {
    if (!aCasa.REGISTRA_VISITA.includes(aCasa.eu.role)) return new aCasa.Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    const pessoas = aCasa.todosKids().flatMap((k) => aCasa.contatosDe(k.id).filter((c: any) => aCasa.impedido(c)))
      .map((c: any) => ({ contatoId: c.id, nome: c.nome, nomeSocial: c.nomeSocial ?? null,
                         temFoto: !!c.temFoto, ate: c.impedimento.ate ?? null }))
      .sort((a, z) => a.nome.localeCompare(z.nome, 'pt-BR'));
    return { pessoas };
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && (seg[3] === 'impedir' || (seg[3] === 'impedimento' && seg[4] === 'encerrar'))
      && metodo === 'POST') {
    const c = aCasa.acharContato(seg[2]);
    if (!c || aCasa.eu.role === 'portaria' || aCasa.eu.role === 'cozinha') return new aCasa.Recusa(404, 'Contato não encontrado, ou fora do seu alcance.');
    if (!MARCA_QUEM_NAO_ENTRA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Marcar quem não pode entrar é da equipe técnica e da coordenação.');
    }
    const motivo = String(b.motivo ?? '').trim();
    if (seg[3] === 'impedir') {
      if (motivo.length < 10) return new aCasa.Recusa(400, 'Escreva por que esta pessoa não pode entrar (pelo menos 10 caracteres). Só a equipe técnica e a coordenação leem.');
      if (motivo.length > 500) return new aCasa.Recusa(400, 'O motivo passa de 500 caracteres.');
      const ate = String(b.ate ?? '') || null;
      if (ate && !/^\d{4}-\d{2}-\d{2}$/.test(ate)) return new aCasa.Recusa(400, 'A data de até quando não é uma data.');
      if (ate && ate < aCasa.diaDaInstituicao(new Date().toISOString())) return new aCasa.Recusa(400, 'A data de até quando já passou.');
      if (aCasa.impedido(c)) return new aCasa.Recusa(409, 'Esta pessoa já está marcada como quem não pode entrar.');
      const agora = new Date().toISOString();
      c.impedimentos = [...(c.impedimentos ?? []), ...(c.impedimento ? [{ ...c.impedimento, fim: agora, motivoDoFim: 'Venceu, e um novo impedimento foi marcado.' }] : [])];
      c.impedimento = { ate, desde: agora, por: aCasa.eu.fullName, motivo };
      /* Quem aguardava a casa vai embora (revisões da 356). */
      aCasa.semearEsperas();
      for (const w of aCasa.ESPERAS.filter((x) => x.contatoId === c.id && !x.desfecho)) {
        w.desfecho = 'foi_embora'; w.desfechoEm = agora; (w as any).notaDoDesfecho = 'Encerrada: a pessoa não pode entrar nesta casa.';
      }
      return { ok: true };
    }
    if (!c.impedimento) return new aCasa.Recusa(404, 'Esta pessoa não está marcada como quem não pode entrar.');
    if (motivo.length < 10) return new aCasa.Recusa(400, 'Escreva por que a pessoa volta a poder entrar (pelo menos 10 caracteres).');
    if (motivo.length > 500) return new aCasa.Recusa(400, 'O motivo passa de 500 caracteres.');
    c.impedimentos = [...(c.impedimentos ?? []), { ...c.impedimento, fim: new Date().toISOString(), motivoDoFim: motivo, encerrouPor: aCasa.eu.fullName }];
    c.impedimento = null;
    return { ok: true };
  }
  if (rota === '/people/portaria/hoje' && metodo === 'GET') {
    if (!aCasa.REGISTRA_VISITA.includes(aCasa.eu.role)) return new aCasa.Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    aCasa.semearVisitas();
    /* Fase 277: a lista vem com o CPF e o RG escondidos para todos; o inteiro sai
       um visitante por vez, pela rota do documento logo abaixo, como no servidor. */
    const visitantes = aCasa.todosKids().slice().sort((a, z) => a.nome.localeCompare(z.nome)).flatMap((k) =>
      aCasa.contatosDe(k.id).filter((c) => (c.ativo && c.autorizadoAVisitar && !c.restrito && !aCasa.impedido(c))
        || aCasa.VISITAS.some((v) => v.contatoId === c.id && !v.saiu)).map((c) => {
        const aberta = aCasa.VISITAS.find((v) => v.contatoId === c.id && !v.saiu);
        return {
          contatoId: c.id, nome: c.nome, nomeSocial: (c as any).nomeSocial ?? null,
          vinculoRotulo: c.vinculoRotulo,
          cpf: c.cpf ? aCasa.cpfParaTela(c.cpf, 'educador') : null,
          rg: (c as any).rg ? `${'•'.repeat(Math.max(String((c as any).rg).replace(/\D/g, '').length - 3, 0))}${String((c as any).rg).replace(/\D/g, '').slice(-3)}` : null,
          temFoto: c.temFoto, acolhido: k.nome,
          dias: c.visita?.dias?.length ? aCasa.diasEscritos(c.visita.dias) : null,
          de: c.visita?.de ?? null, ate: c.visita?.ate ?? null,
          validoDe: (c as any).validoDe ?? null, validoAte: (c as any).validoAte ?? null, observacao: c.visita?.observacao ?? null,
          foraDoCombinado: aCasa.impedido(c) ? 'Não pode entrar nesta casa. Registre a saída e chame a equipe da casa.' : aCasa.foraDoCombinado(c),
          visitaAberta: aberta ? { id: aberta.id, entrouEm: aberta.entrou } : null,
        };
      }));
    return { podeAbrirExcecao: aCasa.ABRE_EXCECAO.includes(aCasa.eu.role),
             podeGerarFolha: aCasa.ESCREVE_CONTATO.includes(aCasa.eu.role),
             podeAnexarFoto: QUEM_POE_FOTO.includes(aCasa.eu.role),
             podeVerCpfInteiro: QUEM_VE_CPF_INTEIRO.includes(aCasa.eu.role), visitantes };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'visitante' && seg[4] === 'cpf' && metodo === 'POST') {
    if (!QUEM_VE_CPF_INTEIRO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O CPF inteiro do visitante é visto pela portaria, pela equipe técnica ou pela coordenação.');
    }
    const c = aCasa.acharContato(seg[3]);
    if (!c || !c.autorizadoAVisitar || !c.ativo || aCasa.impedido(c)) return new aCasa.Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    return { cpf: c.cpf ?? null, rg: (c as any).rg ?? null, aviso: 'A abertura ficou registrada com o seu nome.' };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'visitante' && seg[4] === 'foto') {
    const c = aCasa.REGISTRA_VISITA.includes(aCasa.eu.role) ? aCasa.acharContato(seg[3]) : null;
    if (!c || !((c.autorizadoAVisitar && c.ativo) || aCasa.impedido(c))) return new aCasa.Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    if (!c.foto) return new aCasa.Recusa(404, 'Este visitante ainda não tem foto.');
    return { nome: 'visitante', tipo: /^data:([^;]+)/.exec(c.foto)?.[1] ?? 'image/png',
             conteudo: c.foto.replace(/^data:[^;]+;base64,/, '') };
  }
  if (rota === '/people/portaria/visitas' && metodo === 'POST') {
    const c = aCasa.REGISTRA_VISITA.includes(aCasa.eu.role) ? aCasa.acharContato(String(b.contatoId ?? '')) : null;
    if (!c || !c.autorizadoAVisitar) return new aCasa.Recusa(404, 'Visitante não encontrado, ou fora do seu alcance.');
    if (aCasa.impedido(c)) return new aCasa.Recusa(403, NAO_PODE_ENTRAR);
    if (String(b.documento ?? '').trim().length < 2) {
      return new aCasa.Recusa(400, 'Diga qual documento foi conferido no portão (ex.: RG, CPF).');
    }
    if (aCasa.VISITAS.some((v) => v.contatoId === c.id && !v.saiu)) {
      return new aCasa.Recusa(409, 'Este visitante já está com uma visita aberta. Registre a saída antes.');
    }
    /* Quem aguarda a casa entra pela espera, não por fora dela (fase 355). */
    aCasa.semearEsperas();
    if (aCasa.ESPERAS.some((w) => w.contatoId === c.id && !w.desfecho)) {
      return new aCasa.Recusa(409, 'Este visitante já está aguardando a casa.');
    }
    const fora = aCasa.foraDoCombinado(c);
    const excecao = String(b.excecao ?? '').trim();
    if (fora && !aCasa.ABRE_EXCECAO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, `${fora} A entrada fora do combinado só com exceção da coordenação, `
        + 'da equipe técnica ou do líder.');
    }
    if (fora && excecao.length < 10) {
      return new aCasa.Recusa(400, `${fora} Para abrir a exceção, escreva o motivo (pelo menos 10 `
        + 'caracteres). Ele fica registrado.');
    }
    /* A hora cheia (fase 354): depois do combinado, como o servidor. A exceção é a casa decidindo
       (06/12): não é barrada pela hora cheia, e conta na hora. */
    const lim = aCasa.limiteDeVisitas();
    if (!fora && lim !== null && aCasa.entradasNestaHora() >= lim) {
      return new aCasa.Recusa(409, `A casa já recebeu ${lim} ${lim === 1 ? 'visita' : 'visitas'} nesta hora, que é o limite. `
        + 'Registre que a pessoa aguarda, e a casa decide se ela entra.');
    }
    const kidId = aCasa.todosKids().find((k) => aCasa.contatosDe(k.id).includes(c))?.id ?? '';
    const v = { id: `vis-${aCasa.uid()}`, kidId, contatoId: c.id, documento: String(b.documento).trim(),
                entrou: new Date().toISOString(), saiu: null as string | null, por: aCasa.eu.fullName, porCargo: aCasa.eu.role,
                saidaPor: null as string | null, nota: String(b.nota ?? '').trim() || null,
                excecao: fora ? excecao : null, corrigida: false };
    aCasa.VISITAS.push(v);
    return { id: v.id, excecao: !!fora, aviso: fora
      ? 'Entrada registrada como EXCEÇÃO, com o seu motivo. Fica no histórico da visita.'
      : 'Entrada registrada, com o documento conferido e o horário.' };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'visitas' && seg[4] === 'saida'
      && metodo === 'POST') {
    const v = aCasa.REGISTRA_VISITA.includes(aCasa.eu.role) ? aCasa.VISITAS.find((x) => x.id === seg[3]) : undefined;
    if (!v) return new aCasa.Recusa(404, 'Visita não encontrada.');
    if (v.saiu) return new aCasa.Recusa(409, 'Esta visita já foi encerrada.');
    v.saiu = new Date().toISOString(); v.saidaPor = aCasa.eu.fullName; v.saidaCargo = aCasa.eu.role;
    (v as any).notaSaida = String(b.nota ?? '').trim() || null;
    const min = Math.round((Date.parse(v.saiu) - Date.parse(v.entrou)) / 60000);
    return { saiuEm: v.saiu, minutos: min, aviso: `Saída registrada. A visita durou ${aCasa.duracaoDaVisita(min)}.` };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'visitas' && seg[4] === 'correcao'
      && metodo === 'POST') {
    if (!aCasa.ABRE_EXCECAO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Corrigir uma visita é da coordenação, da equipe técnica ou do líder.');
    }
    const v = aCasa.VISITAS.find((x) => x.id === seg[3]);
    if (!v) return new aCasa.Recusa(404, 'Visita não encontrada.');
    const e = Date.parse(String(b.entrada ?? '')); const s = Date.parse(String(b.saida ?? ''));
    if (Number.isNaN(e) || Number.isNaN(s)) return new aCasa.Recusa(400, 'Informe a entrada e a saída, com dia e hora.');
    if (String(b.motivo ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Escreva o motivo da correção (pelo menos 10 caracteres).');
    }
    if (s < e) return new aCasa.Recusa(400, 'A saída não pode ser antes da entrada.');
    if (s > Date.now()) return new aCasa.Recusa(400, 'A saída não pode estar no futuro.');
    const antes = { entrouEm: v.entrou, saiuEm: v.saiu };
    v.entrou = new Date(e).toISOString(); v.saiu = new Date(s).toISOString();
    v.saidaPor = v.saidaPor ?? aCasa.eu.fullName; v.corrigida = true;
    v.correcoes = [...(v.correcoes ?? []), {
      antes, depois: { entrouEm: v.entrou, saiuEm: v.saiu },
      motivo: String(b.motivo).trim(), por: aCasa.eu.fullName, em: new Date().toISOString() }];
    return { ok: true, aviso: 'Visita corrigida. O horário anterior e o motivo ficam no histórico dela.' };
  }
  if (seg[0] === 'people' && seg[2] === 'visitas' && seg.length === 3 && metodo === 'GET') {
    if (aCasa.eu.role === 'portaria' || aCasa.eu.role === 'cozinha') {
      return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    }
    aCasa.semearVisitas();
    const r = aCasa.visitasDaCrianca(seg[1], q.get('de') ?? undefined, q.get('ate') ?? undefined);
    /* HÁ QUANTO TEMPO A FAMÍLIA NÃO VISITA (fase 271), pela regra do servidor:
       só para quem lê a área restrita, e só no perfil desta criança. */
    if (!QUEM_LE_O_ULTIMO_CONTATO.includes(aCasa.eu.role)) return r;
    const diaDe = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
      year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
    const visita = aCasa.VISITAS.filter((v) => v.kidId === seg[1]
        && (aCasa.acharContato(v.contatoId) as any)?.vinculo !== VINCULO_QUE_NAO_CONTA)
      .map((v) => diaDe(v.entrou)).sort().pop() ?? null;
    const convivencia = aCasa.CONVIVENCIAS.filter((f) => f.personId === seg[1])
      .map((f) => diaDe(f.saiuEm)).sort().pop() ?? null;
    /* Os encontros e visitas da família do perfil também contam (fase 368), como no servidor. */
    const daFamilia = (aCasa.ENCONTROS_E_VISITAS[seg[1]] ?? []).filter((e) => e.tipo !== 'visita_institucional');
    const ultimo = (l: (string | null)[]) => l.filter((x): x is string => !!x).sort().pop() ?? null;
    return { ...r, ultimoContato: ultimoContato(
      ultimo([visita, ...daFamilia.filter((e) => e.local === 'na_casa').map((e) => e.dia)]),
      ultimo([convivencia, ...daFamilia.filter((e) => e.local !== 'na_casa').map((e) => e.dia)]),
      aCasa.ACOLHIMENTOS[seg[1]]?.ingressoEm ?? null, aCasa.HOJE) };
  }
  if (seg[0] === 'people' && seg[2] === 'visitas' && seg[3] === 'export' && metodo === 'POST') {
    if (aCasa.eu.role === 'portaria' || aCasa.eu.role === 'cozinha') {
      return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const d = aCasa.visitasDaCrianca(seg[1], b.de, b.ate);
    const k = aCasa.todosKids().find((x) => x.id === seg[1]);
    /* A convivência familiar no período (fase 330), como o servidor. */
    const diaSP = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
      year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
    const horaSP = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo',
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const convs = aCasa.CONVIVENCIAS.filter((x) => x.personId === seg[1] && diaSP(x.saiuEm) <= d.periodo.ate
      && diaSP(x.voltouEm ?? new Date().toISOString()) >= d.periodo.de)
      .sort((a, b2) => a.saiuEm.localeCompare(b2.saiuEm));
    const f = {
      titulo: 'Relatório de visitas', subtitulo: k?.nome ?? '',
      identificacao: [
        { rotulo: 'Período', valor: `${d.periodo.de.split('-').reverse().join('/')} a ${d.periodo.ate.split('-').reverse().join('/')}` },
        { rotulo: 'Visitas no período', valor: String(d.contagem.noPeriodo) },
        { rotulo: 'Convivências familiares no período', valor: String(convs.length) },
      ],
      secoes: [
        { titulo: 'Visitantes no período', tabela: { cabecalho: ['Visitante', 'Vínculo', 'Visitas', 'Tempo total'],
          linhas: d.visitantes.map((v) => [v.nome, v.vinculo, String(v.visitas), aCasa.duracaoDaVisita(v.minutos)]) } },
        { titulo: 'Registro das visitas', tabela: { cabecalho: ['Visitante', 'Entrada', 'Saída', 'Duração', 'Registrado por'],
          linhas: d.visitas.slice().reverse().map((v) => [v.visitante, new Date(v.entrouEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
            v.saiuEm ? new Date(v.saiuEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—',
            v.minutos == null ? 'em andamento' : aCasa.duracaoDaVisita(v.minutos), v.entradaPor]) } },
        { titulo: 'Convivência familiar no período', ...(convs.length
          ? { tabela: { cabecalho: ['Com quem', 'Vínculo', 'Saída', 'Volta'],
              linhas: convs.map((x) => [x.comQuem, x.vinculo || '—', horaSP(x.saiuEm), x.voltouEm ? horaSP(x.voltouEm) : 'em andamento']) } }
          : { paragrafos: ['Não houve saída com a família no período.'] }) },
      ],
      geradoPor: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role), assinatura: true,
      ressalva: 'As visitas e as saídas com a família registram a convivência no período e devem '
        + 'ser lidas junto ao acompanhamento da equipe técnica com a família.',
    };
    return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: aCasa.gerarDocx(f as any, timbreEmBytes()),
             aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a '
               + 'finalidade e o horário.' };
  }

  /* ---------------- A portaria (fase 92) — as mesmas recusas do servidor ---------------- */
  if (rota.startsWith('/people/portaria/folha') && metodo === 'GET') {
    if (!aCasa.ESCREVE_CONTATO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A folha da portaria é gerada pela equipe técnica ou pela coordenação. '
        + 'É quem responde por quem está autorizado nela.');
    }
    return aCasa.folhaDaPortaria(aCasa.eu);
  }
  if (rota === '/people/portaria/export' && metodo === 'POST') {
    if (!aCasa.ESCREVE_CONTATO.includes(aCasa.eu.role)) return new aCasa.Recusa(403, 'A folha da portaria é gerada pela equipe técnica ou pela coordenação.');
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const f = aCasa.folhaDaPortaria(aCasa.eu);
    return {
      nomeArquivo: nomeDaFolha(f.titulo),
      conteudoBase64: aCasa.gerarDocx(f as any, timbreEmBytes()),
      aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, '
        + 'a finalidade e o horário. (No protótipo as fotos saem como a marca "foto".)',
    };
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'visit' && metodo === 'POST') {
    if (!aCasa.ESCREVE_CONTATO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Autorizar visita é da equipe técnica e da coordenação. É quem responde por quem entra.');
    }
    const c = aCasa.acharContato(seg[2]);
    if (!c) return new aCasa.Recusa(404, 'Contato não encontrado, ou fora do seu alcance.');
    const cpf = String(b.cpf ?? '').replace(/\D/g, '');
    if (cpf && !aCasa.cpfConfere(cpf)) {
      return new aCasa.Recusa(400, 'Este CPF não confere. Os dígitos verificadores não batem. Confira no documento.');
    }
    if (b.autorizado && c.restrito) {
      return new aCasa.Recusa(400, 'Este contato tem aproximação restrita e não pode ser autorizado a visitar. '
        + 'Se a restrição deixou de valer, isso se resolve com a equipe técnica antes.');
    }
    if (b.autorizado && !c.ativo) return new aCasa.Recusa(400, 'Este contato foi encerrado. Um contato encerrado não visita.');

    /*
     * O QUANDO E O MOTIVO (1500, regra 14 nos dois sentidos).
     *
     * As recusas são as MESMAS do servidor, com as mesmas frases. Um servidor de
     * mentira que aceitasse autorizar sem horário ensinaria que o campo é
     * decorativo, e quem aplicasse o roteiro descobriria o contrário na frente da
     * equipe.
     */
    const motivo = String(b.motivo ?? '').trim();
    if (!b.autorizado && motivo.length < 10) {
      return new aCasa.Recusa(400, 'Escreva por que este contato sai da folha da portaria. Quem chegar ao '
        + 'portão daqui a seis meses vai ouvir "não está na folha", e é esta frase que responde.');
    }
    const dias: number[] = Array.isArray(b.dias)
      ? [...new Set((b.dias as any[]).map(Number))].sort((x, y) => x - y) : [];
    const informouJanela = b.dias !== undefined || b.de !== undefined
      || b.ate !== undefined || b.observacao !== undefined;
    if (dias.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
      return new aCasa.Recusa(400, 'Dia de visita fora da semana. Escolha de domingo a sábado.');
    }
    const de = String(b.de ?? '').trim(); const ate = String(b.ate ?? '').trim();
    if ((de === '') !== (ate === '')) {
      return new aCasa.Recusa(400, 'A faixa de visita é inteira: hora de início E de fim. Só o começo '
        + 'não diz nada a quem está na guarita.');
    }
    if (de && ate && de >= ate) {
      return new aCasa.Recusa(400, 'A visita termina depois de começar. Confira as duas horas.');
    }
    if (dias.length > 0 && !de) return new aCasa.Recusa(400, 'Escolha também a faixa de horário desses dias.');
    if (dias.length === 0 && de) return new aCasa.Recusa(400, 'Escolha em que dias vale essa faixa de horário.');
    /* A regra é sobre o RESULTADO: reautorizar não pede o horário de novo se ele
       já está guardado. */
    const ficaComHorario = informouJanela ? dias.length > 0 : Boolean(c.visita?.dias?.length);
    if (b.autorizado && !ficaComHorario) {
      return new aCasa.Recusa(400, 'Escolha em que dias este visitante pode vir, e a faixa de horário. '
        + 'A folha da guarita sai com isso, sem ele, quem está no portão às 21h de uma terça tem '
        + 'de escolher entre barrar um familiar autorizado e deixar entrar fora da hora.');
    }

    c.autorizadoAVisitar = !!b.autorizado;
    c.autorizacao = b.autorizado ? { por: aCasa.eu.fullName, em: new Date().toISOString() } : null;
    if (b.cpf !== undefined) c.cpf = cpf || null;
    /* Fase 160 — como no servidor, só muda o que veio. */
    if (b.validoDe && b.validoAte && String(b.validoAte) < String(b.validoDe)) {
      return new aCasa.Recusa(400, 'O fim da validade não pode ser antes do início.');
    }
    const cx = c as any;
    if (b.rg !== undefined) cx.rg = String(b.rg).trim() || null;
    if (b.nomeSocial !== undefined) cx.nomeSocial = String(b.nomeSocial).trim() || null;
    if (b.validoDe !== undefined) cx.validoDe = b.validoDe || null;
    if (b.validoAte !== undefined) cx.validoAte = b.validoAte || null;
    if (informouJanela) {
      c.visita = dias.length
        ? { dias, de, ate, observacao: String(b.observacao ?? '').trim() || null }
        : null;
    }
    /* Append-only, como no servidor: a retirada de hoje não apaga a de março. */
    aCasa.HISTORICO_DA_VISITA.push({
      contatoId: c.id, autorizado: !!b.autorizado, motivo: motivo || null,
      por: aCasa.eu.fullName, em: new Date().toISOString(),
    });
    return { ok: true, aviso: b.autorizado
      ? 'Autorizado a visitar, com o dia e a hora combinados. Ele entra na próxima folha da '
        + 'portaria que for gerada — a que está na guarita não muda sozinha.'
      : 'Autorização retirada, com o motivo registrado. Gere uma folha nova para a portaria: '
        + 'a impressa ainda tem o nome.' };
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'visit-history'
      && metodo === 'GET') {
    /* Para o educador a lista volta VAZIA, como no servidor: ele lê a lista de
       contatos, e não o juízo sobre por que um familiar saiu dela. */
    if (!aCasa.ESCREVE_CONTATO.includes(aCasa.eu.role)) return [];
    return aCasa.HISTORICO_DA_VISITA.filter((h) => h.contatoId === seg[2])
      .slice().reverse()
      .map((h, i) => ({ id: `cvc-${i}`, autorizado: h.autorizado, motivo: h.motivo,
                        por: h.por, em: h.em }));
  }
  /* Tirar a foto do familiar (fase 274): com o motivo, e a de antes no histórico. */
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'photo' && seg[4] === 'retirar' && metodo === 'POST') {
    const c = aCasa.acharContato(seg[2]);
    if (!c) return new aCasa.Recusa(404, 'Contato não encontrado, ou fora do seu alcance.');
    if (!QUEM_POE_FOTO.includes(aCasa.eu.role)) return new aCasa.Recusa(403, 'A foto é tirada pela equipe técnica ou pela coordenação.');
    if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva o motivo para tirar a foto.');
    if (!c.foto) return new aCasa.Recusa(400, 'Não há foto para tirar.');
    aCasa.HISTORICO_DA_FOTO.push({ de: `c:${c.id}`, acao: 'retirada', antes: c.foto, por: aCasa.eu.id, em: new Date().toISOString(),
                             motivo: String(b.motivo).trim() });
    c.foto = undefined; c.temFoto = false;
    return { ok: true, aviso: 'Foto tirada. Ela continua guardada no histórico, com o motivo.' };
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'photo' && seg.length === 4) {
    const c = aCasa.acharContato(seg[2]);
    if (!c) return new aCasa.Recusa(404, 'Contato não encontrado, ou fora do seu alcance.');
    if (metodo === 'POST') {
      if (!QUEM_POE_FOTO.includes(aCasa.eu.role)) return new aCasa.Recusa(403, 'A foto do familiar é posta pela equipe técnica ou pela coordenação.');
      if (c.foto) aCasa.HISTORICO_DA_FOTO.push({ de: `c:${c.id}`, acao: 'trocada', antes: c.foto, por: aCasa.eu.id, em: new Date().toISOString() });
      if (!String(b.conteudo ?? '')) return new aCasa.Recusa(400, 'Nenhuma foto foi enviada.');
      c.temFoto = true;
      /* A foto FICA. Até a fase 107 o protótipo guardava só o "sim, tem foto" e
       * recusava a leitura — e o servidor de verdade devolve a imagem
       * (`lerFotoDoContato`). Servidor de mentira que responde PIOR que o
       * servidor esconde um sistema que existe (§6.14): com o botão de olho,
       * quem abrisse a foto na demonstração receberia um erro, e a conclusão
       * seria que o sistema não guarda a foto. Guarda. */
      c.foto = String(b.conteudo ?? '');
      return { ok: true, aviso: 'Foto guardada. Ela entra na próxima folha da portaria.' };
    }
    if (!c.foto) return new aCasa.Recusa(404, 'Este contato ainda não tem foto 3×4.');
    return {
      nome: 'visitante',
      tipo: /^data:([^;]+)/.exec(c.foto)?.[1] ?? 'image/png',
      conteudo: c.foto.replace(/^data:[^;]+;base64,/, ''),
    };
  }

  if (seg[0] === 'people' && seg[2] === 'contacts' && metodo === 'GET') {
    /* Na forma do servidor: CPF inteiro só para quem escreve no cadastro. E a
     * FOTO não viaja na lista — o servidor devolve `temFoto`, e os bytes só
     * saem pela rota da foto, uma de cada vez. Mandá-la aqui encheria a lista
     * de base64 e faria o protótipo mentir sobre o tamanho da resposta. */
    return aCasa.contatosDe(seg[1]).map(({ foto: _foto, validoDe, validoAte, ...c }: any) =>
      ({ ...aCasa.contatoComImpedimento(c, aCasa.eu.role), cpf: aCasa.cpfParaTela(c.cpf, aCasa.eu.role),
         /* A validade viaja DENTRO da visita, como no servidor (fase 160). */
         visita: c.visita ? { ...c.visita, validoDe: validoDe ?? null, validoAte: validoAte ?? null } : c.visita }));
  }

  if (seg[0] === 'people' && seg[2] === 'contacts' && metodo === 'POST') {
    // A MESMA recusa do servidor: o educador lê e não escreve.
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Escrever no cadastro de contatos é da equipe técnica e da coordenação.');
    }
    if (!String(b.nome ?? '').trim()) {
      return new aCasa.Recusa(400, 'Escreva o nome de quem é este contato.');
    }
    if (b.restrito && String(b.motivoDaRestricao ?? '').trim().length < 10) {
      return new aCasa.Recusa(400,
        'Escreva por que este contato tem aproximação restrita. Quem ler às 23h '
        + 'precisa saber se ainda vale.');
    }
    /* O rótulo vem da regra (fase 330), com os vínculos no gênero. */
    const rotulos: Record<string, string> = Object.fromEntries(TODOS_OS_VINCULOS.map((v) => [v.code, v.label]));
    const novoContato = {
      id: `ct-novo-${aCasa.proximoContato++}`, nome: String(b.nome).trim(),
      vinculo: b.vinculo,
      vinculoRotulo: b.vinculo === 'outro' ? String(b.vinculoOutro ?? 'Outro')
        : (rotulos[String(b.vinculo)] ?? String(b.vinculo)),
      telefone: b.telefone || null, observacao: b.observacao || null,
      restrito: !!b.restrito, motivoDaRestricao: b.restrito ? String(b.motivoDaRestricao) : null,
      ativo: true, motivoDoEncerramento: null,
      cpf: String(b.cpf ?? '').replace(/\D/g, '') || null,
      autorizadoAVisitar: false, temFoto: false, autorizacao: null,
      por: aCasa.eu.fullName, em: new Date().toISOString(),
    };
    aCasa.contatosDe(seg[1]).unshift(novoContato);
    return { id: novoContato.id, ok: true };
  }

  /* Corrigir o contato, com o antes guardado (fase 215). */
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'corrigir' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem corrige o cadastro de contatos é a equipe técnica ou a coordenação.');
    }
    if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva por que o contato está sendo corrigido.');
    for (const lista of Object.values(aCasa.CONTATOS)) {
      const c = lista.find((x) => x.id === seg[2] && x.ativo);
      if (!c) continue;
      const rotulos: Record<string, string> = Object.fromEntries(TODOS_OS_VINCULOS.map((v) => [v.code, v.label]));
      const antes: Record<string, unknown> = {}; const depois: Record<string, unknown> = {};
      const troca = (campo: string, chave: string, valor: unknown) => {
        if ((c[chave] ?? null) !== (valor ?? null)) { antes[campo] = c[chave] ?? null; depois[campo] = valor ?? null; c[chave] = valor; }
      };
      if (b.nome !== undefined) troca('name', 'nome', String(b.nome).trim());
      if (b.telefone !== undefined) troca('phone', 'telefone', String(b.telefone).trim() || null);
      if (b.observacao !== undefined) troca('note', 'observacao', String(b.observacao).trim() || null);
      if (b.cpf !== undefined) troca('cpf', 'cpf', String(b.cpf).replace(/\D/g, '') || null);
      if (b.vinculo !== undefined) {
        troca('bond', 'vinculo', b.vinculo);
        c.vinculoRotulo = b.vinculo === 'outro' ? String(b.vinculoOutro ?? 'Outro') : (rotulos[String(b.vinculo)] ?? String(b.vinculo));
      }
      if (!Object.keys(depois).length) return new aCasa.Recusa(400, 'Nada mudou no contato.');
      (c.correcoes ??= []).unshift({ antes, depois, motivo: String(b.motivo).trim(), em: new Date().toISOString(), por: aCasa.eu.fullName });
      return { ok: true, aviso: 'Contato corrigido. O que constava antes fica no histórico.' };
    }
    return new aCasa.Recusa(404, 'Contato não encontrado, ou já encerrado.');
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'correcoes' && metodo === 'GET') {
    for (const lista of Object.values(aCasa.CONTATOS)) {
      const c = lista.find((x) => x.id === seg[2]);
      if (c) return c.correcoes ?? [];
    }
    return [];
  }
  if (seg[0] === 'people' && seg[1] === 'contacts' && seg[3] === 'end' && metodo === 'POST') {
    if (String(b.motivo ?? '').trim().length < 5) {
      return new aCasa.Recusa(400, 'Escreva por que este familiar está sendo retirado.');
    }
    for (const lista of Object.values(aCasa.CONTATOS)) {
      const c = lista.find((x) => x.id === seg[2]);
      /* Encerra, não apaga: o telefone que deixou de valer é informação. */
      /* E retira a autorização de visita junto, como o servidor (fase 92). */
      if (c) { c.ativo = false; c.motivoDoEncerramento = String(b.motivo).trim(); c.autorizadoAVisitar = false; c.autorizacao = null; return { ok: true }; }
    }
    return new aCasa.Recusa(404, 'Contato não encontrado, ou já encerrado.');
  }

  if (seg[0] === 'people' && seg[2] === 'photo' && metodo === 'GET') {
    const k = aCasa.kid(seg[1]);
    if (!k?.foto) return new aCasa.Recusa(404, 'Este acolhido ainda não tem foto.');
    return { nome: 'identificacao', tipo: k.fotoTipo ?? 'image/png', conteudo: k.foto };
  }

  /* Tirar a foto da criança (fase 274): com o motivo, e a de antes no histórico. */
  if (seg[0] === 'people' && seg[2] === 'photo' && seg[3] === 'retirar' && metodo === 'POST') {
    if (!QUEM_POE_FOTO.includes(aCasa.eu.role)) return new aCasa.Recusa(403, 'A foto é tirada pela equipe técnica ou pela coordenação.');
    const k = aCasa.kid(seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva o motivo para tirar a foto.');
    if (!k.foto) return new aCasa.Recusa(400, 'Não há foto para tirar.');
    aCasa.HISTORICO_DA_FOTO.push({ de: `a:${k.id}`, acao: 'retirada', antes: k.foto, por: aCasa.eu.id, em: new Date().toISOString(),
                             motivo: String(b.motivo).trim() });
    k.foto = undefined; k.fotoTipo = undefined; k.fotoEm = new Date().toISOString();
    return { ok: true, aviso: 'Foto tirada. Ela continua guardada no histórico, com o motivo.' };
  }

  if (seg[0] === 'people' && seg[2] === 'photo' && seg.length === 3 && metodo === 'POST') {
    if (!QUEM_POE_FOTO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'A foto de identificação é posta pela equipe técnica ou pela coordenação.');
    }
    const k = aCasa.kid(seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const limpo = String(b.conteudo ?? '').replace(/^data:[^;]+;base64,/, '');
    if (!limpo) return new aCasa.Recusa(400, 'Nenhuma foto foi enviada.');
    /* O servidor confere a ASSINATURA do arquivo, e não a extensão. O mock
     * confere o mesmo: um PDF renomeado para .png é recusado nos dois. */
    const cabeca = atob(limpo.slice(0, 24));
    const ehImagem = cabeca.startsWith('\x89PNG') || cabeca.startsWith('\xFF\xD8\xFF')
      /* RIFF é o contêiner; WebP é o formato, no 9º byte (fase 114). */
      || (cabeca.slice(0, 4) === 'RIFF' && cabeca.slice(8, 12) === 'WEBP');
    if (!ehImagem) return new aCasa.Recusa(400, 'Envie uma foto em JPG, PNG ou WEBP.');
    if (k.foto) aCasa.HISTORICO_DA_FOTO.push({ de: `a:${k.id}`, acao: 'trocada', antes: k.foto, por: aCasa.eu.id, em: new Date().toISOString() });
    k.foto = limpo;
    k.fotoTipo = cabeca.startsWith('\x89PNG') ? 'image/png' : cabeca.startsWith('\xFF\xD8\xFF') ? 'image/jpeg' : 'image/webp';
    k.fotoEm = new Date().toISOString();
    return { ok: true, aviso: 'Foto de identificação guardada. Ela aparece no alto do perfil '
      + 'e não entra em documento nenhum por padrão.' };
  }

  if (seg[0] === 'people' && seg.length === 2) {
    const k = aCasa.kid(seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Não encontrado.');
    const podeDoc = !['cozinha'].includes(aCasa.eu.role);
    return {
      id: k.id, nome: k.nome, nomeCivil: k.civil, nomeSocial: k.nome, idade: k.idade,
      nascimento: k.nascimento, cpf: k.semCpf ? null : '***.***.123-**',
      cpfPendente: !!k.semCpf, idProvisorio: k.provisorio ?? null,
      casaAtual: { id: aCasa.CASA.id, codigo: aCasa.CASA.code, nome: aCasa.CASA.name,
                   desde: aCasa.ehNova(k) ? aCasa.ACOLHIMENTOS[k.id]?.ingressoEm ?? aCasa.HOJE : '2026-02-28' },
      noAcervo: false,
      alertasEssenciais: aCasa.alertasDe(k),
      condicoesSaude: [...(k.alerta ? [{ id: `h1-${k.id}`, kind: k.alerta.tipo, description: k.alerta.descricao,
        rotulo: k.alerta.descricao, severity: k.alerta.gravidade, essential_alert: true,
        source: 'Relatório médico', review_on: null }] : []), ...(k.condicoesExtras ?? [])]
        .map((c: any) => ({ ...c, documentos: aCasa.docsDoRegistro('condicaoId', c.id) })),
      restricoesAlimentares: [...(k.restricao ? [{ id: `r1-${k.id}`, ...k.restricao, review_on: null }] : []),
        ...(k.restricoesExtras ?? [])]
        .map((r: any) => ({ ...r, documentos: aCasa.docsDoRegistro('restricaoId', r.id) })),
      cuidadosEssenciais: aCasa.campoLiberado('cuidados_essenciais', aCasa.eu.role)
        ? aCasa.detalheDe(k).cuidadosEssenciais : null,
      escola: aCasa.campoLiberado('escola', aCasa.eu.role)
        ? { nome: aCasa.detalheDe(k).escolaNome, serie: aCasa.detalheDe(k).escolaSerie,
            turno: aCasa.detalheDe(k).escolaTurno, endereco: aCasa.detalheDe(k).escolaEndereco }
        : null,
      equipeReferencia: aCasa.campoLiberado('equipe_referencia', aCasa.eu.role)
        ? aCasa.detalheDe(k).equipeReferencia : null,
      // As observações só vão para quem pode escrevê-las (§6.2): `undefined`
      // some do JSON, e é assim que a tela sabe que não deve desenhar a seção.
      observacoes: ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)
        ? aCasa.detalheDe(k).observacoes : undefined,
      episodios: k.episodios
        ?? [{ number: 1, started_at: aCasa.ehNova(k) ? aCasa.ACOLHIMENTOS[k.id]?.ingressoEm ?? aCasa.HOJE : '2026-02-28',
              ended_at: null, end_reason: null, status: 'ativo' }],
      /* OS DOCUMENTOS DA CRIANÇA, como o servidor (fase 253): o que o dossiê guardou,
         pela mesma regra do banco (`app_can_open_doc`), e a contagem do que o cargo
         não abre. A lista era fixa, e o que se anexava no dossiê nunca chegava a ela;
         as quatro de fábrica saíram na revisão de 11/11: estão no dossiê de cada criança semeada. */
      ...(() => {
        aCasa.semearDossie();
        const doDossie = aCasa.DOSSIE_DOCS.filter((d) => d.personId === k.id)
          .map((d) => ({ id: d.id, category: d.categoria, title: d.titulo, issued_on: d.emitidoEm, valid_until: d.validoAte }));
        const todos = doDossie;
        const abre = (cat: string) => ({ educador: ['saude', 'escolar'], lider_diurno: ['saude', 'escolar'],
          lider_noturno_geral: ['saude'], enfermagem: ['saude'], cozinha: [] as string[] } as Record<string, string[]>)[aCasa.eu.role]
          ?.includes(cat) ?? ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role);
        return { documentos: podeDoc ? todos.filter((d) => abre(d.category)) : [],
                 documentosRestritos: todos.filter((d) => !abre(d.category)).length };
      })(),
      rg: k.rg ?? null,
      cns: k.cns ?? null,
      filiacao: k.filiacao ?? null,
      /* Vale a última linha de cada item, e só quem cadastra lê (1747). */
      naoSeAplica: ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)
        ? Object.values(Object.fromEntries((aCasa.NAO_SE_APLICA[k.id] ?? []).map((x) => [x.item, x])))
          .filter((x) => !x.volta).map(({ volta: _v, ...x }) => x)
        : [],
      /* Cinco campos que o cadastro pede e que nenhum SELECT lia (fase 116). */
      identificacaoComplementar: {
        genero: k.genero ?? null, raca: k.raca ?? null,
        naturalidade: k.naturalidade ?? null, nis: k.nis ?? null,
        registroCivil: k.registroCivil ?? null,
      },
      foto: k.foto ? { rota: `/people/${k.id}/photo`, em: k.fotoEm } : null,
      /* Na forma do servidor, inclusive o CPF por cargo (fase 92) e o que a
         coordenação desligou para o plantão (fase 93). */
      contatos: aCasa.campoLiberado('contatos', aCasa.eu.role)
        ? aCasa.contatosDe(k.id).filter((c: any) => c.ativo)
            .map((c) => ({ ...aCasa.contatoComImpedimento(c, aCasa.eu.role), cpf: aCasa.cpfParaTela(c.cpf, aCasa.eu.role) }))
        : [],
      camposDesligados: aCasa.eu.role === 'educador'
        ? aCasa.CAMPOS_DO_PERFIL.filter((c) => aCasa.CAMPOS_DESLIGADOS[c.code])
            .map((c) => ({ code: c.code, rotulo: c.rotulo, ...aCasa.CAMPOS_DESLIGADOS[c.code] }))
        : [],
      /* As memórias são as vivências do álbum dela, como no servidor (o mesmo memory_record).
         Até a revisão de 11/11 toda criança mostrava o mesmo aniversário escrito à mão. */
      memorias: (aCasa.semearDossie(), aCasa.VIVENCIAS.filter((v) => v.personId === k.id).map((v) => ({
        id: v.id, event_type: v.tipo, happened_on: v.quando.slice(0, 10), description: v.descricao,
        has_photo: v.fotos.length > 0,
        photo_authorized: v.fotos.length > 0 && v.fotos.every((f) => f.autorizacaoRegistrada),
        por: v.registradoPor ?? null }))),
      beneficios: { acessivel: ['coordenador', 'gestor_geral'].includes(aCasa.eu.role),
                    rota: `/people/${k.id}/benefits` },
    };
  }
  return SEGUE;
}
