import { Module } from '@nestjs/common';
import { BuyerAddressesController, BuyerWalletController } from './buyers.controller';
import { BuyersService } from './buyers.service';

@Module({
  controllers: [BuyerWalletController, BuyerAddressesController],
  providers: [BuyersService],
  exports: [BuyersService],
})
export class BuyersModule {}
