import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { CryptoModule } from '../../infra/crypto/crypto.module';
import { AuditModule } from '../audit';
import { EventsModule } from '../events';
import { MediaModule } from '../media';
import { NotificationsModule } from '../notifications';
import {
  AdminCitiesController,
  AdminIdeasController,
  AdminOffersController,
} from './admin-community.controller';
import {
  CitiesController,
  CommunityController,
  IdeasController,
  MyCommunityController,
} from './community.controller';
import { CronController } from './cron.controller';
import { IdeaViewService } from './idea-view.service';
import { IdeasService } from './ideas.service';
import { InterestDigestService } from './interest-digest.service';
import { ModerationService } from './moderation.service';
import { OffersService } from './offers.service';

@Module({
  imports: [
    DatabaseModule,
    CryptoModule,
    AuditModule,
    MediaModule,
    EventsModule,
    NotificationsModule,
  ],
  controllers: [
    CronController,
    CitiesController,
    CommunityController,
    IdeasController,
    MyCommunityController,
    AdminIdeasController,
    AdminOffersController,
    AdminCitiesController,
  ],
  providers: [
    IdeaViewService,
    IdeasService,
    OffersService,
    ModerationService,
    InterestDigestService,
  ],
})
export class CommunityModule {}
