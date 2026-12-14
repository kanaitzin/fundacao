/**
 * REGISTRAR DE FORA DO PERFIL (fase 374, pedido do dono em 13/12: *fui tentar registrar algo da
 * saúde e não consegui, só dá pelo perfil*).
 *
 * Treze registros da criança só abriam dentro do perfil dela: quem estava na tela Saúde
 * precisava sair, achar a criança e achar a aba. Aqui eles abrem de onde a pessoa está: escolhe
 * o que registrar, escolhe a criança, e o MESMO formulário do perfil aparece por cima da tela.
 * O registro continua salvo no perfil, pela mesma rota e com as mesmas regras do servidor; este
 * arquivo não tem regra própria, só repete quem vê cada formulário no perfil.
 *
 * Dois lugares usam: o botão Registrar no alto de toda tela (todos os registros do cargo) e as
 * telas do assunto (a Saúde mostra os de saúde, os Acompanhamentos os atendimentos).
 */
import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { Avatar } from './avatar';
import { Icone } from './icones';
import { base64De } from './anexos';
import {
  FolhaEvolucao, FolhaRegistroDeSaude, FolhaAtendimentoTecnico, FolhaEncontro, FolhaContato,
  FolhaConquistaDoPerfil, FolhaVinculo, FolhaEvolucaoEducacional, FolhaConceito,
  CADASTRA_ESQUEMA, QUEM_CADASTRA, REGISTRA_EVOLUCAO, ESCREVE_SAUDE, ESCREVEM_EDUCACAO,
} from './screens/Acolhidos';
import { FolhaPrescricao } from './screens/Saude';
import { Dossie } from './screens/Dossie';
import {
  QUEM_REGISTRA_ATENDIMENTO, QUEM_REGISTRA_COMPORTAMENTAL,
} from '../../backend/src/modules/people/atendimento-tecnico.regra';
import { ESCREVE_ENCONTRO } from '../../backend/src/modules/people/encontros-e-visitas.regra';
import { QUEM_POE_FOTO } from '../../backend/src/modules/people/foto.regra';

export type GrupoDeRegistro = 'saude' | 'atendimentos' | 'familia' | 'educacao' | 'vivencias';

export type TipoDeRegistro =
  | 'saude_atendimento' | 'saude_medicamento' | 'saude_condicao' | 'saude_restricao'
  | 'atendimento_tecnico' | 'atendimento_comportamental'
  | 'familia_encontro' | 'familia_contato'
  | 'educacao_vinculo' | 'educacao_evolucao' | 'educacao_conceito'
  | 'conquista' | 'documento';

/** Cada registro, com quem o vê no perfil (as mesmas listas que o perfil lê). */
export const REGISTROS_DE_FORA: {
  id: TipoDeRegistro; rotulo: string; grupo: GrupoDeRegistro; icone: string; quem: string[];
}[] = [
  { id: 'saude_atendimento', rotulo: 'Atendimento de saúde', grupo: 'saude', icone: 'saude_ic', quem: REGISTRA_EVOLUCAO },
  { id: 'saude_medicamento', rotulo: 'Medicamento', grupo: 'saude', icone: 'medicamento', quem: CADASTRA_ESQUEMA },
  { id: 'saude_condicao', rotulo: 'Alergia ou condição', grupo: 'saude', icone: 'alerta', quem: ESCREVE_SAUDE },
  { id: 'saude_restricao', rotulo: 'Restrição alimentar', grupo: 'saude', icone: 'refeicao', quem: ESCREVE_SAUDE },
  { id: 'atendimento_tecnico', rotulo: 'Atendimento da equipe técnica', grupo: 'atendimentos', icone: 'escrever', quem: QUEM_REGISTRA_ATENDIMENTO },
  { id: 'atendimento_comportamental', rotulo: 'Atendimento comportamental', grupo: 'atendimentos', icone: 'escrever',
    quem: QUEM_REGISTRA_COMPORTAMENTAL.filter((c) => !QUEM_REGISTRA_ATENDIMENTO.includes(c)) },
  { id: 'familia_encontro', rotulo: 'Encontro ou visita', grupo: 'familia', icone: 'casas', quem: ESCREVE_ENCONTRO },
  { id: 'familia_contato', rotulo: 'Familiar ou contato', grupo: 'familia', icone: 'telefone', quem: QUEM_CADASTRA },
  { id: 'educacao_vinculo', rotulo: 'Vínculo escolar', grupo: 'educacao', icone: 'formatura', quem: ESCREVEM_EDUCACAO },
  { id: 'educacao_evolucao', rotulo: 'Evolução escolar', grupo: 'educacao', icone: 'livros', quem: ESCREVEM_EDUCACAO },
  { id: 'educacao_conceito', rotulo: 'Conceito do bimestre', grupo: 'educacao', icone: 'certificado',
    quem: ['equipe_tecnica', 'coordenador', 'lider_diurno'] },
  { id: 'conquista', rotulo: 'Conquista', grupo: 'vivencias', icone: 'conquista', quem: QUEM_CADASTRA },
  { id: 'documento', rotulo: 'Documento no dossiê', grupo: 'vivencias', icone: 'anexo',
    quem: ['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'] },
];

