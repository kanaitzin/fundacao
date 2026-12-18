import { BadRequestException, Body, Controller, Get, Inject, Post, UseGuards } from '@nestjs/common';
import { PodeAntesDeTrocarASenha, SessionGuard } from './session.guard';
import { CurrentUser } from './current-user.decorator';
import { AuthenticatedUser } from '../../kernel/contracts';
import { DatabaseService } from '../../kernel/database/database.service';
import { CorpoConferido } from '../../kernel/common/data-do-dia.pipe';
import { ALCANCE_POR_CARGO } from './alcance';
import { recusaDosFavoritos } from './favoritos.regra';

@Controller('users')
@UseGuards(SessionGuard)
export class UsersController {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  @Get('me')
  @PodeAntesDeTrocarASenha()
  async me(@CurrentUser() user: AuthenticatedUser) {
    const assignments = await this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT a.house_id, h.code, h.name, a.role
         -- rls-join-ok (house): o vínculo listado é sempre de uma casa do próprio
         -- escopo (uha_select exige app_house_in_scope), então o par existe.
         FROM user_house_assignment a JOIN house h ON h.id = a.house_id
         WHERE a.user_id = $1 AND a.valid_to IS NULL`, [user.id]);
      const { rows: [p] } = await c.query(
        `SELECT app_user_profissao($1) AS profissao, app_eu_sou_lider_da_portaria() AS lider`, [user.id]);
      return { rows, profissao: p?.profissao ?? null, lider: !!p?.lider };
    });
    return {
      id: user.id, email: user.email, fullName: user.fullName,
      role: user.role, mustChangePassword: user.mustChangePassword,
      /* A Subgerência não tem vínculo com uma casa: alcança as oito (1634). */
      todasAsCasas: !!user.todasAsCasas,
      /* A profissão de quem é da equipe técnica (identity/1722): o topo a diz no lugar do cargo. */
      profissao: assignments.profissao,
      /* O líder da portaria (fase 353): a Portaria mostra a aba dos porteiros. */
      liderDaPortaria: assignments.lider,
      assignments: assignments.rows,
    };
  }

  /*
   * OS FAVORITOS (fase 390): as até cinco telas que a pessoa escolheu para a barra de
   * baixo do celular e o alto da coluna do computador. Ficam com a pessoa, e valem em
   * qualquer aparelho. `null` é o padrão do cargo.
   */
  @Get('me/favoritos')
  async favoritos(@CurrentUser() user: AuthenticatedUser) {
    const telas = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(`SELECT app_meus_favoritos() AS telas`);
      return (r?.telas ?? null) as string[] | null;
    });
    return { telas };
  }

  @Post('me/favoritos')
  async gravarFavoritos(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    const telas = body?.telas === undefined ? undefined : body.telas;
    const areas = new Set(ALCANCE_POR_CARGO.find((a) => a.cargo === user.role)?.areas.map((x) => x.area) ?? []);
    const recusa = telas === undefined ? 'Mande a lista das telas escolhidas.'
      : recusaDosFavoritos(telas, (tela) => areas.has(tela));
    if (recusa) throw new BadRequestException(recusa);
    await this.db.asUser(user.id, (c) => c.query(`SELECT app_gravar_favoritos($1::text[])`, [telas]));
    return { telas };
  }
}
