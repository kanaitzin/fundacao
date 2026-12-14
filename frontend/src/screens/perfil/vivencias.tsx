/** A aba Vivências do perfil: a vida na casa, as fotos em que ela aparece, as memórias e as conquistas. */
import { useCallback, useEffect, useState } from 'react';
import { TIPOS_DE_VIVENCIA } from '../../../../backend/src/modules/people/dossie-exigido';
import { OQueFalta } from '../../o-que-falta';
import { api } from '../../api';
import { EscolherAnexo, Escolhido, base64De } from '../../anexos';
import { dia, maisNovoEmCima } from '../../rotulos';
import { Icone } from '../../icones';
import { useAosPoucos } from '../../aos-poucos';
import { dataNaInstituicao } from '../../../../backend/src/kernel/common/tempo';
import { QUEM_CADASTRA, Secao } from './comum';
import type { PerfilDaCrianca } from './comum';
import { duracao, Contas } from './geral';
import type { NumerosDaCrianca } from './geral';

/** As memórias do perfil, as mais recentes e as antigas aos poucos (fase 368). */
export function MemoriasDoPerfil({ memorias }: { memorias: PerfilDaCrianca['memorias'] }) {
  const lista = useAosPoucos(maisNovoEmCima(memorias, (m) => m.happened_on));
  return (
    <>
          <ul className="lista">
            {lista.mostrados.map((m) => (
              <li key={m.id}>
                <b className="ff">{m.description}</b>
                <div className="mutetxt">
                  {TIPOS_DE_VIVENCIA.find((t) => t.code === m.event_type)?.label ?? m.event_type} · {dia(m.happened_on)}
                  {m.por ? ` · registrou ${m.por}` : ''}
                </div>
              </li>
            ))}
          </ul>
      {lista.botao}
    </>
  );
}

/* A VIDA NA CASA (fase 208): o aniversário e o tempo de casa, em frase, e desde
   a 221 os números dela. As conquistas vêm logo abaixo. */
export function VidaNaCasa({ perfil, numeros }: { perfil: PerfilDaCrianca; numeros: NumerosDaCrianca | null }) {
  const hoje = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) + 'T12:00:00Z');
  const linhas: string[] = [];
  if (perfil.nascimento) {
    const [, m, d] = perfil.nascimento.split('-').map(Number);
    let prox = new Date(Date.UTC(hoje.getUTCFullYear(), m - 1, d, 12));
    if (prox < hoje) prox = new Date(Date.UTC(hoje.getUTCFullYear() + 1, m - 1, d, 12));
    const faltam = Math.round((prox.getTime() - hoje.getTime()) / 86_400_000);
    const quando = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
    linhas.push(faltam === 0 ? `Hoje é o aniversário de ${perfil.nome}: ${perfil.idade} anos.`
      : `Faz aniversário em ${quando}${faltam <= 30 ? `, daqui a ${faltam} ${faltam === 1 ? 'dia' : 'dias'}` : ''}.`);
  }
  if (perfil.casaAtual?.desde) {
    /* `desde` é instante (o começo da estada), e não data: somar 'T12:00:00Z' dava "há NaN anos" (fase 368).
       E a criança cadastrada hoje, acolhida antes, mora na casa desde o ingresso: os números dizem. */
    const desde = numeros?.geral.casaDesde ?? dataNaInstituicao(new Date(perfil.casaAtual.desde));
    const dias = Math.max(0, Math.round((hoje.getTime() - new Date(desde + 'T12:00:00Z').getTime()) / 86_400_000));
    linhas.push(`Mora na ${perfil.casaAtual.codigo} desde ${dia(desde)}, há ${duracao(dias)}.`);
  }
  const v = numeros?.vida;
  return (
    <>
      {v && (
        <Contas titulo={`A vida de ${perfil.nome} na casa em números`} itens={[
          { n: v.conquistas, rotulo: 'conquistas registradas' },
          { n: v.fotosEmQueAparece, rotulo: 'fotos de vivências em que aparece' },
          { n: perfil.memorias.length, rotulo: 'memórias guardadas' },
        ]} />
      )}
      <Secao titulo="Vida na casa">
        {linhas.map((l) => <p key={l} className="bloco" style={{ marginTop: 0 }}>{l}</p>)}
        {v?.ultimaConquista && (
          <p className="bloco" style={{ marginTop: 0 }}>
            A conquista mais recente foi em {dia(v.ultimaConquista.dia)}.
          </p>
        )}
        <p className="mutetxt" style={{ margin: 0 }}>
          O álbum inteiro de {perfil.nome} fica no dossiê, na aba Documentos.
        </p>
      </Secao>
    </>
  );
}

/*
 * AS FOTOS EM QUE ELA APARECE (fase 209): fotos de vivências de outras crianças
 * da casa em que alguém da equipe a marcou. A miniatura na lista, a inteira no
 * toque. Nenhum rosto é reconhecido pela máquina.
 */
