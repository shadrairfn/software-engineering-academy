import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { AdminOperationsService } from './admin-operations.service';

@ApiTags('Admin Operations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminOperationsService: AdminOperationsService) {}

  @Get('monitoring/summary')
  @ApiOperation({ summary: 'View platform-wide monitoring summary' })
  getMonitoringSummary() {
    return this.adminOperationsService.getMonitoringSummary();
  }

  @Get('monitoring/orders')
  @ApiOperation({ summary: 'View recent platform orders for operations monitoring' })
  listRecentOrders() {
    return this.adminOperationsService.listRecentOrders();
  }

  @Get('monitoring/overdue-orders')
  @ApiOperation({ summary: 'View orders currently eligible for overdue handling' })
  listOverdueOrders() {
    return this.adminOperationsService.listOverdueOrders();
  }

  @Post('operations/overdue-orders/run')
  @ApiOperation({ summary: 'Manually run overdue order refund and return handling' })
  runOverdueHandling(@CurrentUser() user: CurrentUserPayload) {
    return this.adminOperationsService.handleOverdueOrders({
      actionType: 'MANUAL_REFUND_RETURN',
      actorUserId: user.sub,
    });
  }
}
