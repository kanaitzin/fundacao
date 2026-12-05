import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { OQueFalta } from './o-que-falta';

/**
 * OS PORTEIROS (fase 353, pedido e decisão do dono em 05/12).
 *
 * O líder da portaria cadastra, desativa e reativa os porteiros das casas da instituição.
 * O Gestor Geral e a Subgerência veem a mesma lista e escolhem quem é o líder. Quem decide
 * é o banco (identity/1759); a tela mostra o que a rota devolve.
 */
interface Porteiro {
  id: string; nome: string; email: string; casaId: string | null; casa: string | null;
  ativo: boolean; lider: boolean; senhaInicialPendente: boolean; proprio: boolean;
}
interface Lista { souLider: boolean; marcaLider: boolean; casas: { id: string; rotulo: string }[]; porteiros: Porteiro[] }

export function Porteiros() {
  const [dados, setDados] = useState<Lista | null>(null);
  const [carregou, setCarregou] = useState(false);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const [senha, setSenha] = useState<{ nome: string; senha: string } | null>(null);
  const [cadastrando, setCadastrando] = useState(false);
  const [desativando, setDesativando] = useState<Porteiro | null>(null);
  const carregar = useCallback(async () => {
    try { setDados(await api<Lista>('/staff/porteiros')); } catch { setDados(null); }
    setCarregou(true);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  if (!carregou) return null;
  if (!dados) return <p className="mutetxt">A lista dos porteiros não abriu agora. Tente de novo em instantes.</p>;

  async function acao(fn: () => Promise<{ aviso?: string }>) {
    setErro(''); setAviso('');
    try { const r = await fn(); if (r.aviso) setAviso(r.aviso); await carregar(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível agora.'); }
  }

  return (
    <section className="passagem" id="porteiros">
      <div className="eyebrow">Porteiros das casas</div>
      {aviso && <div className="notice c-ok" role="status">{aviso}</div>}
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {senha && (
        <div className="notice c-info" role="status">
          Senha inicial de {senha.nome}: <b className="ff">{senha.senha}</b>. Ela é mostrada uma única vez,
          e a pessoa troca no primeiro acesso.
          <div><button className="btn sm sec" onClick={() => setSenha(null)}>Já anotei</button></div>
        </div>
      )}
      {dados.souLider && (
        <button data-acolhe-abre="" className="btn sec block" onClick={() => { setAviso(''); setCadastrando(true); }}>
          Cadastrar porteiro
        </button>
      )}
      {dados.porteiros.length === 0 ? (
        <p className="mutetxt">Nenhum porteiro cadastrado ainda.</p>
      ) : (
        <div className="stack">
          {dados.porteiros.map((p) => (
            <article className="card" key={p.id}>
              <div className="row">
                <div className="grow">
                  <b className="ff">{p.nome}</b>
                  {p.lider && <> <span className="pill c-info">Líder da portaria</span></>}
                  {!p.ativo && <> <span className="pill c-mute">Desativado</span></>}
                  <div className="mutetxt linhadois">{p.casa ?? 'Sem casa'} · {p.email}</div>
                  {p.ativo && p.senhaInicialPendente && <div className="mutetxt">Ainda não fez o primeiro acesso.</div>}
                </div>
              </div>
              <div className="acoes">
                {dados.souLider && !p.lider && !p.proprio && (p.ativo
                  ? <button className="btn sm sec" onClick={() => setDesativando(p)}>Desativar</button>
                  : <button className="btn sm sec" onClick={() => acao(() => api(`/staff/porteiros/${p.id}/ativo`, {
                      method: 'POST', body: JSON.stringify({ ativo: true }) }))}>Reativar</button>)}
                {dados.marcaLider && (p.ativo || p.lider) && (
                  <button className="btn sm sec" onClick={() => acao(() => api(`/staff/${p.id}/lider-da-portaria`, {
                    method: 'POST', body: JSON.stringify({ lider: !p.lider }) }))}>
                    {p.lider ? 'Deixar de ser líder' : 'Tornar líder da portaria'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {cadastrando && (
        <FolhaPorteiro casas={dados.casas} onFechar={() => setCadastrando(false)}
          onGravar={async (corpo) => {
            const r = await api<{ aviso: string; senhaInicial: string }>('/staff/porteiros', {
              method: 'POST', body: JSON.stringify(corpo) });
            setCadastrando(false); setAviso(r.aviso); setSenha({ nome: corpo.nome, senha: r.senhaInicial });
            await carregar();
          }} />
      )}
      {desativando && (
        <FolhaDesativar nome={desativando.nome} onFechar={() => setDesativando(null)}
          onGravar={async (motivo) => {
            await api(`/staff/porteiros/${desativando.id}/ativo`, {
              method: 'POST', body: JSON.stringify({ ativo: false, motivo }) });
            setDesativando(null); setAviso(`${desativando.nome} foi desativado. As sessões abertas foram encerradas.`);
            await carregar();
          }} />
      )}
    </section>
  );
}

function FolhaPorteiro({ casas, onFechar, onGravar }: {
  casas: { id: string; rotulo: string }[]; onFechar: () => void;
  onGravar: (corpo: { nome: string; email: string; casaId: string }) => Promise<void>;
}) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [casaId, setCasaId] = useState(casas.length === 1 ? casas[0].id : '');
  const [erro, setErro] = useState('');
  const falta = [
    nome.trim().length < 3 && 'o nome completo',
    !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email.trim()) && 'o e-mail',
    !casaId && 'a casa',
  ];
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-porteiro"
         onClick={(ev) => { if (ev.target === ev.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-porteiro">Cadastrar porteiro</h3>
        <label className="f" htmlFor="pt-nome">Nome completo</label>
        <input id="pt-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
        <label className="f" htmlFor="pt-email">E-mail</label>
        <input id="pt-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="f" htmlFor="pt-casa">Casa</label>
        <select id="pt-casa" value={casaId} onChange={(e) => setCasaId(e.target.value)}>
          <option value="">Escolha…</option>
          {casas.map((c) => <option key={c.id} value={c.id}>{c.rotulo}</option>)}
        </select>
        <p className="mutetxt">A pessoa entra só na portaria da casa escolhida, com uma senha inicial que troca no primeiro acesso.</p>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={falta} />
        <div className="acoes">
          <button type="button" className="btn sec" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn" disabled={falta.some(Boolean)}
                  onClick={async () => {
                    setErro('');
                    try { await onGravar({ nome: nome.trim(), email: email.trim(), casaId }); }
                    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível cadastrar.'); }
                  }}>Cadastrar</button>
        </div>
      </div>
    </div>
  );
}

function FolhaDesativar({ nome, onFechar, onGravar }: {
  nome: string; onFechar: () => void; onGravar: (motivo: string) => Promise<void>;
}) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-desativar-porteiro"
         onClick={(ev) => { if (ev.target === ev.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-desativar-porteiro">Desativar {nome}</h3>
        <p className="mutetxt">A conta para de entrar agora. Tudo o que a pessoa registrou continua com o nome dela.</p>
        <label className="f" htmlFor="pt-motivo">Motivo</label>
        <textarea id="pt-motivo" rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[motivo.trim().length < 5 && 'o motivo, com pelo menos 5 letras']} />
        <div className="acoes">
          <button type="button" className="btn sec" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn" disabled={motivo.trim().length < 5}
                  onClick={async () => {
                    setErro('');
                    try { await onGravar(motivo.trim()); }
                    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível desativar.'); }
                  }}>Desativar</button>
        </div>
      </div>
    </div>
  );
}
