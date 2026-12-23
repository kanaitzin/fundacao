/** O perfil da criança: o cabeçalho, as abas e o que cada aba mostra (fase 381: a tela mora aqui, e as partes nos arquivos vizinhos). */
import { useEffect, useRef, useState } from 'react';
import { FolhaDocumento } from '../../documentos';
import { Dossie, DocumentosDaCategoria, AnexosDoRegistroDeSaude } from '../Dossie';
import { FolhaPrescricao } from '../Saude';
import { QUEM_LE_ATENDIMENTO, QUEM_REGISTRA_ATENDIMENTO, QUEM_REGISTRA_COMPORTAMENTAL } from '../../../../backend/src/modules/people/atendimento-tecnico.regra';
import { OQueFalta } from '../../o-que-falta';
import { api, ErroApi } from '../../api';
import { botaoQueAbre } from '../../acolhe-tela';
import type { PrazoDaReavaliacao } from '../../../../backend/src/modules/people/reavaliacao.regra';
import type { Folha as DocumentoWord } from '../../../../backend/src/kernel/documentos/folha';
import { dia, diaEHora, maisNovoEmCima } from '../../rotulos';
import { Icone } from '../../icones';
import { quantos } from '../../../../backend/src/kernel/common/quantos';
import { FolhaHistoria } from '../../historia-da-crianca';
import { QUEM_GERA_A_HISTORIA } from '../../../../backend/src/modules/reports/rotulos-dos-registros';
import { VE_JUDICIAL, QUEM_CADASTRA, CADASTRA_ESQUEMA, REGISTRA_SAIDA, MOTIVOS_DE_SAIDA, REGISTRA_EVOLUCAO, CATEGORIA, BlocoQueAbre, Secao } from './comum';
import type { PerfilDaCrianca, NoAcervo, Acolhimento, Judicial, Correcao, Alteracao, AbaDoPerfil } from './comum';
import { MemoriasDoPerfil, VidaNaCasa, FotosEmQueAparece, Conquistas } from './vivencias';
import { duracao, FichaQuemE, ParaCompletarOCadastro, VisaoGeral, NumerosDaFamilia, NumerosDaSaude } from './geral';
import type { NumerosDaCrianca } from './geral';
import { DiaADia, Presenca, Relatos } from './dia-a-dia';
import { HistoricoDeSaude, InternacoesDoAcolhido, ESCREVE_SAUDE, FolhaRegistroDeSaude, FolhaEncerrarSaude, RemediosEReceitas } from './saude';
import { FolhaEvolucao } from './evolucao';
import { FolhaCorrigir, FolhaDetalhe, FotoDoAcolhido } from './ficha';
import { FolhaJudicial, OficiosDoAcolhido } from './judiciario';
import { SairSozinho, Contatos, ConvivenciaFamiliar, EncontrosEVisitas, VisitasDoAcolhido } from './familia';
import { Educacao } from './educacao';
import { AuditoriaDoAcolhido } from './documentos';
import { AtendimentosDaEquipeTecnica, FolhaAtendimentoTecnico } from './atendimentos';

