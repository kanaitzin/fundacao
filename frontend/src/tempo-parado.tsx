/**
 * A TELA SE TRAVA QUANDO FICA PARADA (fase 335; o que ainda não procurávamos, relato da 332, pauta
 * F54d).
 *
 * O tablet é da casa, e a sessão dura até 14 horas: quem esquece de sair deixa o próximo
 * plantonista registrar no nome dela, e *ninguém do sistema é anônimo* depende disso. Depois de
 * um tempo sem toque nem tecla, a tela se cobre e pede a senha de quem está entrado, pelo
 * `/auth/reauth` (a mesma conferência do cofre, com o mesmo limite de tentativas).
 *
 *  - Nada se perde: a tela de baixo continua montada, com o que estava escrito, só coberta.
 *  - Quem não é a pessoa sai pelo botão *Não sou eu*, que é o Sair de sempre (o que não foi
 *    gravado se perde, e a frase diz isso).
 *  - O tempo é da Fundação (F54d); até ela dizer, quinze minutos (`MINUTOS_PARADO`, em
 *    `tempo-parado.regra.ts`).
 *  - Sob os ensaios (`navigator.webdriver`) a trava fica desligada, ou um ensaio longo pararia no
 *    meio; o ensaio que mede a trava liga com `rede-acolher.trava-no-ensaio` (os minutos, mesmo
 *    fracionados).
 */
import marca from './assets/logo-marca.png';
import { useEffect, useRef, useState } from 'react';
import { api, ErroApi } from './api';
import { MINUTOS_PARADO } from './tempo-parado.regra';

export { MINUTOS_PARADO };

function minutosDaTrava(): number | null {
  try {
    if (typeof navigator !== 'undefined' && navigator.webdriver) {
      const m = Number(localStorage.getItem('rede-acolher.trava-no-ensaio'));
      return m > 0 ? m : null;
    }
  } catch { /* sem armazenamento: vale o padrão */ }
  return MINUTOS_PARADO;
}

const EVENTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'input'] as const;

export function TravaPorTempoParado({ nome, aoSair }: { nome: string; aoSair: () => void }) {
  const [travada, setTravada] = useState(false);
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [conferindo, setConferindo] = useState(false);
  const ultimo = useRef(Date.now());
  const travadaRef = useRef(false);
  const campo = useRef<HTMLInputElement>(null);
  const minutos = minutosDaTrava();

  useEffect(() => {
    if (!minutos) return undefined;
    const limite = minutos * 60_000;
    const mexeu = () => { if (!travadaRef.current) ultimo.current = Date.now(); };
    const conferir = () => {
      if (!travadaRef.current && Date.now() - ultimo.current >= limite) setTravada(true);
    };
    for (const e of EVENTOS) document.addEventListener(e, mexeu, { capture: true, passive: true });
    /* O relógio do navegador dorme com a aba escondida: ao voltar, confere pelo instante. */
    document.addEventListener('visibilitychange', conferir);
    const t = setInterval(conferir, Math.min(15_000, limite / 4));
    return () => {
      for (const e of EVENTOS) document.removeEventListener(e, mexeu, { capture: true });
      document.removeEventListener('visibilitychange', conferir);
      clearInterval(t);
    };
  }, [minutos]);

  useEffect(() => {
    travadaRef.current = travada;
    if (travada) { setSenha(''); setErro(''); setTimeout(() => campo.current?.focus(), 50); }
  }, [travada]);

  if (!travada) return null;

  async function continuar(e: React.FormEvent) {
    e.preventDefault();
    if (!senha) { setErro('Digite a sua senha.'); return; }
    setConferindo(true); setErro('');
    try {
      await api('/auth/reauth', { method: 'POST', body: JSON.stringify({ password: senha }) });
      ultimo.current = Date.now();
      setTravada(false);
    } catch (x) {
      setErro(x instanceof ErroApi && x.status === 401 ? 'A senha não confere. Tente de novo.'
        : x instanceof Error ? x.message : 'Não consegui conferir a senha agora.');
    } finally { setConferindo(false); setSenha(''); }
  }

  const primeiro = nome.split(' ')[0];
  return (
    <div className="trava-tempo" role="dialog" aria-modal="true" aria-labelledby="trava-titulo">
      <form className="trava-cartao" onSubmit={continuar}>
        {/* O símbolo do Pão, o mesmo da entrada (pedido de 08/12): quem volta ao tablet
            reconhece que é o sistema da casa pedindo a senha. */}
        <span className="loginlogo trava-marca">
          <img src={marca} alt="Fundação O Pão dos Pobres" />
        </span>
        <h2 id="trava-titulo">A tela ficou parada</h2>
        <p>Para continuar como <strong>{nome}</strong>, digite a sua senha. O que estava escrito continua aqui.</p>
        <label className="campo">
          <span>Senha de {primeiro}</span>
          <input ref={campo} type="password" autoComplete="current-password" value={senha}
            onChange={(e) => setSenha(e.target.value)} data-sem-ditado />
        </label>
        {erro && <p className="c-crit" role="alert">{erro}</p>}
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" type="submit" disabled={conferindo}>{conferindo ? 'Conferindo…' : 'Continuar'}</button>
          <button className="btn sec" type="button" onClick={aoSair}>Não sou {primeiro}: sair</button>
        </div>
        <p className="mutetxt">Quem sai perde o que ainda não foi gravado.</p>
      </form>
    </div>
  );
}
