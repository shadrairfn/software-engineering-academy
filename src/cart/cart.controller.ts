import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiConflictResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { CartService } from './cart.service';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

@ApiTags('Buyer Cart')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('BUYER')
@Controller('buyer/cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({ summary: 'Get Buyer cart summary with single-store rule explanation' })
  getCartSummary(@CurrentUser() user: CurrentUserPayload) {
    return this.cartService.getCartSummary(user.sub);
  }

  @Post('items')
  @ApiOperation({ summary: 'Add a product to the Buyer cart' })
  @ApiConflictResponse({ description: 'Cart already contains products from another store' })
  addItem(@CurrentUser() user: CurrentUserPayload, @Body() dto: AddCartItemDto) {
    return this.cartService.addItem(user.sub, dto);
  }

  @Patch('items/:productId')
  @ApiOperation({ summary: 'Update a cart item quantity' })
  updateItem(
    @CurrentUser() user: CurrentUserPayload,
    @Param('productId') productId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItem(user.sub, productId, dto);
  }

  @Delete('items/:productId')
  @ApiOperation({ summary: 'Remove a product from the Buyer cart' })
  removeItem(@CurrentUser() user: CurrentUserPayload, @Param('productId') productId: string) {
    return this.cartService.removeItem(user.sub, productId);
  }

  @Delete()
  @ApiOperation({ summary: 'Clear the Buyer cart' })
  clearCart(@CurrentUser() user: CurrentUserPayload) {
    return this.cartService.clearCart(user.sub);
  }
}
