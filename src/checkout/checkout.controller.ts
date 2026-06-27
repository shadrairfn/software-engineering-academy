import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { CheckoutService } from './checkout.service';
import { CheckoutDto } from './dto/checkout.dto';

@ApiTags('Buyer Checkout')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('BUYER')
@Controller('buyer/checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post('preview')
  @ApiOperation({ summary: 'Preview checkout subtotal, delivery fee, PPN 12%, and final total' })
  previewCheckout(@CurrentUser() user: CurrentUserPayload, @Body() dto: CheckoutDto) {
    return this.checkoutService.previewCheckout(user.sub, dto);
  }

  @Post()
  @ApiOperation({ summary: 'Checkout the Buyer cart and create an order with Sedang Dikemas status' })
  checkout(@CurrentUser() user: CurrentUserPayload, @Body() dto: CheckoutDto) {
    return this.checkoutService.checkout(user.sub, dto);
  }
}
