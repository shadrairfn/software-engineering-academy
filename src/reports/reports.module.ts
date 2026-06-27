import { Module } from '@nestjs/common';
import { BuyerReportsController, SellerReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  controllers: [BuyerReportsController, SellerReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
