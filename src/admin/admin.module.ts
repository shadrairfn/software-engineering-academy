import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminOperationsService } from './admin-operations.service';

@Module({
  controllers: [AdminController],
  providers: [AdminOperationsService],
})
export class AdminModule {}
