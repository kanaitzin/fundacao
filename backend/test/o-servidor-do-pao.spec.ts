/**
 * OS ARQUIVOS DO SERVIDOR DO PÃO (fase 227).
 *
 * O serviço, o proxy e o instalador são copiados para a máquina no dia da
 * instalação, e um erro neles só aparece lá: a foto recusada pelo proxy antes
 * de chegar ao serviço, o serviço subindo pelo `tsx` (que não existe no
 * servidor), a conferência que esquece a chave do cofre. Esta suíte lê os três
 * e cobra o que tem de bater com o resto do sistema.
 */
import { readFileSync, existsSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync, spawn, type ChildProcess } from 'node:child_process';

const RAIZ = join(__dirname, '..', '..');
const ler = (p: string) => readFileSync(join(RAIZ, p), 'utf8');
const mb = (s: string) => Number(/(\d+)\s*mb/i.exec(s)?.[1] ?? NaN);

describe('Os arquivos do servidor do Pão', () => {
  it('o proxy aceita pelo menos o corpo que o serviço aceita (a foto chega ao serviço)', () => {
    const servico = mb(/LIMITE_DO_CORPO = '([^']+)'/.exec(ler('backend/src/kernel/common/corpo-da-requisicao.ts'))![1]);
    const proxy = mb(/max_size\s+(\d+\s*MB)/i.exec(ler('scripts/servidor/Caddyfile'))![1]);
    expect(servico).toBeGreaterThan(0);
    expect(proxy).toBeGreaterThanOrEqual(servico);
  });

  it('o proxy repassa a API ao serviço e serve a tela compilada', () => {
    const c = ler('scripts/servidor/Caddyfile');
    expect(c).toMatch(/handle \/api\/\*\s*\{\s*encode zstd gzip\s*reverse_proxy 127\.0\.0\.1:3000/);
    expect(c).toMatch(/root \* \/opt\/rede-acolher\/frontend\/dist/);
    expect(c).toMatch(/try_files \{path\} \/index\.html/);
  });

  it('a resposta da Acolhe+AI em pedaços passa pelo proxy na hora (fase 240)', () => {
    expect(ler('scripts/servidor/Caddyfile'))
      .toMatch(/handle \/api\/v1\/assistente\/conversa\/aos-poucos\s*\{\s*reverse_proxy 127\.0\.0\.1:3000\s*\{\s*flush_interval -1/);
  });

  it('a tela e as respostas descem comprimidas, e a conversa aos poucos não (fase 393)', () => {
    const c = ler('scripts/servidor/Caddyfile');
    expect((c.match(/^\t\tencode zstd gzip$/gm) ?? []).length).toBe(3);
    const aosPoucos = /handle \/api\/v1\/assistente\/conversa\/aos-poucos\s*\{([\s\S]*?)\n\t\}/.exec(c)?.[1] ?? '';
    expect(aosPoucos).toMatch(/flush_interval -1/);
    expect(aosPoucos).not.toMatch(/encode/);
  });

  it('a atualização do servidor termina o que começou antes de desligar (fase 393)', () => {
    expect(ler('backend/src/main.ts')).toMatch(/app\.enableShutdownHooks\(\)/);
    expect(ler('scripts/servidor/rede-acolher.service')).toMatch(/^TimeoutStopSec=20$/m);
  });

  it('a tela procura a versão nova, e só se recarrega sozinha na entrada vazia (fase 393)', () => {
    expect(ler('frontend/src/main.tsx')).toMatch(/^procurarVersaoNova\(\);$/m);
    const v = ler('frontend/src/versao-nova.tsx');
    /* Dois recarregar: o do botão, e o da entrada com os campos vazios. */
    expect((v.match(/location\.reload\(\)/g) ?? []).length).toBe(2);
    expect(v).toMatch(/if \(nova && vazia\) window\.location\.reload\(\)/);
    expect(ler('frontend/src/screens/Login.tsx')).toMatch(/useAtualizarNaEntrada\(!email && !senha && !esqueci\)/);
  });

  it('a tela sai com os cabeçalhos de segurança dela, e só a tela (fase 295)', () => {
    const c = ler('scripts/servidor/Caddyfile');
    const bloco = /\(cabecalhos_da_tela\)\s*\{([\s\S]*?)\n\}/.exec(c)?.[1] ?? '';
    const csp = /Content-Security-Policy "([^"]+)"/.exec(bloco)?.[1] ?? '';
    expect(csp).toMatch(/frame-ancestors 'none'/);
    expect(csp).toMatch(/object-src 'none'/);
    expect(csp).toMatch(/script-src 'self'/);
    expect(csp).not.toMatch(/script-src[^;]*('unsafe-inline'|'unsafe-eval'|https?:|data:|blob:|\*)/);
    expect(bloco).toMatch(/Strict-Transport-Security "max-age=\d{8,}/);
    expect(bloco).toMatch(/Permissions-Policy "[^"]*geolocation=\(\)/);
    /* Importado no bloco da tela, e não no site inteiro: a API manda os dela. */
    expect(csp).toMatch(/frame-src data:;/);
    expect(csp).toMatch(/base-uri 'none'/);
    expect(bloco).toMatch(/X-Content-Type-Options "nosniff"/);
    /* Nos dois blocos da tela (os arquivos da versão e o resto), e nunca no da API. */
    const blocosDaTela = c.match(/handle( \/assets\/\*)? \{\s*import cabecalhos_da_tela[\s\S]*?file_server\s*\}/g) ?? [];
    expect(blocosDaTela).toHaveLength(2);
    expect((c.match(/import cabecalhos_da_tela/g) ?? []).length).toBe(2);
    expect(c).not.toMatch(/handle \/api[^{]*\{[^}]*import cabecalhos_da_tela/);
  });

  it('o corpo grande só para quem já entrou, e a versão nova chega no mesmo dia (fase 295)', () => {
    const c = ler('scripts/servidor/Caddyfile');
    expect(c).toMatch(/@sem_sessao \{\s*path \/api\/\*\s*not header Authorization \*\s*\}\s*request_body @sem_sessao \{\s*max_size 64KB/);
    expect(c).toMatch(/request_body \/api\/v1\/auth\/\* \{\s*max_size 64KB/);
    expect(c).toMatch(/handle \/assets\/\* \{[\s\S]*?Cache-Control "public, max-age=31536000, immutable"[\s\S]*?file_server\s*\}/);
    expect(c).toMatch(/header Cache-Control "no-cache"[\s\S]*?try_files \{path\} \/index\.html/);
  });

  it('o serviço roda o compilado, com o .env, e volta sozinho se cair', () => {
    const s = ler('scripts/servidor/rede-acolher.service');
    expect(s).toMatch(/^ExecStart=\/usr\/bin\/node dist\/main\.js$/m);
    expect(s).toMatch(/^WorkingDirectory=\/opt\/rede-acolher\/backend$/m);
    expect(s).toMatch(/^EnvironmentFile=\/opt\/rede-acolher\/\.env$/m);
    expect(s).toMatch(/^Restart=always$/m);
    expect(s).not.toMatch(/tsx|npm run dev/);
    expect(existsSync(join(RAIZ, 'backend', 'src', 'main.ts'))).toBe(true);
  });

  it('o teto de memória derruba só o serviço, nunca o banco (fase 404)', () => {
    const servico = ler('scripts/servidor/rede-acolher.service');
    expect(servico).toMatch(/^MemoryMax=\d+%$/m);
    expect(Number(/^OOMScoreAdjust=(-?\d+)$/m.exec(servico)?.[1])).toBeGreaterThan(0);
  });

  it('o serviço roda em produção, sem a conta dona do banco e sem escrever no próprio programa (fase 404)', () => {
    const servico = ler('scripts/servidor/rede-acolher.service');
    expect(servico).toMatch(/^Environment=NODE_ENV=production$/m);
    expect(servico).toMatch(/^UnsetEnvironment=.*\bDATABASE_URL\b/m);
    expect(servico).toMatch(/^ProtectSystem=strict$/m);
    /* O root roda a cópia dele, fora da pasta do sistema. */
    const cron = ler('scripts/servidor/rede-acolher-vigia.cron').split('\n').filter((l) => /^\*/.test(l));
    expect(cron).toEqual(['* * * * * root /usr/local/sbin/rede-acolher-vigia']);
  });

  it('toda cópia de dado nasce fechada para os outros usuários da máquina (fase 404)', () => {
    for (const f of ['backup', 'arquivar-wal', 'base-do-banco', 'copiar-arquivos', 'restaurar', 'restaurar-ponto-no-tempo']) {
      const linhas = ler(`scripts/${f}.sh`).split('\n');
      const i = linhas.indexOf('umask 077');
      expect([f, i > 0]).toEqual([f, true]);
      const antes = linhas.slice(0, i).filter((l) => l.trim() && !l.startsWith('#') && !l.startsWith('set '));
      expect([f, antes]).toEqual([f, []]);
    }
  });

  it('o site só publica o push deste repositório, com as ações presas à versão conferida (fase 404)', () => {
    const publica = ler('.github/workflows/prototipo-no-ar.yml');
    expect(publica).toContain("github.event.workflow_run.event == 'push'");
    expect(publica).toContain('github.event.workflow_run.head_repository.full_name == github.repository');
    for (const w of ['prototipo-no-ar.yml', 'suite.yml']) {
      for (const [, versao] of ler(`.github/workflows/${w}`).matchAll(/uses: \S+@(\S+)/g)) expect(versao).toMatch(/^[0-9a-f]{40}$/);
    }
  });

  describe('o vigia (fase 404)', () => {
    /* `curl`, `pg_isready` e `systemctl` de mentira, no começo do PATH; o vigia é o de verdade. */
    const rodar = () => {
      const pasta = mkdtempSync(join(tmpdir(), 'vigia-'));
      const diga = (nome: string, codigo: number) =>
        writeFileSync(join(pasta, nome), `#!/bin/sh\necho "${nome} $*" >> ${pasta}/chamadas\nexit ${codigo}\n`, { mode: 0o755 });
      diga('systemctl', 0);
      return {
        diga,
        vez: () => spawnSync('bash', [join(RAIZ, 'scripts/vigia.sh')], {
          encoding: 'utf8', timeout: 20_000,
          env: { ...process.env, PATH: `${pasta}:${process.env.PATH}`, VIGIA_DIR: join(pasta, 'estado') },
        }).stdout,
        reinicios: () => (existsSync(join(pasta, 'chamadas')) ? readFileSync(join(pasta, 'chamadas'), 'utf8') : '')
          .split('\n').filter((l) => l === 'systemctl restart rede-acolher').length,
      };
    };

    it('calado enquanto responde; na terceira falha seguida reinicia, uma vez só', () => {
      const v = rodar();
      v.diga('curl', 0); v.diga('pg_isready', 0);
      expect(v.vez()).toBe('');
      v.diga('curl', 1);
      expect(v.vez() + v.vez()).toBe('');
      expect(v.reinicios()).toBe(0);
      expect(v.vez()).toMatch(/3 minutos sem responder; reiniciei o serviço/);
      v.vez(); v.vez();
      expect(v.reinicios()).toBe(1);
      v.diga('curl', 0);
      expect(v.vez()).toMatch(/voltou a responder/);
      expect(v.vez()).toBe('');
    });

    it('uma falha solta não conta, e com o banco parado ele avisa sem reiniciar', () => {
      const v = rodar();
      v.diga('pg_isready', 2);
      v.diga('curl', 1); v.vez(); v.vez();
      v.diga('curl', 0); v.vez();
      v.diga('curl', 1); v.vez(); v.vez();
      expect(v.vez()).toMatch(/o BANCO não responde/);
      expect(v.vez()).toBe('');
      expect(v.reinicios()).toBe(0);
    });
  });

  it('o instalador confere as três variáveis que decidem a segurança (§12.1)', () => {
    const i = ler('scripts/instalar.sh');
    for (const v of ['SESSION_PEPPER', 'CREDENTIAL_KEY', 'DATABASE_APP_URL']) expect(i).toContain(v);
    /* E o que roda sozinho: o que o cron chama tem de ser o que o instalador procura. */
    const cron = ler('scripts/relogio.crontab');
    for (const chave of ['relogio:prod', 'fim-do-plantao:prod']) {
      expect(cron).toContain(chave);
      expect(i).toContain(chave);
    }
  });

  it('conferir não muda nada e diz o que falta (com um .env que é o do exemplo)', () => {
    const r = spawnSync('bash', [join(RAIZ, 'scripts', 'instalar.sh')], {
      env: { ...process.env, ENV_ARQUIVO: join(RAIZ, '.env.example') }, encoding: 'utf8', timeout: 60_000,
    });
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/SESSION_PEPPER com o valor do exemplo/);
    expect(r.stdout).toMatch(/CREDENTIAL_KEY com o valor do exemplo/);
    expect(r.stdout).toMatch(/Nada foi mudado/);
  });

  /* O backup volta com as permissões (fase 290). Até a 289 o dump e a restauração
     iam com --no-privileges: o banco restaurado não dava ao rede_app nem a leitura das
     casas, e o ensaio passava porque contava as linhas como dono. A prova de verdade é
     o `npm run ensaio:restauracao`, que compara as permissões uma a uma; aqui fica a
     guarda contra a opção voltar. */
  it('o backup e a restauração levam as permissões, e o ensaio as confere como rede_app', () => {
    const comandos = (p: string) => ler(p).split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
    for (const p of ['scripts/backup.sh', 'scripts/restaurar.sh']) {
      expect([p, comandos(p).includes('--no-privileges')]).toEqual([p, false]);
    }
    const restaurar = ler('scripts/restaurar.sh');
    expect(restaurar).toMatch(/permissoes "\$ORIGEM"/);
    expect(restaurar).toMatch(/permissoes "\$DESTINO"/);
    expect(restaurar).toMatch(/SET ROLE rede_app; SELECT set_config\('app\.user_id'/);
    expect(restaurar).toMatch(/rolname = 'rede_app'" "\$DESTINO"/);
    // O backup guarda o que protege a origem, e a restauração de verdade compara o destino com ela.
    expect(ler('scripts/backup.sh')).toMatch(/o-que-protege-o-banco\.sql.*\n\s*> "\$PASTA\/PERMISSOES\.txt"/);
    expect(restaurar).toMatch(/compara_protecao "\$\(cat "\$PASTA\/PERMISSOES\.txt"\)"/);
    expect(ler('scripts/o-que-protege-o-banco.sql')).toMatch(/aclexplode[\s\S]*relrowsecurity[\s\S]*pg_policies[\s\S]*prosecdef/);
    // E a senha do banco não vai para a tela nem para o log.
    expect(restaurar).not.toMatch(/echo "[^"]*\$(ORIGEM|DESTINO)\b/);
  });

  it('o .env.example não tem comentário na linha do valor (o systemd o leria como valor)', () => {
    const linhas = ler('.env.example').split('\n')
      .filter((l) => /^[A-Z_]+=[^#]*\S\s+#/.test(l));
    expect(linhas).toEqual([]);
  });

  it('o zero que desliga os limites do banco é da simulação, e o instalador o recusa', () => {
    const env = join(mkdtempSync(join(tmpdir(), 'instalar-')), '.env');
    writeFileSync(env, readFileSync(join(RAIZ, '.env.example'), 'utf8')
      .replace(/^BANCO_LIMITE_PARADA_MS=.*$/m, 'BANCO_LIMITE_PARADA_MS=0'));
    const r = spawnSync('bash', [join(RAIZ, 'scripts', 'instalar.sh')], {
      env: { ...process.env, ENV_ARQUIVO: env }, encoding: 'utf8', timeout: 60_000,
    });
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/BANCO_LIMITE_PARADA_MS=0 desliga o limite/);
    expect(r.stdout).not.toMatch(/BANCO_LIMITE_CONSULTA_MS=0/);
  });

  it('o e-mail pelo Gmail: a senha de app escrita e o remetente igual à conta que entra (fase 321)', () => {
    const rodar = (trocas: Record<string, string>) => {
      let texto = readFileSync(join(RAIZ, '.env.example'), 'utf8');
      for (const [k, v] of Object.entries(trocas)) texto = texto.replace(new RegExp(`^${k}=.*$`, 'm'), `${k}=${v}`);
      const env = join(mkdtempSync(join(tmpdir(), 'instalar-')), '.env');
      writeFileSync(env, texto);
      return spawnSync('bash', [join(RAIZ, 'scripts', 'instalar.sh')], {
        env: { ...process.env, ENV_ARQUIVO: env }, encoding: 'utf8', timeout: 60_000,
      }).stdout;
    };
    const gmail = { EMAIL_MODO: 'smtp', SMTP_HOST: 'smtp.gmail.com', SMTP_USER: 'conta.que.envia@paodospobres.dev' };
    const errado = rodar(gmail);
    expect(errado).toMatch(/SMTP_PASS vazia ou a do exemplo/);
    expect(errado).toMatch(/não é a conta que entra no Gmail \(conta\.que\.envia@paodospobres\.dev\)/);
    const certo = rodar({ ...gmail, SMTP_PASS: 'abcdefghijklmnop',
      EMAIL_REMETENTE: 'Rede Acolher <Conta.Que.Envia@paodospobres.dev>' });
    expect(certo).toMatch(/a senha de app do SMTP está escrita/);
    expect(certo).toMatch(/o remetente é a conta que entra no Gmail/);
  });

  /*
   * A Acolhe+AI no computador do Pão (fase 247). O serviço só usa o motor local com
   * o endereço e o modelo, e sem um deles cai calado no modo guia: a conferência
   * pergunta à máquina. A máquina de mentira roda num processo à parte, porque o
   * `spawnSync` para este processo enquanto o instalador espera a resposta.
   */
  describe('a conferência da Acolhe+AI no computador do Pão', () => {
    let maquina: ChildProcess;
    let porta = 0;

    beforeAll(async () => {
      maquina = spawn(process.execPath, ['-e', `
        require('node:http').createServer((req, res) => {
          if (req.url !== '/v1/models') { res.statusCode = 404; return res.end(); }
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ object: 'list', data: [{ id: 'qwen2.5:14b' }, { id: 'llama3.2:latest' }] }));
        }).listen(0, '127.0.0.1', function () { console.log(this.address().port); });`]);
      porta = await new Promise<number>((ok, falha) => {
        maquina.stdout!.once('data', (d) => ok(Number(String(d).trim())));
        maquina.once('error', falha);
      });
    });
    afterAll(() => { maquina?.kill(); });

    const conferir = (troca: Record<string, string>) => {
      let texto = readFileSync(join(RAIZ, '.env.example'), 'utf8');
      for (const [v, valor] of Object.entries(troca)) texto = texto.replace(new RegExp(`^${v}=.*$`, 'm'), `${v}=${valor}`);
      const env = join(mkdtempSync(join(tmpdir(), 'instalar-')), '.env');
      writeFileSync(env, texto);
      return spawnSync('bash', [join(RAIZ, 'scripts', 'instalar.sh')], {
        env: { ...process.env, ENV_ARQUIVO: env }, encoding: 'utf8', timeout: 60_000,
      }).stdout;
    };

    it('o modelo que a máquina tem passa, e o nome sem a etiqueta vale como latest', () => {
      expect(conferir({ ACOLHE_AI_MOTOR: 'local', ACOLHE_AI_LOCAL_URL: `http://127.0.0.1:${porta}/v1`, ACOLHE_AI_LOCAL_MODELO: 'qwen2.5:14b' }))
        .toMatch(/✓.*a Acolhe\+AI no computador do Pão \(qwen2\.5:14b em 127\.0\.0\.1\)/);
      expect(conferir({ ACOLHE_AI_MOTOR: 'local', ACOLHE_AI_LOCAL_URL: `http://127.0.0.1:${porta}/v1/`, ACOLHE_AI_LOCAL_MODELO: 'llama3.2' }))
        .toMatch(/✓.*a Acolhe\+AI no computador do Pão \(llama3\.2 em/);
    });

    it('o modelo que a máquina não tem reprova, com os nomes que ela tem', () => {
      const r = conferir({ ACOLHE_AI_MOTOR: 'local', ACOLHE_AI_LOCAL_URL: `http://127.0.0.1:${porta}/v1`, ACOLHE_AI_LOCAL_MODELO: 'gemma3' });
      expect(r).toMatch(/✗.*o modelo gemma3 não está no computador da Acolhe\+AI/);
      expect(r).toMatch(/qwen2\.5:14b llama3\.2:latest/);
    });

    it('a máquina que não responde reprova, e o endereço sem /v1 também', () => {
      expect(conferir({ ACOLHE_AI_MOTOR: 'local', ACOLHE_AI_LOCAL_URL: 'http://127.0.0.1:9/v1', ACOLHE_AI_LOCAL_MODELO: 'qwen2.5:14b' }))
        .toMatch(/✗.*o computador da Acolhe\+AI não responde/);
      expect(conferir({ ACOLHE_AI_MOTOR: 'local', ACOLHE_AI_LOCAL_URL: `http://127.0.0.1:${porta}`, ACOLHE_AI_LOCAL_MODELO: 'qwen2.5:14b' }))
        .toMatch(/✗.*não termina em \/v1/);
    });

    it('o motor local sem o modelo reprova (o serviço cairia calado no modo guia)', () => {
      expect(conferir({ ACOLHE_AI_MOTOR: 'local', ACOLHE_AI_LOCAL_URL: `http://127.0.0.1:${porta}/v1` }))
        .toMatch(/✗.*ACOLHE_AI_MOTOR=local sem o endereço ou sem o modelo/);
    });

    it('motor que o serviço não conhece reprova, e a chave sem uso avisa', () => {
      expect(conferir({ ACOLHE_AI_MOTOR: 'ollama' })).toMatch(/✗.*ACOLHE_AI_MOTOR=ollama não é um motor/);
      expect(conferir({ ACOLHE_AI_MOTOR: 'local', ACOLHE_AI_LOCAL_URL: `http://127.0.0.1:${porta}/v1`,
        ACOLHE_AI_LOCAL_MODELO: 'qwen2.5:14b', ANTHROPIC_API_KEY: 'chave-de-teste' }))
        .toMatch(/○.*ANTHROPIC_API_KEY preenchida com o motor local/);
    });

    it('a conferência lê o motor como o serviço lê (os nomes das variáveis batem)', () => {
      const servico = ler('backend/src/modules/assistente/assistente.service.ts');
      const instalador = ler('scripts/instalar.sh');
      for (const v of ['ACOLHE_AI_MOTOR', 'ACOLHE_AI_LOCAL_URL', 'ACOLHE_AI_LOCAL_MODELO']) {
        expect(servico).toContain(`process.env.${v}`);
        expect(instalador).toContain(`val ${v}`);
      }
      expect(servico).toMatch(/ACOLHE_AI_MOTOR\?\.trim\(\) === 'local'/);
    });
  });
});