interface FotoEmQueAparece {
  marcaId: string; fotoId: string; vivenciaId: string; donoId: string; descricao: string;
  quando: string; autorizacaoRegistrada: boolean; marcadaPor: string | null;
}
export function FotosEmQueAparece({ personId, nome }: { personId: string; nome: string }) {
  const [fotos, setFotos] = useState<FotoEmQueAparece[]>([]);
  const [srcs, setSrcs] = useState<Record<string, string>>({});
  const [aberta, setAberta] = useState<{ f: FotoEmQueAparece; src: string } | null>(null);
  useEffect(() => {
    let vivo = true;
    api<FotoEmQueAparece[]>(`/people/${personId}/aparece-em`).then(async (l) => {
      if (!vivo) return;
      setFotos(l);
      for (const f of l) {
        try {
          const a = await api<{ tipo: string; conteudo: string }>(
            `/people/${f.donoId}/memories/${f.vivenciaId}/photos/${f.fotoId}/miniatura`);
          if (vivo) setSrcs((x) => ({ ...x, [f.fotoId]: `data:${a.tipo};base64,${a.conteudo}` }));
        } catch { /* sem a miniatura, fica a frase */ }
      }
    }).catch(() => setFotos([]));
    return () => { vivo = false; };
  }, [personId]);
  async function abrir(f: FotoEmQueAparece) {
    try {
      const a = await api<{ tipo: string; conteudo: string }>(
        `/people/${f.donoId}/memories/${f.vivenciaId}/photos/${f.fotoId}`);
      setAberta({ f, src: `data:${a.tipo};base64,${a.conteudo}` });
    } catch { /* a foto que não abre não abre a folha */ }
  }
  if (!fotos.length) return null;
  return (
    <Secao titulo={`Fotos em que ${nome} aparece · ${fotos.length}`}>
      <div className="miniaturas">
        {maisNovoEmCima(fotos, (f) => f.quando).map((f) => (
          <button key={f.marcaId} type="button" className="miniatura" onClick={() => abrir(f)}
                  aria-label={`Abrir a foto: ${f.descricao}`}>
            {srcs[f.fotoId] ? <img src={srcs[f.fotoId]} alt="" /> : <Icone nome="foto" />}
          </button>
        ))}
      </div>
      {aberta && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-aparece"
             onClick={(e) => { if (e.target === e.currentTarget) setAberta(null); }}>
          <div className="sheet modal">
            <h3 id="t-aparece">{dia(aberta.f.quando)}</h3>
            <p className="mutetxt">{aberta.f.descricao}</p>
            <img src={aberta.src} alt={aberta.f.descricao} style={{ maxWidth: '100%', borderRadius: 10, display: 'block' }} />
            <p className="mutetxt">
              Marcada por {aberta.f.marcadaPor ?? 'alguém da equipe'}.
              {!aberta.f.autorizacaoRegistrada && ' A autorização de imagem dela não está registrada nesta foto.'}
            </p>
            <button className="btn block" onClick={() => setAberta(null)}>Fechar</button>
          </div>
        </div>
      )}
    </Secao>
  );
}


/**
 * AS CONQUISTAS, NO PERFIL DA CRIANÇA.
 *
 * Todo mundo da casa lê — é a parte boa da história, e escondê-la de quem
 * acorda a criança todo dia seria transformar em relatório o que devia ser
 * motivo de a casa inteira saber. Escrever é da técnica, da coordenação e do
 * Gestor Geral.
 *
 * A lista é curta de propósito: as três últimas, e um botão para as outras. O perfil já é longo, e conquista não é o que se procura ali às 23h.
 */
export function Conquistas({ perfil, papel }: { perfil: PerfilDaCrianca; papel: string }) {
  const [lista, setLista] = useState<any[] | null>(null);
  const [registrando, setRegistrando] = useState(false);
  const [erro, setErro] = useState('');
  const podeEscrever = QUEM_CADASTRA.includes(papel);

  const carregar = useCallback(async () => {
    try {
      setLista(await api<any[]>(`/impacto/marcos?personId=${perfil.id}&de=1900-01-01`));
    } catch (e) {
      setErro(e instanceof Error ? e.message : '');
    }
  }, [perfil.id]);

  useEffect(() => { void carregar(); }, [carregar]);
  const conquistas = useAosPoucos(maisNovoEmCima(lista ?? [], (m) => m.quando), 3, 20);
  if (erro) return null;

  return (
    <>
      {/* O número só depois de a lista chegar: antes dela, o zero mentiria (ensaio:vazio, 01/12). */}
      <div className="eyebrow">O que {perfil.nome} conquistou{lista ? ` · ${lista.length}` : ''}</div>
      {!lista && <p className="mutetxt">Abrindo…</p>}
      {lista && !lista.length && (
        <p className="mutetxt">
          Nada registrado ainda. Isso não é uma avaliação dela: é a informação de que
          ninguém escreveu.
        </p>
      )}
      <div className="stack">
        {conquistas.mostrados.map((m) => (
          <div key={m.id} className="card">
            <div className="row">
              <span className="ic"><Icone nome={m.icone} /></span>
              <b className="ff grow">{m.tipoRotulo}</b>
              <span className="pill c-ok">{dia(m.quando)}</span>
            </div>
            <div>{m.descricao}</div>
            {m.instituicao && <div className="mutetxt">{m.instituicao}</div>}
            {m.por && <div className="mutetxt">Registrou {m.por}</div>}
          </div>
        ))}
      </div>
      {/* As três últimas à vista, e as outras no toque (fase 368: com 31 conquistas,
          28 não tinham como ser vistas no perfil). */}
      {conquistas.botao}
      {podeEscrever && (
        <button data-acolhe-abre="" className="btn sec block" style={{ marginBottom: 12 }}
                onClick={() => setRegistrando(true)}>
          <Icone nome="conquista" /> Registrar conquista
        </button>
      )}

      {registrando && (
        <FolhaConquistaDoPerfil
          perfil={perfil}
          onFechar={() => setRegistrando(false)}
          onSalvou={() => { setRegistrando(false); void carregar(); }} />
      )}
    </>
  );
}

