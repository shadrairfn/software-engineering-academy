import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { DiscountsService } from './discounts.service';
import { CreatePromoDto } from './dto/create-promo.dto';
import { CreateVoucherDto } from './dto/create-voucher.dto';

@ApiTags('Admin Discounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('ADMIN')
@Controller('admin/discounts')
export class DiscountsController {
  constructor(private readonly discountsService: DiscountsService) {}

  @Post('vouchers')
  @ApiOperation({ summary: 'Create a Voucher discount code' })
  createVoucher(@Body() dto: CreateVoucherDto) {
    return this.discountsService.createVoucher(dto);
  }

  @Get('vouchers')
  @ApiOperation({ summary: 'List Voucher discount codes' })
  listVouchers() {
    return this.discountsService.listVouchers();
  }

  @Get('vouchers/:id')
  @ApiOperation({ summary: 'View Voucher detail' })
  getVoucher(@Param('id') id: string) {
    return this.discountsService.getVoucher(id);
  }

  @Post('promos')
  @ApiOperation({ summary: 'Create a Promo discount code' })
  createPromo(@Body() dto: CreatePromoDto) {
    return this.discountsService.createPromo(dto);
  }

  @Get('promos')
  @ApiOperation({ summary: 'List Promo discount codes' })
  listPromos() {
    return this.discountsService.listPromos();
  }

  @Get('promos/:id')
  @ApiOperation({ summary: 'View Promo detail' })
  getPromo(@Param('id') id: string) {
    return this.discountsService.getPromo(id);
  }
}
