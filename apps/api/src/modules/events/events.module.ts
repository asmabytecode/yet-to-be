import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuditModule } from '../audit';
import { MediaModule } from '../media';
import { NotificationsModule } from '../notifications';
import { AdminEventsController } from './admin-events.controller';
import { CommentsService } from './comments.service';
import { EventsRepository } from './events.repository';
import { EventsService } from './events.service';
import { MyRegistrationsController, PublicEventsController } from './public-events.controller';
import { PublicEventsService } from './public-events.service';
import { RegistrationsRepository } from './registrations.repository';
import { RegistrationsService } from './registrations.service';

@Module({
  imports: [DatabaseModule, AuditModule, MediaModule, NotificationsModule],
  controllers: [AdminEventsController, PublicEventsController, MyRegistrationsController],
  providers: [
    CommentsService,
    EventsRepository,
    EventsService,
    PublicEventsService,
    RegistrationsRepository,
    RegistrationsService,
  ],
  exports: [EventsService, PublicEventsService, RegistrationsService],
})
export class EventsModule {}
