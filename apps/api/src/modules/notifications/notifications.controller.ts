import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  type ListResponse,
  type NotificationDto,
  type PaginationQuery,
  paginationQuerySchema,
  type PushConfig,
  type PushSubscribeInput,
  pushSubscribeSchema,
  type PushUnsubscribeInput,
  pushUnsubscribeSchema,
  type SendNotificationInput,
  type SendNotificationResult,
  sendNotificationSchema,
} from '@yet-to-be/shared';
import type { Request } from 'express';
import { z } from 'zod';
import { CurrentUser } from '../../common/decorators';
import type { AccessSnapshot, AuthUser } from '../../common/request-context';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AdminController } from '../../platform/admin-controller';
import { CurrentAccess, RequirePermission, RequireStepUp } from '../../platform/require-permission';
import { NotificationsService } from './notifications.service';
import { PushService } from './push.service';

const idSchema = z.uuid();

@Controller('users/me/notifications')
export class MyNotificationsController {
  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodValidationPipe(paginationQuerySchema)) query: PaginationQuery,
  ): Promise<ListResponse<NotificationDto>> {
    return this.notifications.listMine(user.id, query);
  }

  @Post(':id/read')
  @HttpCode(204)
  async read(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
  ): Promise<void> {
    await this.notifications.markRead(user.id, id);
  }
}

@Controller('users/me/push')
export class MyPushController {
  constructor(@Inject(PushService) private readonly push: PushService) {}

  @Get()
  config(): PushConfig {
    return this.push.publicConfig();
  }

  @Put()
  @HttpCode(204)
  async subscribe(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(pushSubscribeSchema)) input: PushSubscribeInput,
  ): Promise<void> {
    await this.push.subscribe(user.id, user.sessionId, input);
  }

  @Delete()
  @HttpCode(204)
  async unsubscribe(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(pushUnsubscribeSchema)) input: PushUnsubscribeInput,
  ): Promise<void> {
    await this.push.unsubscribe(user.id, input.endpoint);
  }
}

@AdminController('notifications')
export class AdminNotificationsController {
  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  @Post()
  @HttpCode(200)
  @RequirePermission('notifications:send')
  @RequireStepUp()
  send(
    @CurrentAccess() access: AccessSnapshot,
    @Body(new ZodValidationPipe(sendNotificationSchema)) input: SendNotificationInput,
    @Req() req: Request,
  ): Promise<SendNotificationResult> {
    return this.notifications.send({ userId: access.userId, ip: req.ip ?? null }, input);
  }
}
