import { statfs } from 'node:fs/promises';
import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { avaliar, avaliarArquivo, avaliarDisco, avaliarDrive, TITULOS, type Evento, type Sinal } from './implantacao.regra';

/**
 * A SAÚDE DA IMPLANTAÇÃO (fase 185, ideia 9 de 30/09).
 *
 * Responde, para quem cuida das oito casas, a pergunta que hoje só se
 * responde quando a casa reclama: o que roda sozinho no servidor está
 * rodando? Cada sinal diz o estado e a frase, decididos AQUI, num lugar só,
 * para a tela e o protótipo não terem regra própria.
 *
 * Quem lê, decidido em 05/10: o Gestor Geral e a Subgerência (e a conta
 * técnica, aposentada desde 01/09, se alguma ainda existir). O banco confere
 * de novo, na função.
 */
export type { Sinal, EstadoDoSinal } from './implantacao.regra';
export { avaliar, avaliarArquivo, avaliarDisco, avaliarDrive } from './implantacao.regra';

@Injectable()
export class ImplantacaoService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async saude(user: AuthenticatedUser): Promise<{ agora: string; sinais: Sinal[] }> {
    /* alcance:implantacao — o banco confere de novo, na função. */
    if (!(['gestor_geral', 'admin_tecnico'].includes(user.role) || (user.role === 'coordenador' && user.todasAsCasas))) {
      throw new ForbiddenException('A saúde da implantação é do Gestor Geral e da Subgerência.');
    }
    const r = await this.db.asUser(user.id, (c) => c.query('SELECT app_saude_da_implantacao() AS s'));
    const s = r.rows[0].s as { agora: string; eventos: Record<string, Evento>; drive: Parameters<typeof avaliarDrive>[0];
      arquivo: Parameters<typeof avaliarArquivo>[0] };
    const agora = new Date(s.agora).getTime();
    const sinais: Sinal[] = [
      { cod: 'arquivo_continuo', titulo: 'O arquivo contínuo do banco', ...avaliarArquivo(s.arquivo, agora) },
      ...TITULOS.map(([cod, titulo]) => ({ cod, titulo, ...avaliar(cod, s.eventos[cod], agora) })),
    ];
    sinais.push({ cod: 'disco', titulo: 'O espaço em disco', ...avaliarDisco(await this.discos(), Date.now()) });
    sinais.push({ cod: 'drive', titulo: 'A fila do Drive', ...avaliarDrive(s.drive, agora) });
    return { agora: s.agora, sinais };
  }

  /** O disco do sistema e os dos dois acervos; o que não se mede fica de fora. */
  private async discos(): Promise<{ livre: number; total: number }[]> {
    const pastas = ['/', process.env.ARQUIVOS_DIR, process.env.ARQUIVO_DRIVE_DIR].filter((p): p is string => !!p?.trim());
    const medidas = await Promise.all(pastas.map((p) => statfs(p)
      .then((d) => ({ livre: d.bavail * d.bsize, total: d.blocks * d.bsize })).catch(() => null)));
    return medidas.filter((d) => d !== null);
  }
}
