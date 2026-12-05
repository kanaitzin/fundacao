import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { PodeAntesDeTrocarASenha, SessionGuard } from './session.guard';
import { CurrentUser } from './current-user.decorator';
import { AuthenticatedUser } from '../../kernel/contracts';
import { DatabaseService } from '../../kernel/database/database.service';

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
}
