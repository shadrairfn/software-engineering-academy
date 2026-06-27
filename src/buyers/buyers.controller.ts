import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ActiveRoleGuard } from '../common/auth/active-role.guard';
import { CurrentUser } from '../common/auth/current-user.decorator';
import type { CurrentUserPayload } from '../common/auth/jwt-payload';
import { JwtAuthGuard } from '../common/auth/jwt-auth.guard';
import { Roles } from '../common/auth/roles.decorator';
import { BuyersService } from './buyers.service';
import { CreateAddressDto } from './dto/create-address.dto';
import { TopUpWalletDto } from './dto/top-up-wallet.dto';

@ApiTags('Buyer Wallet')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('BUYER')
@Controller('buyer/wallet')
export class BuyerWalletController {
  constructor(private readonly buyersService: BuyersService) {}

  @Get()
  @ApiOperation({ summary: 'Get Buyer wallet balance and transaction history' })
  getWallet(@CurrentUser() user: CurrentUserPayload) {
    return this.buyersService.getWallet(user.sub);
  }

  @Post('top-up')
  @ApiOperation({ summary: 'Dummy top-up for Buyer wallet' })
  topUpWallet(@CurrentUser() user: CurrentUserPayload, @Body() dto: TopUpWalletDto) {
    return this.buyersService.topUpWallet(user.sub, dto);
  }
}

@ApiTags('Buyer Addresses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ActiveRoleGuard)
@Roles('BUYER')
@Controller('buyer/addresses')
export class BuyerAddressesController {
  constructor(private readonly buyersService: BuyersService) {}

  @Get()
  @ApiOperation({ summary: 'List Buyer delivery addresses' })
  listAddresses(@CurrentUser() user: CurrentUserPayload) {
    return this.buyersService.listAddresses(user.sub);
  }

  @Post()
  @ApiOperation({ summary: 'Create a Buyer delivery address' })
  createAddress(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateAddressDto) {
    return this.buyersService.createAddress(user.sub, dto);
  }
}
