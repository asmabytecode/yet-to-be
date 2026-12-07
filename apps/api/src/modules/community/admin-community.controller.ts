import {
  Body,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  type AdminIdeaDetailDto,
  type AdminIdeaDto,
  type AdminIdeaQuery,
  adminIdeaQuerySchema,
  type AdminOfferDto,
  type CityDto,
  type CityInput,
  cityInputSchema,
  type HideIdeaInput,
  hideIdeaSchema,
  type ListResponse,
  type OfferContactDto,
  type PaginationQuery,
  paginationQuerySchema,
  type UpdateIdeaInput,
  updateIdeaSchema,
} from '@yet-to-be/shared';
import type { Request } from 'express';
import { z } from 'zod';
import type { AccessSnapshot } from '../../common/request-context';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AdminController } from '../../platform/admin-controller';
import { CurrentAccess, RequirePermission, RequireStepUp } from '../../platform/require-permission';
import { ModerationService, type Moderator } from './moderation.service';

const idSchema = z.uuid();
const actorOf = (access: AccessSnapshot, req: Request): Moderator => ({
  userId: access.userId,
  ip: req.ip ?? null,
});

@AdminController('ideas')
export class AdminIdeasController {
  constructor(@Inject(ModerationService) private readonly moderation: ModerationService) {}

  @Get()
  @RequirePermission('ideas:read')
  list(
    @Query(new ZodValidationPipe(adminIdeaQuerySchema)) query: AdminIdeaQuery,
  ): Promise<ListResponse<AdminIdeaDto>> {
    return this.moderation.listIdeas(query);
  }

  @Get(':id')
  @RequirePermission('ideas:read')
  get(@Param('id', new ZodValidationPipe(idSchema)) id: string): Promise<AdminIdeaDetailDto> {
    return this.moderation.getIdea(id);
  }

  @Patch(':id')
  @HttpCode(204)
  @RequirePermission('ideas:moderate')
  async update(
    @CurrentAccess() access: AccessSnapshot,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(updateIdeaSchema)) input: UpdateIdeaInput,
    @Req() req: Request,
  ): Promise<void> {
    await this.moderation.updateIdea(actorOf(access, req), id, input);
  }

  @Post(':id/hide')
  @HttpCode(204)
  @RequirePermission('ideas:moderate')
  async hide(
    @CurrentAccess() access: AccessSnapshot,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(hideIdeaSchema)) input: HideIdeaInput,
    @Req() req: Request,
  ): Promise<void> {
    await this.moderation.hide(actorOf(access, req), id, input.reason);
  }

  @Post(':id/unhide')
  @HttpCode(204)
  @RequirePermission('ideas:moderate')
  async unhide(
    @CurrentAccess() access: AccessSnapshot,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.moderation.unhide(actorOf(access, req), id);
  }

  @Post(':id/dismiss-reports')
  @HttpCode(204)
  @RequirePermission('ideas:moderate')
  async dismiss(
    @CurrentAccess() access: AccessSnapshot,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.moderation.dismissReports(actorOf(access, req), id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('ideas:moderate')
  @RequireStepUp()
  async remove(
    @CurrentAccess() access: AccessSnapshot,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.moderation.deleteIdea(actorOf(access, req), id);
  }
}

@AdminController('offers')
export class AdminOffersController {
  constructor(@Inject(ModerationService) private readonly moderation: ModerationService) {}

  @Get()
  @RequirePermission('offers:read')
  list(
    @Query(new ZodValidationPipe(paginationQuerySchema)) query: PaginationQuery,
  ): Promise<ListResponse<AdminOfferDto>> {
    return this.moderation.listOffers(query);
  }

  @Get(':id/contact')
  @RequirePermission('offers:read', 'offers:read_contacts')
  contact(
    @CurrentAccess() access: AccessSnapshot,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Req() req: Request,
  ): Promise<OfferContactDto> {
    return this.moderation.offerContact(actorOf(access, req), id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('offers:read', 'ideas:moderate')
  async remove(
    @CurrentAccess() access: AccessSnapshot,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.moderation.deleteOffer(actorOf(access, req), id);
  }
}

@AdminController('cities')
export class AdminCitiesController {
  constructor(@Inject(ModerationService) private readonly moderation: ModerationService) {}

  @Get()
  @RequirePermission('cities:manage')
  list(): Promise<CityDto[]> {
    return this.moderation.listCities();
  }

  @Post()
  @RequirePermission('cities:manage')
  create(
    @CurrentAccess() access: AccessSnapshot,
    @Body(new ZodValidationPipe(cityInputSchema)) input: CityInput,
    @Req() req: Request,
  ): Promise<CityDto> {
    return this.moderation.createCity(actorOf(access, req), input);
  }

  @Patch(':id')
  @RequirePermission('cities:manage')
  rename(
    @CurrentAccess() access: AccessSnapshot,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(cityInputSchema)) input: CityInput,
    @Req() req: Request,
  ): Promise<CityDto> {
    return this.moderation.renameCity(actorOf(access, req), id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission('cities:manage')
  async remove(
    @CurrentAccess() access: AccessSnapshot,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.moderation.deleteCity(actorOf(access, req), id);
  }
}
