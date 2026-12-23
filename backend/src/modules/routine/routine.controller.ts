import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { SessionGuard, CurrentUser } from '../identity';
import { AuthenticatedUser } from '../../kernel/contracts';
import { RoutineService, RoutineItemInput } from './routine.service';
import { OGestorSoLe } from '../../kernel/common/o-gestor-so-le.guard';

@Controller('routine')
@UseGuards(SessionGuard)
export class RoutineController {
  constructor(@Inject(RoutineService) private readonly routine: RoutineService) {}

  @Get()
  current(@CurrentUser() user: AuthenticatedUser, @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.routine.current(user, houseId);
  }

  @Get('history')
  history(@CurrentUser() user: AuthenticatedUser, @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.routine.history(user, houseId);
  }

  /** A casa nova não precisa de um item que era só da criança na casa de antes (fase 402). */
  @Post('da-casa-de-antes/:id/dispensar')
  @OGestorSoLe()
  dispensar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.routine.dispensar(user, id);
  }

  @Post('versions')
  @OGestorSoLe()
  newVersion(@CurrentUser() user: AuthenticatedUser,
             @Body() body: { houseId: string; motivo: string }) {
    return this.routine.newVersion(user, body.houseId, body.motivo);
  }

  @Post('versions/:id/items')
  @OGestorSoLe()
  addItem(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) versionId: string,
          @Body() body: RoutineItemInput & { houseId: string }) {
    return this.routine.addItem(user, body.houseId, versionId, body);
  }
}
