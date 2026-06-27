import { Module } from '@nestjs/common';
import { SellerStoreController, PublicStoresController } from './sellers.controller';
import { SellersService } from './sellers.service';

@Module({
  controllers: [SellerStoreController, PublicStoresController],
  providers: [SellersService],
  exports: [SellersService],
})
export class SellersModule {}
