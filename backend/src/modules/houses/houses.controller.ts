import { RegistroDaRota } from '../../kernel/common/registro-da-rota.guard';
import {
  Body, Controller, Get, Inject, Param, ParseUUIDPipe, Post, UseGuards,
} from '@nestjs/common';
import { SessionGuard, CurrentUser } from '../identity';
import { AuthenticatedUser } from '../../kernel/contracts';
import { HousesService } from './houses.service';
import { OGestorSoLe } from '../../kernel/common/o-gestor-so-le.guard';
import { CorpoConferido } from '../../kernel/common/data-do-dia.pipe';

@Controller('houses')
@UseGuards(SessionGuard)
export class HousesController {
  constructor(@Inject(HousesService) private readonly houses: HousesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.houses.list(user);
  }

  /** Catálogo de unidades — para escolher destino de transferência (§15.6). */
  @Get('directory')
  directory(@CurrentUser() user: AuthenticatedUser) {
    return this.houses.directory(user);
  }

  /** Ocupação e limite da unidade. */
  @RegistroDaRota('id', 'house')
  @Get(':id/occupancy')
  occupancy(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.houses.occupancy(user, id);
  }

  @RegistroDaRota('id', 'house')
  @Get(':id/capacity-history')
  capacityHistory(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.houses.capacityHistory(user, id);
  }

  /* O horário dos turnos da casa (fase 159). Palavra fixa depois de `:id`. */
  @RegistroDaRota('id', 'house')
  @Get(':id/turnos')
  turnos(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.houses.turnos(user, id);
  }

  @Post(':id/turnos')
  @OGestorSoLe()
  definirTurnos(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                @Body() body: { diurnoDe?: string; diurnoAte?: string; motivo?: string }) {
    return this.houses.definirTurnos(user, id, body ?? {});
  }

  /* A folha da noite (fase 357): telefones e orientações da casa. */
  @RegistroDaRota('id', 'house')
  @Get(':id/folha-da-noite')
  folhaDaNoite(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.houses.folhaDaNoite(user, id);
  }

  @Post(':id/folha-da-noite')
  @OGestorSoLe()
  gravarFolhaDaNoite(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                     @Body(CorpoConferido) body: any) {
    return this.houses.gravarFolhaDaNoite(user, id, body ?? {});
  }

  @Post(':id/capacity')
  setCapacity(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
              @Body() body: { capacidade: number; motivo: string }) {
    return this.houses.setCapacity(user, id, Number(body?.capacidade), body?.motivo ?? '');
  }

  @RegistroDaRota('id', 'house')
  @Get(':id')
  open(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.houses.open(user, id);
  }
}
