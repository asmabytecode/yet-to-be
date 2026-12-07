import { Module } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';
import { DatabaseModule } from '../../database/database.module';
import { AuditModule } from '../audit';
import { AdminMediaController } from './admin-media.controller';
import {
  ClamAvScanner,
  FakeMalwareScanner,
  MALWARE_SCANNER,
  NoMalwareScanner,
  type MalwareScanner,
} from './malware-scanner';
import { MediaRepository } from './media.repository';
import { MediaService } from './media.service';
import {
  DiskObjectStorage,
  InMemoryObjectStorage,
  OBJECT_STORAGE,
  type ObjectStorage,
} from './object-storage';
import { S3ObjectStorage } from './s3-object-storage';

@Module({
  imports: [DatabaseModule, AuditModule],
  controllers: [AdminMediaController],
  providers: [
    MediaRepository,
    MediaService,
    {
      provide: OBJECT_STORAGE,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): ObjectStorage => {
        if (config.media.storageDriver === 's3') return new S3ObjectStorage(config.media.s3);
        // Тестам — пам'ять; розробці — тека apps/api/data/media, щоб фото не зникали.
        return config.app.nodeEnv === 'development'
          ? new DiskObjectStorage('data/media')
          : new InMemoryObjectStorage();
      },
    },
    {
      provide: MALWARE_SCANNER,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService): MalwareScanner => {
        if (config.media.scanner === 'clamav') return new ClamAvScanner(config.media.clamav);
        if (config.media.scanner === 'none') return new NoMalwareScanner();
        return new FakeMalwareScanner();
      },
    },
  ],
  exports: [MediaService],
})
export class MediaModule {}