export const NOME_DO_GRUPO: Record<GrupoDeRegistro, string> = {
  saude: 'Saúde', atendimentos: 'Atendimentos', familia: 'Família', educacao: 'Educação',
  vivencias: 'Conquistas e documentos',
};

export function registrosDoCargo(papel: string, grupos?: GrupoDeRegistro[]) {
  return REGISTROS_DE_FORA.filter((r) => r.quem.includes(papel)
    && (!grupos || grupos.includes(r.grupo)));
}

type Crianca = { id: string; nome: string; idade?: number; temFoto?: boolean };

/**
 * O botão e o caminho inteiro. `grupos` limita aos registros da tela; sem `grupos`, todos os do
 * cargo. `compacto` é o botão de ícone do alto da tela.
 */
export function Registrar({ houseId, papel, grupos, compacto = false, rotulo }: {
  houseId: string; papel: string; grupos?: GrupoDeRegistro[]; compacto?: boolean; rotulo?: string;
}) {
  const tipos = registrosDoCargo(papel, grupos);
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState<TipoDeRegistro | null>(null);
  const [crianca, setCrianca] = useState<Crianca | null>(null);
  const [recado, setRecado] = useState('');
  if (!tipos.length) return null;

  function fechar() { setAberto(false); setTipo(null); setCrianca(null); }
  const sozinho = tipos.length === 1 ? tipos[0].id : null;
  function gravou(msg: string) { fechar(); setRecado(msg); }

  return (
    <>
      {compacto ? (
        <button data-acolhe-abre="" type="button" className="iconbtn com-rotulo" title="Registrar"
                aria-label="Registrar para uma criança" onClick={() => { setRecado(''); setTipo(sozinho); setCrianca(null); setAberto(true); }}>
          <Icone nome="escrever" /><span className="rotulo-topo" aria-hidden="true">Registrar</span>
        </button>
      ) : (
        <button data-acolhe-abre="" type="button" className="btn sec block registrar-de-fora" onClick={() => { setRecado(''); setTipo(sozinho); setCrianca(null); setAberto(true); }}>
          <Icone nome="escrever" /> {rotulo ?? 'Registrar para uma criança'}
        </button>
      )}
      {recado && (
        <div className={`notice c-ok ${compacto ? 'recado-da-vez' : ''}`} role="status">
          {recado}{' '}
          <button type="button" className="btn sm ghost" onClick={() => setRecado('')}>Entendi</button>
        </div>
      )}
      {aberto && !crianca && (
        <EscolherOQueEQuem houseId={houseId} tipos={tipos} tipo={tipo} onTipo={setTipo}
          onCrianca={setCrianca} onFechar={fechar} />
      )}
      {aberto && tipo && crianca && (
        <OFormulario tipo={tipo} crianca={crianca} houseId={houseId} papel={papel}
          onFechar={fechar} onVoltar={() => setCrianca(null)} onGravou={gravou} />
      )}
    </>
  );
}

