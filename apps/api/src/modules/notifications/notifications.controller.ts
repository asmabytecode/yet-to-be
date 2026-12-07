import { Body, Get, HttpCode, Inject, Param, Post, Query, Req, Controller } from '@nestjs/common';
import {
  type ListResponse,
  type NotificationDto,
  type PaginationQuery,
  paginationQuerySchema,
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