export function Perfil({ personId, houseId, papel, onVoltar }: {
  personId: string; houseId: string; papel: string; onVoltar: () => void;
}) {
  const [p, setP] = useState<PerfilDaCrianca | null>(null);
  /* Os números da criança (fase 221): cada aba mostra os seus. Sem eles o
     perfil ainda serve, e cada aba diz o que tem. */
  const [numeros, setNumeros] = useState<NumerosDaCrianca | null>(null);
  const [judicial, setJudicial] = useState<Judicial | null>(null);
  const [erro, setErro] = useState('');
  const [erroJudicial, setErroJudicial] = useState('');
  const [semJudicial, setSemJudicial] = useState(false);
  const [prazo, setPrazo] = useState<PrazoDaReavaliacao | null>(null);
  const [evolucao, setEvolucao] = useState(false);
  const [medicando, setMedicando] = useState(false);
  /* Alergia, condição e restrição (fase 166): registrar e encerrar. */
  const [registrandoSaude, setRegistrandoSaude] = useState<'condicao' | 'restricao' | null>(null);
  const [encerrandoSaude, setEncerrandoSaude] = useState<{ qual: 'condicao' | 'restricao'; id: string; nome: string } | null>(null);
  const [aviso, setAviso] = useState('');
  const [saindo, setSaindo] = useState(false);
  /* A SAÍDA COM A HISTÓRIA (fase 270): a folha de transição e o livro da vida. */
  const [docDaSaida, setDocDaSaida] = useState<{ tipo: 'transicao' | 'livro'; doc: DocumentoWord } | null>(null);
  /* A história em ordem de data (fase 369): o relatório de toda a vivência, escolhido antes. */
  const [historia, setHistoria] = useState(false);
  /** O dossiê é tela própria: a pasta da criança não cabe dentro do perfil. */
  const [dossie, setDossie] = useState(false);
  /** Corrigir a identificação (§6.2): exige motivo, e deixa histórico legível. */
  const [corrigindo, setCorrigindo] = useState(false);
  const [correcoes, setCorrecoes] = useState<Correcao[]>([]);
  const [editandoJudicial, setEditandoJudicial] = useState(false);
  /** Atualizar o que é descrição (§6.4): não pede motivo, mas deixa rastro. */
  const [editandoDetalhe, setEditandoDetalhe] = useState(false);
  const [alteracoes, setAlteracoes] = useState<Alteracao[]>([]);
  /** A ficha de entrada: existia, tinha rota, e nenhuma tela a pedia (fase 116). */
  const [acolhimento, setAcolhimento] = useState<Acolhimento | null>(null);
  /** A aba do perfil (fase 208): o perfil em partes, em vez de oito telas de rolagem.
      Desde a 221 ele abre na Geral, os dados dela; o dia de hoje fica na ATA. */
  const [aba, setAba] = useState<AbaDoPerfil>('geral');
  /* O atendimento comportamental pelo plantão (fase 307): quem conversou com a criança registra. */
  const [comportamental, setComportamental] = useState(false);
  const [avisoComportamental, setAvisoComportamental] = useState('');

  useEffect(() => {
    (async () => {
      setErro('');
      try {
        setP(await api<PerfilDaCrianca>(`/people/${personId}`));
        setNumeros(await api<NumerosDaCrianca>(`/reports/acolhido/${personId}/numeros`).catch(() => null));
        // O histórico de correções é do caso, e quem alcança a criança lê.
        setCorrecoes(await api<Correcao[]>(`/people/${personId}/correcoes`).catch(() => []));
        setAlteracoes(
          await api<Alteracao[]>(`/people/${personId}/detalhe-historico`).catch(() => []));
        /* A ficha de entrada. Cai em silêncio quando não há: cadastro antigo,
           feito antes do cadastro completo, não tem — e isso não é erro de
           quem está abrindo o perfil agora. */
        setAcolhimento(
          await api<Acolhimento>(`/people/${personId}/admission`).catch(() => null));
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Não foi possível abrir o perfil.');
      }
    })();
  }, [personId, houseId]);

  async function abrirFolhaDaSaida(tipo: 'transicao' | 'livro') {
    setErro('');
    try {
      const doc = tipo === 'transicao'
        ? await api<DocumentoWord>(`/impacto/saida/${personId}/transicao/folha`)
        : await api<DocumentoWord>(`/impacto/saida/${personId}/livro/folha`);
      setDocDaSaida({ tipo, doc });
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível montar a folha.');
    }
  }

  async function abrirJudicial() {
    setErroJudicial(''); setSemJudicial(false);
    /* O prazo da reavaliação (fase 269) vem por rota própria: vale também para a
       criança sem o motivo judicial cadastrado. Sem ele, a área abre do mesmo jeito. */
    api<PrazoDaReavaliacao>(`/people/${personId}/reavaliacao`).then(setPrazo).catch(() => setPrazo(null));
    try {
      setJudicial(await api<Judicial>(`/people/${personId}/judicial`));
    } catch (e) {
      // 404 aqui não é bloqueio: é campo que ninguém preencheu ainda — e, para
      // a equipe técnica, isso é trabalho a fazer, não porta fechada. O
      // cadastro incompleto é o débito que reaparece na primeira audiência.
      if (e instanceof ErroApi && e.status === 404) setSemJudicial(true);
      else setErroJudicial(e instanceof Error ? e.message : 'Não foi possível abrir a área restrita.');
    }
  }

  if (erro) {
    return (
      <>
        <button className="btn sm ghost" onClick={onVoltar}>← Acolhidos</button>
        <div className="notice c-crit" role="alert" style={{ marginTop: 12 }}>{erro}</div>
      </>
    );
  }
  if (!p) return <p className="mutetxt">Abrindo…</p>;

  async function recarregar() {
    setP(await api<PerfilDaCrianca>(`/people/${personId}`).catch(() => p));
    setCorrecoes(await api<Correcao[]>(`/people/${personId}/correcoes`).catch(() => correcoes));
    setAlteracoes(
      await api<Alteracao[]>(`/people/${personId}/detalhe-historico`).catch(() => alteracoes));
  }

  if (dossie) {
    /* A volta relê o perfil (fase 253): o documento anexado no dossiê tem de
       estar na lista da aba Documentos, e não só depois de sair e entrar de novo. */
    return <Dossie personId={personId} nome={p.nome} papel={papel}
                   onVoltar={() => { setDossie(false); void recarregar(); }} />;
  }

  const leAtendimento = QUEM_LE_ATENDIMENTO.includes(papel);

  return (
    <>
      {/* O perfil aberto, para o aviso da criança citada no registro de outra (fase 336). */}
      <div className="diahead perfil-topo" data-chegou-aqui data-crianca-aberta={personId} data-crianca-nome={p.nome}>
        <div className="row" style={{ gap: 16, alignItems: 'flex-start' }}>
          {/*
            * A FOTO DE IDENTIFICAÇÃO.
            *
            * Vinte crianças, plantão que troca a cada doze horas, gente nova
            * toda semana. A foto está aqui para a equipe saber quem é quem —
            * não é retrato, e não entra em documento nenhum por padrão.
            */}
          <FotoDoAcolhido perfil={p} papel={papel} onTrocou={recarregar} />
          <div className="grow">
            <button className="btn sm ghost" onClick={onVoltar}>← Acolhidos</button>
            <h2>{p.nome}</h2>
            <div className="mutetxt">
              {p.idade} anos
              {p.casaAtual ? ` · ${p.casaAtual.codigo}` : ''}
              {numeros?.geral.diasNoAcolhimento != null ? ` · no acolhimento há ${duracao(numeros.geral.diasNoAcolhimento)}` : ''}
            </div>
          </div>
          {/* OS DADOS PRINCIPAIS AO LADO DA FOTO (fase 315, decisão de 12/11): no monitor
              o cabeçalho tinha um espaço vazio do tamanho de meia tela. A ficha sobe para
              cá e acompanha todas as abas; abaixo de 1080 px ela continua na Geral, para
              a alergia não descer no celular. */}
          <div className="ficha-no-topo" aria-label={`Quem é ${p.nome}`}>
            <FichaQuemE perfil={p} numeros={numeros} />
          </div>
        </div>
      </div>

      {/*
        * PRIMEIRO, e sem precisar rolar: o que machuca hoje se for ignorado.
        *
        * O comentário sempre disse isto, e ao longo das fases doze blocos foram
        * entrando ANTES dele: a alergia ao amendoim da Alice estava a 5.185 px
        * do topo, seis telas abaixo, e a da Lara a três telas no celular (achado
        * na revisão do perfil, fase 202). Alergia, restrição, cuidados e o
        * remédio de hoje vêm logo depois do nome, e o resto vem depois.
        */}
      {/* No computador, lado a lado (fase 393): empilhados, o conteúdo de toda aba começava
          abaixo da metade da tela. Nada saiu, e no celular continuam um sobre o outro. */}
      {(p.alertasEssenciais.length > 0 || p.restricoesAlimentares.length > 0) && (
      <div className="perfil-protege">
      {p.alertasEssenciais.map((a, i) => (
        <div key={i} className="notice c-crit" role="alert">
          <b><Icone nome="alerta" /> {a.descricao}</b>
          <div className="mutetxt">{a.tipo}{a.gravidade ? ` · ${a.gravidade}` : ''}</div>
        </div>
      ))}
      {p.restricoesAlimentares.map((r) => (
        <div key={r.id} className="notice c-warn" role="status">
          <b><Icone nome="refeicao" /> {r.restriction}</b>
          {r.substitution && <div>No lugar: {r.substitution}</div>}
          {r.guidance && <div className="mutetxt">{r.guidance}</div>}
        </div>
      ))}
      </div>
      )}

      {/*
        A pendência de cadastro aparece para quem pode fechá-la.
        Um ingresso urgente entra sem CPF de propósito — a criança não espera
        documento —, mas a pendência não pode virar silêncio: é ela que
        reaparece na primeira audiência. Para o educador no meio do turno isso
        seria ruído; para a equipe técnica, é trabalho com nome e prazo.
      */}
      {p.cpfPendente && VE_JUDICIAL.includes(papel) && (
        <div className="notice c-warn" role="status">
          <b>Cadastro sem CPF</b>
          <div>
            Entrou como ingresso urgente{p.idProvisorio ? `, com o ID provisório ${p.idProvisorio}` : ''}.
            O CPF continua pendente — enquanto estiver assim, documento, benefício e
            matrícula esbarram nisso.
          </div>
          {/* O CPF que chegou entra por aqui (fase 318): o aviso dizia que faltava e
              não levava a lugar nenhum. */}
          {QUEM_CADASTRA.includes(papel) && (
            <button className="btn sm sec" style={{ marginTop: 8 }}
                    onClick={() => setCorrigindo(true)}>
              Pôr o CPF
            </button>
          )}
        </div>
      )}

      {/* O que falta para completar o cadastro (fase 326), para quem completa: logo depois de
          cadastrar, o perfil mostrava cada campo vazio num lugar, e nada dizia por onde começar. */}
      {QUEM_CADASTRA.includes(papel) && (aba === 'geral' || aba === 'documentos') && (
        <ParaCompletarOCadastro perfil={p} onAba={setAba} onDossie={() => setDossie(true)}
                                onCorrigir={() => setCorrigindo(true)} onDetalhe={() => setEditandoDetalhe(true)}
                                onMudou={recarregar} />
      )}
      <AcoesDoPerfil papel={papel} onAba={setAba} onDossie={() => setDossie(true)} />
      <AbasDoPerfil aba={aba} onAba={setAba} leAtendimento={leAtendimento} />

      {aba === 'geral' && (
        <VisaoGeral perfil={p} numeros={numeros} papel={papel} houseId={houseId} onAba={setAba} onMudou={recarregar} />
      )}

      {/*
        * O QUE ELA CONQUISTOU.
        *
        * A conquista se registra AQUI, no perfil, e não na tela do Gestor
        * Geral: quem escreve é a equipe técnica, que trabalha no caso da
        * criança — e a tela do gestor é a das oito casas, que a técnica nem
        * alcança. Sem este bloco, a fase 58 tinha criado uma tabela que só a
        * API sabia preencher.
        */}
      {/* A VIDA NA CASA entrou na Geral em 20/10 e, pela decisão de 05/11 (fase 277),
          ganhou a aba Vivências: o aniversário, as conquistas, as fotos e as memórias. */}
      {aba === 'vivencias' && <VidaNaCasa perfil={p} numeros={numeros} />}
      {aba === 'vivencias' && <FotosEmQueAparece personId={p.id} nome={p.nome} />}
      {aba === 'vivencias' && <Conquistas perfil={p} papel={papel} />}

      {/*
        * QUEM APARECE POR ESTA CRIANÇA.
        *
        * Fica ALTO na tela, junto da identificação, porque é informação de
        * plantão: quem está com a criança precisa saber quem é a pessoa que
        * apareceu no portão às nove da noite, sem ligar para a técnica.
        */}
      {aba === 'familia' && (
      <div id="perfil-familia">
        {numeros && <NumerosDaFamilia numeros={numeros} nome={p.nome} />}
        <SairSozinho perfil={p} papel={papel} onMudou={recarregar} />
        <Contatos perfil={p} papel={papel} onMudou={recarregar} />
        <EncontrosEVisitas personId={p.id} />
        <VisitasDoAcolhido personId={p.id} />
        <ConvivenciaFamiliar personId={p.id} quem={p.nome} />
      </div>
      )}

      {/*
        * A PRESENÇA, NA VIDA DELA (fase 110).
        *
        * A chamada é coletiva e o registro de cada criança ficava DENTRO dela:
        * para saber se a Alice esteve no almoço de terça, alguém abria a
        * chamada daquele almoço. O provedor da linha do tempo dizia, num
        * comentário, que "o registro dele está no perfil" — e não estava.
        */}
      {aba === 'atendimentos' && leAtendimento && (
        <AtendimentosDaEquipeTecnica personId={p.id} nome={p.nome} papel={papel} houseId={houseId} />
      )}
      {aba === 'rotina' && <DiaADia houseId={houseId} personId={p.id} nome={p.nome} />}
      {aba === 'rotina' && <div id="perfil-presenca"><Presenca personId={p.id} nome={p.nome} /></div>}

      {/*
        * O QUE SE ESCREVEU SOBRE ELA (fase 128).
        *
        * `statement.person_id` era gravado desde a 0300 e nunca lido por
        * pessoa. Ficou fechado de propósito até 20/09, esperando a resposta do
        * §10 item 6: listar por criança tudo o que se escreveu SOBRE ela é
        * exatamente a narrativa que o §26.2 protege. A resposta foi "só a
        * contagem", e é ela que desenha este bloco.
        */}
      {aba === 'rotina' && <Relatos personId={p.id} nome={p.nome} />}

      {/*
        * O PRONTUÁRIO DE EDUCAÇÃO (fase 111).
        *
        * As duas tabelas existiam desde a migração 0530 e o relatório as lia;
        * NENHUMA rota as escrevia (§9, item 3). No piloto, o relatório de
        * desenvolvimento e a audiência diriam "não há" sobre escola e
        * profissionalização para sempre.
        */}
      {aba === 'educacao' && <div id="perfil-educacao"><Educacao personId={p.id} houseId={houseId} papel={papel} /></div>}

      {/*
        * QUEM MEXEU NO REGISTRO DESTA CRIANÇA (fase 112).
        *
        * A auditoria era escrita por todo serviço e não tinha por onde ser
        * lida (§9, item 1). Entra-se por AQUI — pela criança — e não pela
        * pessoa da equipe: a mesma tabela que responde "quem abriu o dossiê da
        * Alice" responderia "tudo o que a Joana fez ontem", e a segunda
        * pergunta é vigilância com outro nome.
        */}
      {/*
        * O QUE ACONTECEU COM ELA, E QUE NÃO CHEGAVA AQUI (fase 118).
        *
        * Três informações eram gravadas com o id dela e lidas só de fora: a
        * convivência familiar (aberta DAQUI desde a fase 89, e lida só na lista
        * da casa), a internação (lida pela casa) e o ofício a órgão externo
        * (`person_id` gravado desde a 0320 e por nenhuma consulta lido).
        *
        * Os três somem quando não há o que mostrar: um perfil com três blocos
        * vazios ensina a passar o olho por cima deles.
        */}
      {aba === 'judiciario' && <OficiosDoAcolhido personId={p.id} />}

      {/* OS DOCUMENTOS PRIMEIRO (pedido de 20/10: "tive que procurar onde ficam os
          documentos"). A aba se chamava Cadastro e abria no histórico de quem mexeu;
          agora se chama Documentos e abre no dossiê e na lista. O dossiê também fica
          na Geral, junto das fotos e vivências. */}
      {(aba === 'geral' || aba === 'documentos') && (
        <button data-acolhe-entra="" className="btn sec block" style={{ marginBottom: 12 }} onClick={() => setDossie(true)}>
          <Icone nome="pasta" /> Dossiê: documentos e vivências
        </button>
      )}
      {aba === 'documentos' && QUEM_GERA_A_HISTORIA.includes(papel) && (
        <button data-acolhe-abre="" className="btn sec block" style={{ marginBottom: 12 }}
                onClick={() => setHistoria(true)}>
          <Icone nome="documento" /> Relatório da história em ordem de data
        </button>
      )}
      {historia && (
        <FolhaHistoria personId={p.id} houseId={houseId} nome={p.nome} onFechar={() => setHistoria(false)} />
      )}
      {aba === 'documentos' && (
      <Secao titulo={`Os documentos de ${p.nome}`} id="perfil-documentos">
        {p.documentos.length === 0 && p.documentosRestritos === 0 && (
          <p className="mutetxt" style={{ margin: 0 }}>Nenhum documento cadastrado.</p>
        )}
        <ul className="lista">
          {p.documentos.map((d) => (
            <li key={d.id}>
              <b className="ff">{d.title}</b>
              <div className="mutetxt">
                {CATEGORIA[d.category] ?? d.category}
                {d.valid_until ? ` · vence em ${dia(d.valid_until)}` : ''}
              </div>
            </li>
          ))}
        </ul>
        {/* Contagem, não conteúdo: esconder que existem faria a equipe
            procurar num lugar sem proteção nenhuma. */}
        {p.documentosRestritos > 0 && (
          <p className="mutetxt" style={{ marginBottom: 0 }}>
            Mais {quantos(p.documentosRestritos, 'documento', 'documentos')} em área restrita ao seu cargo. Estão guardados,
            e quem os consulta é a equipe técnica.
          </p>
        )}
      </Secao>
      )}

      {/*
        * CORRIGIR O CADASTRO (§6.2).
        *
        * Nome escrito errado às 23h, com a criança na porta. Data de
        * nascimento trocada porque a certidão veio depois. Sem esta porta, a
        * saída de quem usa é RECADASTRAR — e aí existem duas crianças, o
        * histórico parte em dois, e é isso que a audiência pergunta.
        */}
      {aba === 'documentos' && QUEM_CADASTRA.includes(papel) && (
        <button className="btn ghost block" style={{ marginBottom: 12 }}
                onClick={() => setCorrigindo(true)}>
          <Icone nome="escrever" /> Corrigir o cadastro
        </button>
      )}

      {/*
        * ATUALIZAR O QUE É DESCRIÇÃO (§6.4).
        *
        * Separado de "corrigir o cadastro" de propósito, e o rótulo diz a
        * diferença: corrigir mexe em QUEM a criança é nos papéis e exige
        * motivo; atualizar mexe no que a casa precisa saber hoje — a escola
        * nova, o cuidado que a Enfermagem passou a orientar — e a série muda
        * todo ano. Juntar as duas coisas numa folha só ensinaria a equipe a
        * escrever "atualização" no campo de motivo mil vezes, e aí o motivo
        * deixa de ser lido justamente quando importa.
        */}
      {(aba === 'documentos' || aba === 'educacao') && QUEM_CADASTRA.includes(papel) && (
        <button data-acolhe-abre="" className="btn ghost block" style={{ marginBottom: 12 }}
                onClick={() => setEditandoDetalhe(true)}>
          <Icone nome="escrever" /> Atualizar escola, cuidados e equipe
        </button>
      )}

      {/* O histórico fica À VISTA de quem cuida: "por que o nome dela mudou em
          março?" é pergunta do caso, não de auditoria. */}
      {aba === 'documentos' && correcoes.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="eyebrow" style={{ marginTop: 0 }}>
            Correções de cadastro · {correcoes.length}
          </div>
          <ul className="lista">
            {maisNovoEmCima(correcoes, (c) => c.quando).map((c) => (
              <li key={c.id}>
                <b className="ff">{c.campo}</b>
                <div className="mutetxt linhadois">
                  de <b>{c.antes || '(em branco)'}</b> para <b>{c.depois || '(em branco)'}</b>
                </div>
                <div className="mutetxt">{c.motivo}</div>
                <div className="mutetxt">{c.por} · {diaEHora(c.quando)}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/*
        * O que o perfil dizia antes. Fica à vista de TODO MUNDO que alcança a
        * criança, inclusive do educador de plantão: é ele quem vai agir sobre
        * o cuidado essencial que a técnica reescreveu hoje de manhã, e ele
        * precisa poder ver que mudou — e o que dizia antes — sem perguntar.
        */}
      {aba === 'documentos' && alteracoes.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="eyebrow" style={{ marginTop: 0 }}>
            O que mudou no perfil · {alteracoes.length}
          </div>
          <ul className="lista">
            {maisNovoEmCima(alteracoes, (a) => a.quando).map((a) => (
              <li key={a.id}>
                <b className="ff">{a.campo}</b>
                <div className="mutetxt linhadois">
                  de <b>{a.antes || '(em branco)'}</b> para <b>{a.depois || '(em branco)'}</b>
                </div>
                <div className="mutetxt">{a.por} · {diaEHora(a.quando)}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Quem mexeu no registro desta criança (fase 112): fica no fim dos
          Documentos, depois do que a casa precisa ter à mão. */}
      {aba === 'documentos' && <AuditoriaDoAcolhido personId={p.id} papel={papel} />}

      {aba === 'saude' && numeros && <NumerosDaSaude numeros={numeros} nome={p.nome} />}
      {aba === 'saude' && (
      <Secao titulo="Saúde" id="perfil-saude">
        {/*
          * REGISTRAR ATENDIMENTO — quem acompanhou é quem relata (§7.2).
          *
          * A fila de triagem da Enfermagem existia desde a fase 4 e não era
          * alimentada por tela nenhuma: a criança ia ao médico e o sistema não
          * ficava sabendo. Quem escreve é quem foi junto — o educador —, e a
          * Enfermagem tria, complementa e assina. O educador RELATA; não ganha
          * permissão de editar o histórico de saúde.
          */}
        {REGISTRA_EVOLUCAO.includes(papel) && (
          <>
            <button data-acolhe-abre="" className="btn sec block" onClick={() => setEvolucao(true)}>
              <Icone nome="saude_ic" /> Registrar atendimento de saúde
            </button>
            <p className="mutetxt">
              Voltou de consulta, exame, urgência ou internação? Quem acompanhou escreve o
              que viu; a Enfermagem tria e assina. <b>Receita nova só altera a grade de
              medicamentos depois dessa revisão.</b>
            </p>
          </>
        )}
        {/* REGISTRAR MEDICAMENTO (fase 351, pedido do dono em 05/12): o mesmo
            esquema da tela Saúde, com a criança já escolhida. Nasce rascunho e
            só entra na grade com a assinatura, como lá. */}
        {CADASTRA_ESQUEMA.includes(papel) && (
          <button data-acolhe-abre="" className="btn sec block" onClick={() => setMedicando(true)}>
            <Icone nome="saude_ic" /> Registrar medicamento
          </button>
        )}
        {ESCREVE_SAUDE.includes(papel) && (
          <div className="acoes">
            <button data-acolhe-abre="" className="btn sm sec" onClick={() => setRegistrandoSaude('condicao')}>
              <Icone nome="alerta" /> Registrar alergia ou condição
            </button>
            <button data-acolhe-abre="" className="btn sm sec" onClick={() => setRegistrandoSaude('restricao')}>
              <Icone nome="refeicao" /> Registrar restrição alimentar
            </button>
          </div>
        )}
        {p.condicoesSaude.length > 0 && (
          <ul className="lista">
            {p.condicoesSaude.map((c) => (
              <li key={c.id} className="row">
                <span className="grow">
                  <b className="ff">{c.rotulo ?? c.description}</b>
                  <span className="mutetxt linhadois">
                    {c.kind}{c.severity ? ` · ${c.severity}` : ''}
                    {c.source ? ` · ${c.source}` : ''}
                  </span>
                </span>
                {ESCREVE_SAUDE.includes(papel) && (
                  <button className="btn sm ghost" aria-label={`Encerrar ${c.rotulo ?? c.description}`}
                          onClick={() => setEncerrandoSaude({ qual: 'condicao', id: c.id, nome: c.rotulo ?? c.description })}>
                    Encerrar
                  </button>
                )}
                <div style={{ flexBasis: '100%' }}>
                  <AnexosDoRegistroDeSaude personId={p.id} documentos={c.documentos ?? []}
                    registro={{ qual: 'condicao', id: c.id, nome: c.rotulo ?? c.description }}
                    podeAnexar={ESCREVE_SAUDE.includes(papel)} onMudou={() => void recarregar()} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {p.restricoesAlimentares.length > 0 && (
          <ul className="lista">
            {p.restricoesAlimentares.map((r) => (
              <li key={r.id} className="row">
                <span className="grow">
                  <b className="ff">Não servir: {r.restriction}</b>
                  {r.substitution && <span className="mutetxt linhadois">No lugar: {r.substitution}</span>}
                </span>
                {ESCREVE_SAUDE.includes(papel) && (
                  <button className="btn sm ghost" aria-label={`Encerrar a restrição ${r.restriction}`}
                          onClick={() => setEncerrandoSaude({ qual: 'restricao', id: r.id, nome: r.restriction })}>
                    Encerrar
                  </button>
                )}
                <div style={{ flexBasis: '100%' }}>
                  <AnexosDoRegistroDeSaude personId={p.id} documentos={r.documentos ?? []}
                    registro={{ qual: 'restricao', id: r.id, nome: r.restriction }}
                    podeAnexar={ESCREVE_SAUDE.includes(papel)} onMudou={() => void recarregar()} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {ESCREVE_SAUDE.includes(papel) && houseId && (
          <RemediosEReceitas personId={p.id} houseId={houseId} papel={papel} />
        )}
      </Secao>
      )}
      {aba === 'saude' && <HistoricoDeSaude personId={p.id} nome={p.nome} />}
      {aba === 'saude' && <InternacoesDoAcolhido personId={p.id} papel={papel} />}

      {/*
        * O QUE A COORDENAÇÃO DESLIGOU (fase 93).
        *
        * Campo desligado não some calado: o educador lê que existe, quem
        * desligou e por quê. Sem isto ele leria a ausência como "não há
        * telefone da escola" — e ligaria para ninguém.
        */}
      {/* O ATENDIMENTO COMPORTAMENTAL PELO PLANTÃO (fase 307, decidido em 10/11): o educador e os
          líderes não leem os atendimentos, mas quem conversou com a criança registra na hora. */}
      {aba === 'geral' && !QUEM_LE_ATENDIMENTO.includes(papel) && QUEM_REGISTRA_COMPORTAMENTAL.includes(papel) && (
        <div className="card stack">
          <b className="ff">Atendimento comportamental da casa</b>
          <p className="mutetxt" style={{ margin: 0 }}>
            Conversou com {p.nome.split(' ')[0]} sobre o que aconteceu e o combinado dali para frente? Registre aqui.
            Quem lê é a equipe técnica e a coordenação.
          </p>
          {avisoComportamental && <div className="notice c-ok" role="status">{avisoComportamental}</div>}
          <button data-acolhe-abre="" className="btn sec" onClick={() => setComportamental(true)}>
            <Icone nome="escrever" /> Registrar atendimento comportamental
          </button>
        </div>
      )}
      {comportamental && (
        <FolhaAtendimentoTecnico personId={personId} nome={p.nome} houseId={houseId} soComportamental
          onFechar={() => setComportamental(false)}
          onRegistrado={(msg) => { setComportamental(false); setAvisoComportamental(msg); }} />
      )}
      {aba === 'geral' && (p.camposDesligados ?? []).length > 0 && (
        <div className="notice c-info">
          <b>Fora da vista do plantão, por decisão da coordenação:</b>
          <ul className="lista">
            {p.camposDesligados!.map((c) => (
              <li key={c.code}>
                <b className="ff">{c.rotulo}</b>
                <div className="mutetxt">{c.motivo}</div>
                <div className="mutetxt">{c.por}</div>
              </li>
            ))}
          </ul>
          O dado existe e a equipe técnica o vê. Se você precisar dele agora, peça a ela.
        </div>
      )}

      {aba === 'educacao' && ((p.escola && (p.escola.nome || p.escola.serie)) || QUEM_CADASTRA.includes(papel)) && (
        <Secao titulo="Escola">
          {p.escola && (p.escola.nome || p.escola.serie) ? (
            <>
              <b className="ff">{p.escola.nome ?? 'Escola não informada'}</b>
              <div className="mutetxt">
                {[p.escola.serie, p.escola.turno].filter(Boolean).join(' · ') || 'Série e turno não informados'}
              </div>
              {p.escola.endereco && <div className="mutetxt">{p.escola.endereco}</div>}
            </>
          ) : (
            <p className="mutetxt" style={{ margin: 0 }}>Escola não informada.</p>
          )}
        </Secao>
      )}

      {/* As observações só chegam a quem pode escrevê-las: o servidor nem as
          devolve para os outros cargos (§6.2). */}
      {aba === 'documentos' && p.observacoes !== undefined && (
        <Secao titulo="Observações">
          {p.observacoes
            ? <p className="bloco" style={{ marginTop: 0 }}>{p.observacoes}</p>
            : <p className="mutetxt" style={{ margin: 0 }}>Nada escrito ainda.</p>}
        </Secao>
      )}


      {/* A ÁREA RESTRITA. Não abre junto com o perfil: exige o toque, e o
          toque fica registrado com o nome de quem deu (§13.1, §20). */}
      {aviso && (
        <div className="notice c-ok" role="status">
          {aviso}
          <button className="btn sm ghost" style={{ marginTop: 8 }} onClick={() => setAviso('')}>
            Entendi
          </button>
        </div>
      )}

      {medicando && p && (
        <FolhaPrescricao
          acolhidos={[]} fixo={{ id: p.id, nome: p.nome }}
          onFechar={() => setMedicando(false)}
          onGravar={async (corpo) => {
            setErro('');
            try {
              const r = await api<{ id: string; aviso?: string }>('/medications/prescriptions', {
                method: 'POST', body: JSON.stringify({ houseId, ...corpo }) });
              setMedicando(false);
              setAviso(r?.aviso ?? `${String(corpo.medicamento)} entrou como rascunho. Ele só vai para a grade da casa depois de assinado na tela Saúde, em Esquemas.`);
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível registrar o medicamento.');
            }
          }} />
      )}
      {evolucao && p && (
        <FolhaEvolucao
          nome={p.nome} personId={p.id}
          onFechar={() => setEvolucao(false)}
          onEnviar={async (corpo) => {
            setErro('');
            try {
              const r = await api<{ aviso?: string }>('/nursing/evolutions', {
                method: 'POST',
                body: JSON.stringify({ personId, houseId, ...corpo }),
              });
              setEvolucao(false);
              setAviso(r?.aviso ?? 'Evolução enviada para a triagem da Enfermagem.');
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível registrar o atendimento.');
            }
          }} />
      )}

      {/*
        * COMO ELA CHEGOU (fase 116).
        *
        * A ficha de entrada existe desde a migração 0480 e tinha rota de
        * leitura desde então; **nenhuma tela a chamava**. O que a técnica
        * preenchia no cadastro — quem trouxe, de onde veio, se há irmãos
        * acolhidos, como ela chegou — só reaparecia dentro de um relatório
        * gerado meses depois, se alguém gerasse.
        *
        * Não é área restrita: quem alcança a criança alcança esta ficha, e o
        * RLS já diz isso (`adm_select`). É informação de CUIDADO — a educadora
        * que recebe a criança no primeiro plantão precisa saber que ela tem
        * uma irmã na Casa 01 e que chegou sem nada além da roupa do corpo.
        */}
      {aba === 'judiciario' && acolhimento && (
        <BlocoQueAbre chave="chegada" titulo="Como ela chegou"
          resumo={[`Entrada em ${dia(acolhimento.ingressoEm)}`,
                   acolhimento.conduzidoPor ? `trazida por ${acolhimento.conduzidoPor}` : null,
                   acolhimento.municipioOrigem].filter(Boolean).join(', ')}>
          <ul className="lista">
            <li>
              <b className="ff">{dia(acolhimento.ingressoEm)}</b>
              <div className="mutetxt">entrada na unidade</div>
            </li>
            {acolhimento.conduzidoPor && (
              <li><b className="ff">{acolhimento.conduzidoPor}</b><div className="mutetxt">quem trouxe</div></li>
            )}
            {acolhimento.municipioOrigem && (
              <li><b className="ff">{acolhimento.municipioOrigem}</b><div className="mutetxt">município de origem</div></li>
            )}
            {acolhimento.acolhimentoAnterior && (
              <li><b className="ff">{acolhimento.acolhimentoAnterior}</b><div className="mutetxt">acolhimento anterior</div></li>
            )}
          </ul>
          {/* Os irmãos vêm em bloco, e não em item de lista: "tem uma irmã na
              Casa 01, e elas se veem aos domingos" é uma frase, não um dado. */}
          {acolhimento.irmaos && <p className="bloco"><small>Irmãos</small>{acolhimento.irmaos}</p>}
          {acolhimento.referenciaFamiliar && (
            <p className="bloco"><small>Referência familiar</small>{acolhimento.referenciaFamiliar}</p>
          )}
          {acolhimento.chegada && <p className="bloco"><small>Como chegou</small>{acolhimento.chegada}</p>}
          {/* Entrada acima do limite é FATO REGISTRADO, nunca escondido: o
              banco exige a justificativa e ela aparece onde a decisão foi
              tomada, não num relatório de gestão. */}
          {acolhimento.acimaDoLimite && (
            <div className="notice c-warn" role="status">
              <b>Entrou com a casa no limite de vagas.</b>
              {acolhimento.justificativaLimite && <div>{acolhimento.justificativaLimite}</div>}
            </div>
          )}
          {acolhimento.motivoProvisorio && (
            <p className="bloco destaque">
              <small>Ingresso sem CPF — o que foi escrito na hora</small>
              {acolhimento.motivoProvisorio}
            </p>
          )}
          {acolhimento.cadastradoPor && (
            <p className="mutetxt" style={{ marginBottom: 0 }}>
              Cadastro feito por {acolhimento.cadastradoPor}
              {acolhimento.cadastradoEm ? ` em ${dia(String(acolhimento.cadastradoEm).slice(0, 10))}` : ''}.
            </p>
          )}
        </BlocoQueAbre>
      )}

      {/*
        * OS EPISÓDIOS DE ACOLHIMENTO.
        *
        * O servidor devolvia `episodios` desde a fase 0 e a interface da tela
        * nem tinha o campo — ele só era desenhado no Acervo, para quem já
        * saiu. Uma criança que voltou é a informação mais importante do alto
        * de um perfil, e era justamente onde não aparecia (fase 116).
        */}
      {aba === 'judiciario' && p.episodios && p.episodios.length > 1 && (
        <BlocoQueAbre chave="episodios" titulo="Episódios de acolhimento"
          resumo={`${quantos(p.episodios.length, 'passagem', 'passagens')} pela instituição, ${p.episodios.some((e) => !e.ended_at) ? 'esta em curso' : 'todas encerradas'}`}>
          <p className="mutetxt" style={{ marginTop: 0 }}>
            Esta criança já esteve acolhida antes. O que aconteceu em cada passagem continua
            no registro dela — reacolhimento não recomeça a história do zero.
          </p>
          <ul className="lista">
            {p.episodios.map((e) => (
              <li key={e.number}>
                <b className="ff">{e.number}º episódio</b>
                <div className="mutetxt">
                  {dia(String(e.started_at).slice(0, 10))}
                  {e.ended_at ? ` — ${dia(String(e.ended_at).slice(0, 10))}` : ' — em curso'}
                  {e.end_reason ? ` · ${e.end_reason}` : ''}
                </div>
              </li>
            ))}
          </ul>
        </BlocoQueAbre>
      )}

      {aba === 'judiciario' && VE_JUDICIAL.includes(papel) && (
        <Secao titulo="Motivo do acolhimento e dados judiciais">
          {!judicial && !erroJudicial && !semJudicial && (
            <>
              <p className="mutetxt" style={{ marginTop: 0 }}>
                Área restrita. Abrir fica registrado em seu nome, com data e hora.
              </p>
              <button className="btn sec block" onClick={abrirJudicial}>
                Abrir a área restrita
              </button>
            </>
          )}
          {erroJudicial && <div className="notice c-crit" role="alert">{erroJudicial}</div>}
          {/* O PRAZO DA REAVALIAÇÃO (fase 269): o ECA manda reavaliar no máximo a
              cada três meses, e o tempo de acolhimento vai junto, como informação.
              A cor é de estado (precisa de alguém), nunca sobre a criança. */}
          {(judicial || semJudicial) && prazo && (
            <div className={`bloco${prazo.situacao === 'em_dia' ? '' : ' notice c-warn'}`}
                 data-reavaliacao={prazo.situacao} style={{ marginTop: 0, marginBottom: 12 }}>
              <small>Reavaliação ao Juízo</small>
              <div>{prazo.frase}</div>
              <div className="mutetxt" style={{ marginTop: 4 }}>{prazo.fraseDoTempo}</div>
            </div>
          )}
          {semJudicial && (
            <div className="notice c-warn" role="status">
              <b>Sem motivo judicial cadastrado.</b>
              <div>
                O motivo do acolhimento ainda não foi registrado. A equipe técnica completa o
                cadastro, e os documentos de quando a criança chegou podem ser anexados abaixo.
              </div>
            </div>
          )}
          {judicial && (
            <>
              <BlocoQueAbre chave="situacao" titulo="Situação e motivo" aberto
                resumo={judicial.situacao ? 'A situação de hoje e o motivo do acolhimento' : 'O motivo do acolhimento'}>
              {/* A SITUAÇÃO vem primeiro, e é o que mais muda: audiência
                  concentrada, decisão nova, reavaliação marcada. O servidor
                  devolvia este campo desde a fase 0 e a tela nunca o desenhou
                  — quem abria a área restrita lia o motivo de fevereiro e não
                  sabia o que estava valendo hoje. */}
              {judicial.situacao && (
                <p className="bloco destaque" style={{ marginTop: 0 }}>
                  <small>Situação hoje</small>{judicial.situacao}
                </p>
              )}
              <p className="bloco destaque" style={{ marginTop: 0 }}>
                <small>Motivo</small>{judicial.motivo}
              </p>
              {judicial.detalhe && <p className="bloco"><small>Detalhe</small>{judicial.detalhe}</p>}
              {judicial.observacoes && <p className="bloco"><small>Observações</small>{judicial.observacoes}</p>}
              </BlocoQueAbre>
              <BlocoQueAbre chave="processo" titulo="Medida e processo"
                resumo={[judicial.medida, judicial.vara ?? judicial.orgao].filter(Boolean).join(', ')}>
              <ul className="lista">
                <li><b className="ff">{judicial.medida}</b><div className="mutetxt">medida</div></li>
                <li><b className="ff">{judicial.orgao}</b><div className="mutetxt">órgão determinante</div></li>
                {judicial.vara && <li><b className="ff">{judicial.vara}</b><div className="mutetxt">vara</div></li>}
                {judicial.processo && (
                  <li><b className="ff">{judicial.processo}</b><div className="mutetxt">processo</div></li>
                )}
                {judicial.guia && (
                  <li>
                    <b className="ff">{judicial.guia}</b>
                    <div className="mutetxt">
                      guia{judicial.guiaEm ? ` · ${dia(judicial.guiaEm)}` : ''}
                    </div>
                  </li>
                )}
              </ul>
              </BlocoQueAbre>
              {/* A situação judicial MUDA — audiência concentrada, decisão
                  nova, processo que trocou de vara. O motivo do acolhimento e
                  a medida não se editam por aqui: eles são do episódio. */}
              {VE_JUDICIAL.includes(papel) && (
                <button className="btn sec sm" onClick={() => setEditandoJudicial(true)}>
                  Atualizar a situação judicial
                </button>
              )}
            </>
          )}
          {/* Os documentos da área restrita (fase 216, pedido de 14/10): a guia, a
              decisão, o relatório de quando a criança chegou e o que mais a equipe
              técnica precisar guardar, em PDF ou digitalizado, na mesma pasta do dossiê. */}
          {(judicial || semJudicial) && (
            <div style={{ marginTop: 14 }}>
              <DocumentosDaCategoria personId={p.id} categoria="judicial_socioassistencial"
                titulo="Documentos da área restrita"
                explicacao="A guia, as decisões, o relatório de acolhimento e o que mais a equipe técnica guardar. Cada arquivo aberto fica registrado."
                podeAnexar={VE_JUDICIAL.includes(papel)} />
            </div>
          )}
          {/* Aberta, a área restrita também se fecha (fase 255): quem lê o motivo
              do acolhimento com alguém chegando perto precisa tirá-lo da tela num
              toque. Fechar só esconde; abrir de novo fica registrado outra vez. */}
          {(judicial || semJudicial) && (
            <button className="btn sec block" style={{ marginTop: 14 }}
                    onClick={() => { setJudicial(null); setSemJudicial(false); setEditandoJudicial(false); setPrazo(null); }}>
              Fechar a área restrita
            </button>
          )}
        </Secao>
      )}

      {/*
        * A SAÍDA (§15.2).
        *
        * Fica no FIM do perfil, e não num botão de topo: é o ato menos
        * frequente e o mais definitivo desta tela, e um toque errado no lugar
        * onde a mão passa o dia inteiro encerraria o acolhimento de uma
        * criança. Do lado do servidor a saída encerra a permanência e o
        * episódio, cancela transferências pendentes e leva o perfil ao acervo
        * — nada disso é apagamento, e é isso que a tela diz antes de pedir a
        * confirmação.
        */}
      {aba === 'documentos' && REGISTRA_SAIDA.includes(papel) && (
        <Secao titulo="Saída da casa">
          <p className="mutetxt" style={{ marginTop: 0 }}>
            Registrar a saída encerra o acolhimento nesta casa. O perfil <b>não é
            apagado</b>: vai para o acervo histórico com tudo o que foi registrado, e um
            retorno abre episódio novo no mesmo perfil.
          </p>
          {/* A SAÍDA COM A HISTÓRIA (fase 270): o que vai com quem recebe a criança,
              e o que vai com ela. Ver antes de baixar, como todo documento. */}
          <p className="mutetxt">
            Quando a saída estiver combinada, prepare a <b>folha de transição</b>, para quem
            recebe a criança, e o <b>livro da vida</b>, para ela.
          </p>
          <div className="acoes" style={{ marginBottom: 10 }}>
            <button className="btn sec sm" onClick={() => abrirFolhaDaSaida('transicao')}>
              <Icone nome="documento" /> Folha de transição
            </button>
            <button className="btn sec sm" onClick={() => abrirFolhaDaSaida('livro')}>
              <Icone nome="documento" /> Livro da vida
            </button>
          </div>
          <button className="btn sec" onClick={() => setSaindo(true)}>
            Registrar saída de {p.nome}
          </button>
        </Secao>
      )}

      {corrigindo && (
        <FolhaCorrigir
          perfil={p}
          onFechar={() => setCorrigindo(false)}
          onCorrigir={async (dados) => {
            setErro(''); setAviso('');
            try {
              const r = await api<{ aviso?: string }>(
                `/people/${personId}/corrigir-identificacao`,
                { method: 'POST', body: JSON.stringify(dados) });
              setCorrigindo(false);
              setAviso(r?.aviso ?? 'Cadastro corrigido.');
              await recarregar();
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível corrigir o cadastro.');
            }
          }} />
      )}

      {registrandoSaude && (
        <FolhaRegistroDeSaude qual={registrandoSaude} onFechar={() => setRegistrandoSaude(null)}
          onSalvar={async (dados) => {
            const r = await api<{ aviso?: string }>(
              registrandoSaude === 'condicao'
                ? `/people/${personId}/health-conditions`
                : `/people/${personId}/food-restrictions`,
              { method: 'POST', body: JSON.stringify(dados) });
            setRegistrandoSaude(null); setAviso(r?.aviso ?? 'Registrado.');
            await recarregar();
          }} />
      )}

      {encerrandoSaude && (
        <FolhaEncerrarSaude nome={encerrandoSaude.nome} onFechar={() => setEncerrandoSaude(null)}
          onEncerrar={async (motivo) => {
            const r = await api<{ aviso?: string }>(
              encerrandoSaude.qual === 'condicao'
                ? `/people/health-conditions/${encerrandoSaude.id}/end`
                : `/people/food-restrictions/${encerrandoSaude.id}/end`,
              { method: 'POST', body: JSON.stringify({ motivo }) });
            setEncerrandoSaude(null); setAviso(r?.aviso ?? 'Encerrado.');
            await recarregar();
          }} />
      )}

      {editandoDetalhe && (
        <FolhaDetalhe
          perfil={p}
          onFechar={() => setEditandoDetalhe(false)}
          onSalvar={async (campos) => {
            setErro(''); setAviso('');
            try {
              const r = await api<{ aviso?: string; alterado: number }>(
                `/people/${personId}`,
                { method: 'PATCH', body: JSON.stringify(campos) });
              setEditandoDetalhe(false);
              setAviso(r?.aviso ?? 'Perfil atualizado.');
              await recarregar();
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível atualizar o perfil.');
            }
          }} />
      )}

      {editandoJudicial && judicial && (
        <FolhaJudicial
          judicial={judicial}
          onFechar={() => setEditandoJudicial(false)}
          onSalvar={async (campos) => {
            setErro(''); setAviso('');
            try {
              await api(`/people/${personId}/judicial`,
                { method: 'PATCH', body: JSON.stringify(campos) });
              setEditandoJudicial(false);
              setAviso('Situação judicial atualizada, com o seu nome e o horário.');
              setJudicial(await api<Judicial>(`/people/${personId}/judicial`).catch(() => judicial));
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível atualizar.');
            }
          }} />
      )}

      {saindo && (
        <FolhaSaida
          nome={p.nome} personId={personId}
          onAbrirFolha={abrirFolhaDaSaida}
          onFechar={() => setSaindo(false)}
          onConfirmar={async (motivo, agenda) => {
            setErro(''); setAviso('');
            try {
              await api(`/people/${personId}/discharge`,
                { method: 'POST', body: JSON.stringify({ motivo, ...agenda }) });
              setSaindo(false);
              // Volta para a lista: a criança não está mais na casa, e deixar
              // o perfil aberto sugere que ainda está.
              onVoltar();
              return true;
            } catch (e) {
              /* A folha fica aberta, com o que foi escrito (fase 401): a recusa aparece perto
                 do botão, e a lista se relê. */
              setErro(e instanceof Error ? e.message : 'Não foi possível registrar a saída.');
              return false;
            }
          }} />
      )}
      {docDaSaida && (
        <FolhaDocumento
          doc={docDaSaida.doc} onFechar={() => setDocDaSaida(null)}
          exportar={(finalidade: string) => docDaSaida.tipo === 'transicao'
            ? api(`/impacto/saida/${personId}/transicao/export`,
                  { method: 'POST', body: JSON.stringify({ finalidade }) })
            : api(`/impacto/saida/${personId}/livro/export`,
                  { method: 'POST', body: JSON.stringify({ finalidade }) })} />
      )}

      {aba === 'vivencias' && p.memorias.length > 0 && (
        <Secao titulo="Memórias">
          <MemoriasDoPerfil memorias={p.memorias} />
        </Secao>
      )}
    </>
  );
}

/**
 * A FOLHA DA SAÍDA (§15.2).
 *
 * Três coisas que ela protege:
 *
 *  * **o motivo é escrito, não escolhido.** Os botões preenchem o campo e o
 *    texto continua editável: "reintegração familiar" e "reintegração familiar
 *    com acompanhamento da rede de origem" não são a mesma frase, e a segunda
 *    é a que serve daqui a um ano. Uma lista fechada faria a saída fora da
 *    lista ser registrada errada só para caber num botão;
 *  * **a tela diz o que vai acontecer antes de acontecer** — encerra o
 *    acolhimento, cancela transferência pendente, leva ao acervo. Confirmar
 *    sem saber o efeito é o caminho conhecido do arrependimento;
 *  * **não existe desfazer, e a tela avisa.** O caminho de volta é registrar
 *    um retorno, que é episódio NOVO — e é assim que tem de ser: a criança
 *    que voltou não desfez a saída, ela voltou.
 */
/** O que ainda está marcado para quem vai sair (`GET /activities/agenda/saida/:personId`). */
interface MarcadoNaSaida {
  id: string; origem: 'compromisso' | 'atividade'; tipo: string; titulo: string;
  local: string | null; proxima: string | null; hora: string;
  recorrencia: string; ate: string | null; responsavel: string | null;
}
const REPETE: Record<string, string> = {
  diaria: 'todos os dias', semanal: 'toda semana', quinzenal: 'a cada 15 dias', mensal: 'todo mês',
};

function FolhaSaida({ nome, personId, onFechar, onConfirmar, onAbrirFolha }: {
  nome: string; personId: string; onFechar: () => void;
  onConfirmar: (motivo: string, agenda: { encerrar: string[]; manter: string[] }) => Promise<boolean>;
  /** A folha de transição e o livro da vida (fase 270), abertos por cima desta folha. */
  onAbrirFolha: (tipo: 'transicao' | 'livro') => void;
}) {
  const [motivo, setMotivo] = useState('');
  /*
   * O QUE AINDA ESTÁ MARCADO PARA ELA (fase 401, escolhido pelo dono em 23/12): cada
   * compromisso pede uma resposta, encerrar ou manter. Nada vem marcado: a consulta que a
   * família vai levar adiante e a que a casa ainda acompanha se parecem na lista, e quem
   * sabe a diferença é quem registra a saída.
   */
  const [marcados, setMarcados] = useState<MarcadoNaSaida[] | null>(null);
  const [naoLeu, setNaoLeu] = useState('');
  const [decisao, setDecisao] = useState<Record<string, 'encerrar' | 'manter'>>({});
  async function lerMarcados() {
    setNaoLeu('');
    try {
      setMarcados(await api<MarcadoNaSaida[]>(`/activities/agenda/saida/${personId}`));
    } catch (e) {
      setNaoLeu(e instanceof Error ? e.message : 'Não foi possível ler os compromissos.');
    }
  }
  useEffect(() => { void lerMarcados(); }, [personId]);
  const semResposta = (marcados ?? []).filter((m) => !decisao[m.id]).length;
  const pode = motivo.trim().length >= 3 && marcados !== null && semResposta === 0;
  const escolhidos = (d: 'encerrar' | 'manter') =>
    (marcados ?? []).filter((m) => decisao[m.id] === d).map((m) => m.id);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-saida"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-saida">Registrar a saída de {nome}</h3>
        <div className="notice c-warn">
          Isto encerra o acolhimento nesta casa: a criança sai da chamada, da rotina e da
          contagem da casa, e uma solicitação de transferência pendente sobre ela é
          cancelada. <b>O perfil não é apagado</b> — vai para o acervo, com o histórico
          inteiro.
        </div>

        <label className="f" htmlFor="saida-motivo">
          Motivo da saída <small>— com as suas palavras; os botões só ajudam a começar</small>
        </label>
        <div className="opts">
          {MOTIVOS_DE_SAIDA.map((m) => (
            <button type="button" key={m} className="opt c-info"
                    aria-pressed={motivo === m} onClick={() => setMotivo(m)}>
              {m}
            </button>
          ))}
        </div>
        <textarea id="saida-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: reintegração familiar, com acompanhamento da rede de origem; determinação da Vara em 12/08." />

        {naoLeu && (
          <div className="notice c-warn" role="alert">
            {naoLeu}{' '}
            <button type="button" className="btn sec sm" onClick={() => void lerMarcados()}>Tentar de novo</button>
          </div>
        )}
        {marcados !== null && marcados.length > 0 && (
          <div className="stack marcados-na-saida" role="group" aria-labelledby="t-marcados">
            <div className="row">
              <b className="ff grow" id="t-marcados">
                {quantos(marcados.length, 'compromisso marcado', 'compromissos marcados')} para {nome}
              </b>
              {marcados.length > 1 && (
                <button type="button" className="btn sec sm"
                        onClick={() => setDecisao(Object.fromEntries(marcados.map((m) => [m.id, 'encerrar' as const])))}>
                  Encerrar todos
                </button>
              )}
            </div>
            <p className="mutetxt" style={{ margin: 0 }}>
              O que você encerrar sai da agenda, com o motivo da saída escrito. O que você mantiver
              continua na agenda da casa até alguém encerrar.
            </p>
            {marcados.map((m) => (
              <div className="bloco" key={m.id} role="group" aria-label={m.titulo}>
                <b className="ff">{m.titulo}</b>
                <div className="mutetxt">
                  {m.proxima ? `${dia(m.proxima)} às ${m.hora}` : `Às ${m.hora}, sem data próxima`}
                  {REPETE[m.recorrencia] ? ` · ${REPETE[m.recorrencia]}${m.ate ? ` até ${dia(m.ate)}` : ''}` : ''}
                  {m.local ? ` · ${m.local}` : ''}
                  {m.responsavel ? ` · com ${m.responsavel}` : ''}
                </div>
                <div className="opts" style={{ marginTop: 8 }}>
                  <button type="button" className="opt c-info" aria-pressed={decisao[m.id] === 'encerrar'}
                          onClick={() => setDecisao((d) => ({ ...d, [m.id]: 'encerrar' }))}>Encerrar</button>
                  <button type="button" className="opt c-info" aria-pressed={decisao[m.id] === 'manter'}
                          onClick={() => setDecisao((d) => ({ ...d, [m.id]: 'manter' }))}>Manter na agenda</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <p className="mutetxt" style={{ marginBottom: 6 }}>
          Antes de registrar, prepare o que vai com ela: a folha de transição, para quem a
          recebe, e o livro da vida, para ela.
        </p>
        <div className="acoes" style={{ marginBottom: 10 }}>
          <button type="button" className="btn sec sm" onClick={() => onAbrirFolha('transicao')}>
            Folha de transição
          </button>
          <button type="button" className="btn sec sm" onClick={() => onAbrirFolha('livro')}>
            Livro da vida
          </button>
        </div>

        <p className="mutetxt">
          Não há como desfazer. Se a criança voltar, registre um <b>retorno</b> pelo acervo —
          ele abre um episódio novo, e nada do episódio anterior é reativado sozinho.
        </p>

        <OQueFalta itens={[
          motivo.trim().length < 3 && 'escrever o motivo da saída',
          semResposta > 0 && `dizer o que fazer com ${quantos(semResposta, 'compromisso', 'compromissos')}`,
          marcados === null && !!naoLeu && 'ler os compromissos dela',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={async () => {
            const ok = await onConfirmar(motivo.trim(),
              { encerrar: escolhidos('encerrar'), manter: escolhidos('manter') });
            if (!ok) await lerMarcados();
          }}>
            Registrar a saída
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * A FOLHA DO RETORNO (§15.3).
 *
 * O retorno não restaura nada. Ele abre um episódio NOVO no mesmo perfil, e o
 * que estava ativo no episódio anterior — medicamento, alergia, restrição —
 * continua no histórico esperando revisão da Enfermagem. Reativar sozinho uma
 * prescrição de um ano atrás é o tipo de gentileza automática que termina numa
 * dose errada.
 */
export function FolhaRetorno({ pessoa, onFechar, onConfirmar }: {
  pessoa: NoAcervo; onFechar: () => void; onConfirmar: () => void;
}) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-ret"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-ret">Registrar o retorno de {pessoa.nome}</h3>
        <div className="notice c-info">
          O retorno abre um <b>episódio novo</b> no mesmo perfil. Nada é apagado e nada
          é reativado sozinho.
        </div>
        {pessoa.saiuEm && (
          <div className="bloco">
            <small>Saiu em</small>{dia(pessoa.saiuEm)}
            {pessoa.motivoDaSaida ? ` — ${pessoa.motivoDaSaida}` : ''}
          </div>
        )}
        <p className="mutetxt">
          <b>Antes de reativar qualquer coisa</b>, revise com a Enfermagem os medicamentos,
          as alergias e as restrições alimentares do episódio anterior. Elas continuam no
          histórico, e é uma pessoa que decide o que volta a valer.
        </p>
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" onClick={onConfirmar}>Registrar o retorno</button>
        </div>
      </div>
    </div>
  );
}

/*
 * AS ABAS DO PERFIL (fase 208; reorganizadas na 221, pedido de 14/10).
 *
 * O perfil é ferramenta de trabalho com aquela criança, e não o painel do
 * plantão. Ele abre na GERAL, com os dados dela: quem é, a casa, o tempo de
 * acolhimento, a escola e a família. O dia de hoje (o remédio das 20h, o
 * almoço, a chamada) é da ATA e do Dia; no perfil, o que a equipe registrou
 * se CONSULTA na aba Dia a dia, dia por dia. E os Atendimentos são os da
 * equipe técnica, em linha do tempo, o mais novo em cima.
 *
 * O que protege a criança (alergia e restrição) continua ACIMA das abas, em
 * todas elas: ninguém precisa escolher a aba certa para saber que a Alice não
 * come amendoim (fase 202).
 *
 * A cor da aba diz de que PARTE da vida dela é o que está aberto. Ela não é a
 * cor de estado, de autor nem de cargo: mora só na barra da aba e no desenho,
 * nunca numa pílula, e o nome da aba vem sempre escrito.
 */
/*
 * A BARRA DE AÇÕES DO PERFIL (fase 308, decidido em 10/11 a partir de um sistema que a Fundação
 * mostrou): o que se registra para esta criança, num lugar só, no alto do perfil. Cada botão vai
 * à aba do assunto e abre o MESMO formulário que já mora lá; a barra não grava nada nem tem
 * regra própria, e só mostra a ação a quem o formulário de lá também aparece.
 */
type AcaoDoPerfil = { rotulo: string; icone: string; aba?: AbaDoPerfil; botao?: string; dossie?: boolean };
function acoesDoPerfil(papel: string): AcaoDoPerfil[] {
  const acoes: AcaoDoPerfil[] = [];
  if (QUEM_REGISTRA_ATENDIMENTO.includes(papel)) {
    acoes.push({ rotulo: 'Registrar atendimento', icone: 'escrever', aba: 'atendimentos', botao: 'Registrar atendimento da equipe técnica' });
  } else if (QUEM_REGISTRA_COMPORTAMENTAL.includes(papel)) {
    acoes.push({ rotulo: 'Atendimento comportamental', icone: 'escrever', aba: 'geral', botao: 'Registrar atendimento comportamental' });
  }
  if (REGISTRA_EVOLUCAO.includes(papel)) {
    acoes.push({ rotulo: 'Atendimento de saúde', icone: 'saude_ic', aba: 'saude', botao: 'Registrar atendimento de saúde' });
  }
  if (['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(papel)) {
    acoes.push({ rotulo: 'Anexar documento', icone: 'anexo', dossie: true });
  }
  if (QUEM_CADASTRA.includes(papel)) {
    acoes.push({ rotulo: 'Acrescentar familiar', icone: 'telefone', aba: 'familia', botao: 'Acrescentar contato' });
    acoes.push({ rotulo: 'Registrar conquista', icone: 'conquista', aba: 'vivencias', botao: 'Registrar conquista' });
  }
  return acoes;
}
function AcoesDoPerfil({ papel, onAba, onDossie }: {
  papel: string; onAba: (a: AbaDoPerfil) => void; onDossie: () => void;
}) {
  const acoes = acoesDoPerfil(papel);
  const [falta, setFalta] = useState('');
  if (!acoes.length) return null;
  function fazer(a: AcaoDoPerfil) {
    setFalta('');
    if (a.dossie) { onDossie(); return; }
    if (a.aba) onAba(a.aba);
    /* A aba monta o formulário dela; o botão de lá é que abre a folha, com a regra de lá. */
    const ate = Date.now() + 2000;
    const procurar = () => {
      const alvo = botaoQueAbre(a.botao ?? '');
      if (alvo) { alvo.scrollIntoView({ block: 'center' }); alvo.click(); return; }
      if (Date.now() < ate) { window.setTimeout(procurar, 80); return; }
      setFalta(`Abri a aba, mas o formulário de ${a.rotulo.toLowerCase()} não está aqui para o seu cargo.`);
    };
    window.setTimeout(procurar, 60);
  }
  return (
    <div className="acoes-do-perfil" role="group" aria-label="Registrar para esta criança">
      {acoes.map((a) => (
        <button key={a.rotulo} type="button" className="btn sm sec" onClick={() => fazer(a)}>
          <Icone nome={a.icone} /> {a.rotulo}
        </button>
      ))}
      {falta && <p className="mutetxt" role="status" style={{ margin: 0, width: '100%' }}>{falta}</p>}
    </div>
  );
}
const ABAS_DO_PERFIL: { id: AbaDoPerfil; rotulo: string; icone: string }[] = [
  { id: 'geral', rotulo: 'Geral', icone: 'identidade' },
  { id: 'familia', rotulo: 'Família e visitas', icone: 'casas' },
  { id: 'saude', rotulo: 'Saúde', icone: 'saude_ic' },
  { id: 'rotina', rotulo: 'Dia a dia', icone: 'linha_do_dia' },
  { id: 'educacao', rotulo: 'Educação', icone: 'formatura' },
  /* VIVÊNCIAS (fase 277, decisão de 05/11): a vida na casa, as conquistas, as fotos
     e as memórias saem do fim da Geral e ganham a aba delas. Nada sumiu. */
  { id: 'vivencias', rotulo: 'Vivências', icone: 'conquista' },
  { id: 'atendimentos', rotulo: 'Atendimentos', icone: 'ouvir' },
  { id: 'judiciario', rotulo: 'Judiciário', icone: 'instituicao' },
  { id: 'documentos', rotulo: 'Documentos', icone: 'documento' },
];
function AbasDoPerfil({ aba, onAba, leAtendimento }: {
  aba: AbaDoPerfil; onAba: (a: AbaDoPerfil) => void; leAtendimento: boolean;
}) {
  /* Os Atendimentos da equipe técnica são lidos pela equipe técnica, pela
     coordenação e pela gestão: para os outros cargos a aba nem aparece. */
  const abas = ABAS_DO_PERFIL.filter((a) => a.id !== 'atendimentos' || leAtendimento);
  /* No celular as abas são uma faixa que rola de lado (fase 378): a aba aberta, também
     quando quem a abre é a barra de ações ou a Acolhe+AI, entra na vista. Só a faixa
     anda; a página não rola. */
  const faixa = useRef<HTMLElement>(null);
  useEffect(() => {
    const f = faixa.current;
    const on = f?.querySelector<HTMLElement>('.aba-perfil.on');
    if (!f || !on || f.scrollWidth <= f.clientWidth) return;
    const esq = on.offsetLeft - f.offsetLeft;
    if (esq < f.scrollLeft || esq + on.offsetWidth > f.scrollLeft + f.clientWidth - 24) {
      f.scrollLeft = Math.max(0, esq - 12);
    }
  }, [aba]);
  return (
    <nav className="abas-perfil" role="tablist" aria-label="Partes do perfil" ref={faixa}>
      {abas.map((a) => (
        <button key={a.id} type="button" role="tab" aria-selected={aba === a.id}
                className={`aba-perfil aba-${a.id}${aba === a.id ? ' on' : ''}`}
                onClick={() => onAba(a.id)}>
          <Icone nome={a.icone} tamanho={18} /> {a.rotulo}
        </button>
      ))}
    </nav>
  );
}
