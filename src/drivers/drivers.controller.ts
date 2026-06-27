import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { DriversService } from './drivers.service';

@ApiTags('Driver Deliveries')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('DRIVER')
@Controller('driver/deliveries')
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Get('available')
  @ApiOperation({ summary: 'Find delivery jobs waiting for a driver' })
  listAvailableJobs() {
    return this.driversService.listAvailableJobs();
  }

  @Get('mine')
  @ApiOperation({ summary: 'List delivery jobs assigned to the active Driver user' })
  listMyJobs(@CurrentUser() user: CurrentUserPayload) {
    return this.driversService.listDriverJobs(user.sub);
  }

  @Post(':id/take')
  @ApiOperation({ summary: 'Take an available delivery job and start shipping' })
  takeJob(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.driversService.takeDeliveryJob(user.sub, id);
  }

  @Post(':id/complete')
  @ApiOperation({ summary: 'Complete an assigned delivery job' })
  completeJob(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.driversService.completeDeliveryJob(user.sub, id);
  }
}
