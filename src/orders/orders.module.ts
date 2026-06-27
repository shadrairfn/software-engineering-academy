import { Module } from '@nestjs/common';
import { BuyerOrdersController, SellerOrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  controllers: [BuyerOrdersController, SellerOrdersController],
  providers: [OrdersService],
})
export class OrdersModule {}
