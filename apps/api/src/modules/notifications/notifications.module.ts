import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CryptoModule } from '../../infra/crypto/crypto.module';
import { AuditModule } from '../audit';
import {
  AdminNotificationsController,
  MyNotificationsController,
  MyPushController,
} from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { PushService } from './push.service';

@Module({
  imports: [DatabaseModule, CryptoModule, AuditModule],
  controllers: [MyNotificationsController, MyPushController, AdminNotificationsController],
  providers: [NotificationsService, PushService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
