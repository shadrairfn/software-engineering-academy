import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { OrdersService } from './orders.service';

@ApiTags('Buyer Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('BUYER')
@Controller('buyer/orders')
export class BuyerOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List orders owned by the active Buyer user' })
  listBuyerOrders(@CurrentUser() user: CurrentUserPayload) {
    return this.ordersService.listBuyerOrders(user.sub);
  }

  @Get(':id')
  @ApiOperation({ summary: 'View Buyer order detail with items and status timeline' })
  getBuyerOrderDetail(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.ordersService.getBuyerOrderDetail(user.sub, id);
  }
}

@ApiTags('Seller Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('SELLER')
@Controller('seller/orders')
export class SellerOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('incoming')
  @ApiOperation({ summary: 'List incoming orders for the active Seller user store' })
  listSellerIncomingOrders(@CurrentUser() user: CurrentUserPayload) {
    return this.ordersService.listSellerIncomingOrders(user.sub);
  }

  @Get(':id')
  @ApiOperation({ summary: 'View Seller order detail for an order in the Seller store' })
  getSellerOrderDetail(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.ordersService.getSellerOrderDetail(user.sub, id);
  }

  @Post(':id/process')
  @ApiOperation({ summary: 'Process an order from Sedang Dikemas to Menunggu Pengirim' })
  processOrder(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.ordersService.processOrderBySeller(user.sub, id);
  }
}
