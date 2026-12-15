import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { ArquivosService } from '../../kernel/arquivos/arquivos.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { hojeNaInstituicao } from '../../kernel/common/tempo';

/**
 * O QUE O ARMÁRIO E AS NOTAS DA CASA USAM JUNTOS (fase 383).
 *
 * O `medications.service.ts` cuidava do remédio e das notas de toda a casa; as
 * notas e o financeiro foram para o `notas-da-casa.service.ts`. Fica aqui o
 * que os dois leem: quem lê o armário e as notas, o valor em reais, o período
 * pedido no corpo, o nome da casa no papel e a abertura do papel guardado.
 */

/** Quem lê as métricas e o relatório do armário — o mesmo alcance das compras. */
export const LE_O_ARMARIO = ['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador', 'gestor_geral'];

/** Centavos em reais, como a nota escreve. */
export function reais(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function periodoDoCorpo(input: { houseId?: string; de?: string; ate?: string }) {
  const houseId = String(input.houseId ?? '');
  if (!houseId) throw new BadRequestException('Diga de que casa é o relatório.');
  const ate = input.ate || hojeNaInstituicao();
  const de = input.de || `${ate.slice(0, 7)}-01`;
  if (de > ate) throw new BadRequestException('O início do período vem antes do fim.');
  return { houseId, de, ate };
}

export async function rotuloDaCasa(db: DatabaseService, user: AuthenticatedUser, houseId: string) {
  const casa = await db.asUser(user.id, async (c) => {
    const { rows: [e] } = await c.query(`SELECT app_house_in_scope($1) AS pode`, [houseId]);
    if (!e?.pode) return null;
    const { rows: [h] } = await c.query(
      `SELECT app_house_label($1) AS code, app_house_name($1) AS name`, [houseId]);
    return [h?.code, h?.name].filter(Boolean).join(' · ');
  });
  if (!casa) throw new NotFoundException('Unidade não encontrada, ou fora do seu alcance.');
  return casa;
}

export async function abrirDocumento(
db: DatabaseService, arquivos: ArquivosService,
user: AuthenticatedUser, funcao: 'app_abrir_receita' | 'app_abrir_nota_fiscal' | 'app_abrir_papel_da_nota',
  id: string, oQue: string,
) {
  let linha: any;
  try {
    linha = await db.asUser(user.id, async (c) => {
      const { rows: [row] } = await c.query(`SELECT * FROM ${funcao}($1)`, [id]);
      return row;
    });
  } catch (e: any) {
    const m = String(e?.message ?? '');
    /* Fora de alcance devolve 404 idêntico a inexistente (§4.5): negar de um
     * jeito diferente vazaria a existência do registro. */
    if (m.includes('inexistente')) {
      throw new NotFoundException(`Esta ${oQue} não foi encontrada, ou está fora do seu alcance.`);
    }
    throw e;
  }
  if (!linha) throw new NotFoundException(`Esta ${oQue} não foi encontrada.`);

  if (!linha.out_key) {
    // A forma de referência: não há arquivo, e a tela diz onde ele está.
    return { arquivo: null, referencia: linha.out_ref, nome: linha.out_name };
  }
  const bytes = await arquivos.ler(linha.out_key);
  if (!bytes) {
    throw new NotFoundException(
      `O registro desta ${oQue} existe, mas o arquivo não está no acervo. `
      + 'Avise a TI: é o caso de acervo restaurado pela metade (§12.2).');
  }
  return {
    arquivo: {
      nome: linha.out_name, tipo: linha.out_mime ?? 'application/octet-stream',
      conteudo: bytes.toString('base64'),
    },
    referencia: null, nome: linha.out_name,
  };
}
