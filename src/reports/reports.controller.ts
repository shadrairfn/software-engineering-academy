import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { ReportsService } from './reports.service';

@ApiTags('Buyer Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('BUYER')
@Controller('buyer/reports')
export class BuyerReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('spending')
  @ApiOperation({ summary: 'Summarize spending for the active Buyer user' })
  getSpendingReport(@CurrentUser() user: CurrentUserPayload) {
    return this.reportsService.getBuyerSpendingReport(user.sub);
  }
}

@ApiTags('Seller Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('SELLER')
@Controller('seller/reports')
export class SellerReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('income')
  @ApiOperation({ summary: 'Summarize income and order value for the active Seller user' })
  getIncomeReport(@CurrentUser() user: CurrentUserPayload) {
    return this.reportsService.getSellerIncomeReport(user.sub);
  }
}
