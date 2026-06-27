import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { UpsertStoreDto } from './dto/upsert-store.dto';
import { SellersService } from './sellers.service';

@ApiTags('Seller Stores')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('SELLER')
@Controller('seller/store')
export class SellerStoreController {
  constructor(private readonly sellersService: SellersService) {}

  @Get()
  @ApiOperation({ summary: 'Get the active Seller user store profile' })
  getMyStore(@CurrentUser() user: CurrentUserPayload) {
    return this.sellersService.getMyStore(user.sub);
  }

  @Post()
  @ApiOperation({ summary: 'Create or update the active Seller user store profile' })
  createOrUpdateMyStore(@CurrentUser() user: CurrentUserPayload, @Body() dto: UpsertStoreDto) {
    return this.sellersService.createOrUpdateMyStore(user.sub, dto);
  }
}

@ApiTags('Public Stores')
@Controller('public/stores')
export class PublicStoresController {
  constructor(private readonly sellersService: SellersService) {}

  @Get(':id')
  @ApiOperation({ summary: 'View a public store profile and active products' })
  getPublicStoreDetail(@Param('id') id: string) {
    return this.sellersService.getPublicStoreDetail(id);
  }
}
