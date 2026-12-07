import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CryptoModule } from '../../infra/crypto/crypto.module';
import { AuditModule } from '../audit';
import {
  AdminNotificationsController,
  MyNotificationsController,
} from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [DatabaseModule, CryptoModule, AuditModule],
  controllers: [MyNotificationsController, AdminNotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