function EscolherOQueEQuem({ houseId, tipos, tipo, onTipo, onCrianca, onFechar }: {
  houseId: string; tipos: typeof REGISTROS_DE_FORA; tipo: TipoDeRegistro | null;
  onTipo: (t: TipoDeRegistro | null) => void; onCrianca: (c: Crianca) => void; onFechar: () => void;
}) {
  const [criancas, setCriancas] = useState<Crianca[] | null>(null);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');
  useEffect(() => {
    let vivo = true;
    api<Crianca[]>(`/people?houseId=${houseId}`)
      .then((l) => { if (vivo) setCriancas(l); })
      .catch(() => { if (vivo) { setCriancas([]); setErro('Não consegui trazer as crianças da casa. Tente de novo.'); } });
    return () => { vivo = false; };
  }, [houseId]);
  const grupos = useMemo(() => [...new Set(tipos.map((t) => t.grupo))], [tipos]);
  const escolhido = tipos.find((t) => t.id === tipo);
  const achadas = (criancas ?? []).filter((c) =>
    c.nome.toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR')));

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-registrar"
         onClick={(ev) => { if (ev.target === ev.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-registrar">{escolhido ? `Registrar ${escolhido.rotulo.toLocaleLowerCase('pt-BR')}` : 'O que você vai registrar?'}</h3>
        {!escolhido && grupos.map((g) => (
          <div key={g}>
            {grupos.length > 1 && <label className="f">{NOME_DO_GRUPO[g]}</label>}
            <div className="opts">
              {tipos.filter((t) => t.grupo === g).map((t) => (
                <button key={t.id} type="button" className="opt" onClick={() => onTipo(t.id)}>
                  <Icone nome={t.icone} /> {t.rotulo}
                </button>
              ))}
            </div>
          </div>
        ))}
        {escolhido && (
          <>
            <p className="mutetxt">De qual criança? O registro fica no perfil dela.</p>
            {(criancas?.length ?? 0) > 6 && (
              <input className="in" type="search" placeholder="Buscar pelo nome" aria-label="Buscar a criança pelo nome"
                     value={busca} onChange={(e) => setBusca(e.target.value)} />
            )}
            {erro && <div className="notice c-crit" role="alert">{erro}</div>}
            {criancas === null && <p className="mutetxt">Abrindo a lista da casa…</p>}
            {criancas !== null && !erro && achadas.length === 0 && (
              <p className="mutetxt">{busca ? 'Nenhuma criança com esse nome na casa.' : 'Nenhuma criança acolhida na casa.'}</p>
            )}
            <ul className="lista registrar-criancas">
              {achadas.map((c) => (
                <li key={c.id}>
                  <button type="button" className="row linha-que-abre" onClick={() => onCrianca(c)}>
                    <Avatar nome={c.nome} de={{ acolhido: c.id }} temFoto={c.temFoto} tamanho={36} />
                    <span className="grow"><b className="ff">{c.nome}</b>
                      {c.idade != null && <span className="mutetxt"> · {c.idade} anos</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="row rodape">
          {escolhido && tipos.length > 1 && (
            <button type="button" className="btn ghost" onClick={() => onTipo(null)}>← Voltar</button>
          )}
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/** O formulário do perfil, com a gravação que o perfil faz. */
function OFormulario({ tipo, crianca, houseId, papel, onFechar, onVoltar, onGravou }: {
  tipo: TipoDeRegistro; crianca: Crianca; houseId: string; papel: string;
  onFechar: () => void; onVoltar: () => void; onGravou: (msg: string) => void;
}) {
  const [erro, setErro] = useState('');
  const [vocab, setVocab] = useState<{
    conceitos: { cod: string; label: string }[]; bimestres: { cod: number; label: string }[];
    tiposDeVinculo?: { cod: string; label: string }[]; turnos?: { cod: string; label: string }[];
  } | null>(null);
  const precisaVocab = tipo === 'educacao_vinculo' || tipo === 'educacao_conceito';
  useEffect(() => {
    if (!precisaVocab) return;
    let vivo = true;
    api<typeof vocab>('/nursing/education/kinds').then((v) => { if (vivo) setVocab(v); })
      .catch(() => { if (vivo) setErro('Não consegui trazer as listas da educação. Tente de novo.'); });
    return () => { vivo = false; };
  }, [precisaVocab]);
  const p = crianca;
  const pid = encodeURIComponent(p.id);

  /* Os formulários que esperam a gravação mostram a recusa dentro deles; os que não esperam
     (o atendimento de saúde e o medicamento) recebem a recusa aqui, no alto. */
  async function grava<T>(caminho: () => Promise<T>, msg: (r: T) => string) {
    setErro('');
    const r = await caminho();
    onGravou(msg(r));
  }
  function gravaSemEsperar<T>(caminho: () => Promise<T>, msg: (r: T) => string) {
    grava(caminho, msg).catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível registrar.'));
  }
  const avisoDe = (padrao: string) => (r: { aviso?: string } | null | undefined) =>
    `${r?.aviso ?? padrao} Fica no perfil de ${p.nome}.`;

  const erroNaTela = erro && (
    <div className="notice c-crit registrar-erro" role="alert">{erro}</div>
  );

  if (tipo === 'documento') {
    return (
      <div className="registrar-por-cima" role="dialog" aria-modal="true" aria-label={`Dossiê de ${p.nome}`}>
        <Dossie personId={p.id} nome={p.nome} papel={papel} onVoltar={onFechar} />
      </div>
    );
  }
  if (precisaVocab && !vocab) {
    return (
      <div className="overlay" role="dialog" aria-modal="true" aria-label="Abrindo">
        <div className="sheet modal">
          {erro ? erroNaTela : <p className="mutetxt">Abrindo o formulário…</p>}
          <div className="row rodape">
            <button type="button" className="btn ghost" onClick={onVoltar}>← Voltar</button>
            <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          </div>
        </div>
      </div>
    );
  }

  const quadro = (() => {
    switch (tipo) {
      case 'saude_atendimento':
        return <FolhaEvolucao nome={p.nome} personId={p.id} onFechar={onFechar}
          onEnviar={(corpo) => gravaSemEsperar(() => api<{ aviso?: string }>('/nursing/evolutions', {
            method: 'POST', body: JSON.stringify({ personId: p.id, houseId, ...corpo }) }),
            avisoDe('Atendimento enviado para a triagem da Enfermagem.'))} />;
      case 'saude_medicamento':
        return <FolhaPrescricao acolhidos={[]} fixo={{ id: p.id, nome: p.nome }} onFechar={onFechar}
          onGravar={(corpo) => gravaSemEsperar(() => api<{ aviso?: string }>('/medications/prescriptions', {
            method: 'POST', body: JSON.stringify({ houseId, ...corpo }) }),
            (r) => r?.aviso ?? `${String(corpo.medicamento)} entrou como rascunho de ${p.nome}. Ele só vai para a grade da casa depois de assinado na tela Saúde, em Esquemas.`)} />;
      case 'saude_condicao':
      case 'saude_restricao': {
        const qual = tipo === 'saude_condicao' ? 'condicao' : 'restricao';
        return <FolhaRegistroDeSaude qual={qual} onFechar={onFechar}
          onSalvar={(dados) => grava(() => api<{ aviso?: string }>(
            qual === 'condicao' ? `/people/${pid}/health-conditions` : `/people/${pid}/food-restrictions`,
            { method: 'POST', body: JSON.stringify(dados) }), avisoDe('Registrado.'))} />;
      }
      case 'atendimento_tecnico':
      case 'atendimento_comportamental':
        return <FolhaAtendimentoTecnico personId={p.id} nome={p.nome} houseId={houseId}
          soComportamental={tipo === 'atendimento_comportamental'}
          onFechar={onFechar} onRegistrado={(msg) => onGravou(`${msg} Fica no perfil de ${p.nome}.`)} />;
      case 'familia_encontro':
        return <FolhaEncontro onFechar={onFechar}
          onGravar={(corpo) => grava(() => api<{ aviso?: string }>(`/people/${pid}/encontros-e-visitas`, {
            method: 'POST', body: JSON.stringify(corpo) }), avisoDe('Registrado.'))} />;
      case 'familia_contato':
        return <FolhaContato nome={p.nome} podePorFoto={QUEM_POE_FOTO.includes(papel)} onFechar={onFechar}
          onSalvar={(d, foto) => grava(async () => {
            const c = await api<{ id: string }>(`/people/${pid}/contacts`, { method: 'POST', body: JSON.stringify(d) });
            if (foto && c?.id) {
              await api(`/people/contacts/${c.id}/photo`, {
                method: 'POST', body: JSON.stringify({ conteudo: base64De(foto.dataUrl), nomeArquivo: foto.nome }) });
            }
            return null;
          }, avisoDe('Familiar acrescentado.'))} />;
      case 'educacao_vinculo':
        return <FolhaVinculo tipos={vocab?.tiposDeVinculo ?? []} turnos={vocab?.turnos ?? []} atual={null}
          onFechar={onFechar}
          onSalvar={(corpo) => grava(() => api<{ aviso?: string }>(`/nursing/education/${pid}/links`, {
            method: 'POST', body: JSON.stringify(corpo) }), avisoDe('Vínculo cadastrado.'))} />;
      case 'educacao_evolucao':
        return <FolhaEvolucaoEducacional onFechar={onFechar}
          onSalvar={(corpo) => grava(() => api<{ aviso?: string }>(`/nursing/education/${pid}/evolutions`, {
            method: 'POST', body: JSON.stringify({ ...corpo, houseId }) }), avisoDe('Evolução registrada.'))} />;
      case 'educacao_conceito':
        return <FolhaConceito conceitos={vocab?.conceitos ?? []} bimestres={vocab?.bimestres ?? []}
          onFechar={onFechar}
          onSalvar={(corpo) => grava(() => api<{ aviso?: string }>(`/nursing/education/${pid}/concepts`, {
            method: 'POST', body: JSON.stringify(corpo) }), avisoDe('Conceito registrado.'))} />;
      case 'conquista':
        return <FolhaConquistaDoPerfil perfil={{ id: p.id, nome: p.nome } as never} onFechar={onFechar}
          onSalvou={() => onGravou(`Conquista registrada. Fica no perfil de ${p.nome}.`)} />;
      default:
        return null;
    }
  })();

  return (
    <>
      <div className="registrar-para" role="status">
        <span>Para <b>{p.nome}</b></span>
        <button type="button" className="btn sm ghost" onClick={onVoltar}>Trocar a criança</button>
      </div>
      {erroNaTela}
      {quadro}
    </>
  );
}