export function FolhaConquistaDoPerfil({ perfil, onFechar, onSalvou }: {
  perfil: PerfilDaCrianca; onFechar: () => void; onSalvou: () => void;
}) {
  const [tipos, setTipos] = useState<{ cod: string; label: string; icone: string }[]>([]);
  const [d, setD] = useState({
    tipo: 'aprovacao_escolar', tipoOutro: '', quando: '', descricao: '', instituicao: '',
  });
  const [arquivo, setArquivo] = useState<Escolhido | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    api<{ tipos: any[] }>('/impacto/kinds').then((v) => setTipos(v.tipos)).catch(() => setTipos([]));
  }, []);

  /* A descrição é obrigatória e curta demais é recusada pelo servidor: o tipo
   * já diz a categoria, e esta linha é a história que a criança vai ouvir
   * daqui a dez anos. */
  const pode = d.descricao.trim().length >= 10
    && (d.tipo !== 'outro' || d.tipoOutro.trim().length >= 2);

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-cqp"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-cqp">Uma conquista de {perfil.nome}</h3>

        <label className="f" htmlFor="cp-t">O que foi</label>
        <select id="cp-t" value={d.tipo} onChange={(e) => setD({ ...d, tipo: e.target.value })}>
          {tipos.map((t) => <option key={t.cod} value={t.cod}>{t.label}</option>)}
        </select>
        {d.tipo === 'outro' && (
          <>
            <label className="f" htmlFor="cp-o">Qual foi a conquista</label>
            <input id="cp-o" value={d.tipoOutro}
                   onChange={(e) => setD({ ...d, tipoOutro: e.target.value })} />
          </>
        )}

        <label className="f" htmlFor="cp-q">Quando</label>
        <input id="cp-q" type="date" value={d.quando}
               onChange={(e) => setD({ ...d, quando: e.target.value })} />

        <label className="f" htmlFor="cp-d">
          A história <small>— o tipo já diz a categoria; aqui vai o que aconteceu</small>
        </label>
        <textarea id="cp-d" value={d.descricao}
                  onChange={(e) => setD({ ...d, descricao: e.target.value })}
                  placeholder="Ex.: passou para o 7º ano na Escola do Bairro, com recuperação em matemática vencida no fim do ano." />

        <label className="f" htmlFor="cp-i">Escola, curso ou empresa</label>
        <input id="cp-i" value={d.instituicao}
               onChange={(e) => setD({ ...d, instituicao: e.target.value })} />

        <label className="f">
          Comprovante <small>— diploma, certificado, carteira. PDF, JPG ou PNG, opcional</small>
        </label>
        <EscolherAnexo id="cp-comprovante" arquivo={arquivo} onEscolher={setArquivo}
          pergunta={<>É este o comprovante? Ele fica na trajetória da criança — é{' '}
            <b>o documento que ela leva</b> quando sair daqui.</>} />

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          d.descricao.trim().length < 10 && 'contar a conquista, com pelo menos 10 letras',
          d.tipo === 'outro' && d.tipoOutro.trim().length < 2 && 'dizer qual é o tipo',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode || ocupado} onClick={async () => {
            setOcupado(true); setErro('');
            try {
              await api('/impacto/marcos', {
                method: 'POST',
                body: JSON.stringify({
                  ...d, personId: perfil.id, quando: d.quando || undefined,
                  descricao: d.descricao.trim(),
                  conteudo: arquivo ? base64De(arquivo.dataUrl) : undefined,
                  nomeArquivo: arquivo?.nome,
                }),
              });
              onSalvou();
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível registrar.');
            } finally {
              setOcupado(false);
            }
          }}>{ocupado ? 'Registrando…' : 'Registrar'}</button>
        </div>
      </div>
    </div>
  );
}
