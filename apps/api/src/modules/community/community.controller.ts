import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  type CityDto,
  type CommunityCounts,
  type CommunityCountsQuery,
  communityCountsQuerySchema,
  type CommunityState,
  type EventOrigin,
  keySchema,
  type PublicEventSummary,
  type CoverResourceInput,
  coverResourceSchema,
  type CreateIdeaInput,
  createIdeaSchema,
  type CreateOfferInput,
  createOfferSchema,
  ERROR_CODES,
  type IdeaDto,
  type IdeaQuery,
  ideaQuerySchema,
  type ListResponse,
  type MediaAssetDto,
  type MyOfferDto,
  type OwnIdeaDto,
  type OwnIdeaSummary,
  type ReportIdeaInput,
  reportIdeaSchema,
  type ScheduleIdeaInput,
  scheduleIdeaSchema,
  type UpdateIdeaInput,
  updateIdeaSchema,
} from '@yet-to-be/shared';
import type { Request } from 'express';
import { z } from 'zod';
import { AppException } from '../../common/app-exception';
import { CurrentUser, Public } from '../../common/decorators';
import type { AuthUser } from '../../common/request-context';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AppConfigService } from '../../config/app-config.service';
import { MediaService, readImageUpload } from '../media';
import { IdeasService } from './ideas.service';
import { ModerationService } from './moderation.service';
import { OffersService } from './offers.service';

const idSchema = z.uuid();
const WRITE_LIMIT = { default: { limit: 20, ttl: 60_000 } };
const CREATE_LIMIT = { default: { limit: 10, ttl: 60_000 } };
const UPLOAD_LIMIT = { default: { limit: 5, ttl: 60_000 } };

@Controller('cities')
export class CitiesController {
  constructor(@Inject(ModerationService) private readonly moderation: ModerationService) {}

  @Get()
  @Public()
  list(): Promise<CityDto[]> {
    return this.moderation.listCities();
  }
}

@Controller('ideas')
export class IdeasController {
  constructor(
    @Inject(IdeasService) private readonly ideas: IdeasService,
    @Inject(OffersService) private readonly offers: OffersService,
    @Inject(MediaService) private readonly media: MediaService,
    @Inject(AppConfigService) private readonly config: AppConfigService,
  ) {}

  @Get()
  @Public()
  list(
    @Query(new ZodValidationPipe(ideaQuerySchema)) query: IdeaQuery,
  ): Promise<ListResponse<IdeaDto>> {
    return this.ideas.list(query);
  }

  @Get(':id')
  @Public()
  get(@Param('id', new ZodValidationPipe(idSchema)) id: string): Promise<IdeaDto> {
    return this.ideas.get(id);
  }

  @Post()
  @Throttle(CREATE_LIMIT)
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createIdeaSchema)) input: CreateIdeaInput,
  ): Promise<IdeaDto> {
    return this.ideas.create(user.id, input);
  }

  /** Фото обкладинки: той самий конвеєр, що й в адмінці (тип, антивірус, перекодування). */
  @Post('cover')
  @Throttle(UPLOAD_LIMIT)
  async cover(@CurrentUser() user: AuthUser, @Req() req: Request): Promise<MediaAssetDto> {
    const data = await readImageUpload(req, this.config.media.maxBytes);
    if (data === null) {
      throw new AppException(400, ERROR_CODES.VALIDATION_FAILED, 'Send exactly one file');
    }
    return this.media.upload(user.id, data, req.ip ?? null);
  }

  @Patch(':id')
  @Throttle(WRITE_LIMIT)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(updateIdeaSchema)) input: UpdateIdeaInput,
  ): Promise<IdeaDto> {
    return this.ideas.update(user.id, id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
  ): Promise<void> {
    await this.ideas.remove(user.id, id);
  }

  @Put(':id/interest')
  @Throttle(WRITE_LIMIT)
  want(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
  ): Promise<IdeaDto> {
    return this.ideas.setInterest(user.id, id, true);
  }

  @Delete(':id/interest')
  @Throttle(WRITE_LIMIT)
  unwant(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
  ): Promise<IdeaDto> {
    return this.ideas.setInterest(user.id, id, false);
  }

  @Post(':id/offers')
  @HttpCode(204)
  @Throttle(CREATE_LIMIT)
  async offer(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(createOfferSchema)) input: CreateOfferInput,
  ): Promise<void> {
    await this.offers.create(user.id, id, input);
  }

  @Post(':id/reports')
  @HttpCode(204)
  @Throttle(CREATE_LIMIT)
  async report(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(reportIdeaSchema)) input: ReportIdeaInput,
  ): Promise<void> {
    await this.ideas.report(user.id, id, input);
  }

  @Post(':id/schedule')
  @Throttle(CREATE_LIMIT)
  schedule(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(scheduleIdeaSchema)) input: ScheduleIdeaInput,
  ): Promise<{ slug: string }> {
    return this.ideas.schedule(user.id, id, input);
  }

  @Put(':id/schedule')
  @Throttle(CREATE_LIMIT)
  reschedule(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(scheduleIdeaSchema)) input: ScheduleIdeaInput,
  ): Promise<{ slug: string }> {
    return this.ideas.reschedule(user.id, id, input);
  }

  @Delete(':id/schedule')
  @HttpCode(204)
  @Throttle(CREATE_LIMIT)
  async cancelEvent(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
  ): Promise<void> {
    await this.ideas.cancelEvent(user.id, id);
  }
}

@Controller('community')
export class CommunityController {
  constructor(@Inject(IdeasService) private readonly ideas: IdeasService) {}

  @Get('counts')
  @Public()
  counts(
    @Query(new ZodValidationPipe(communityCountsQuerySchema)) query: CommunityCountsQuery,
  ): Promise<CommunityCounts> {
    return this.ideas.counts(query);
  }

  @Get('events/:slug')
  @Public()
  eventOrigin(@Param('slug', new ZodValidationPipe(keySchema)) slug: string): Promise<EventOrigin> {
    return this.ideas.eventOrigin(slug);
  }
}

/** Особисті дані спільноти: userId лише із сесії (правило 15). */
@Controller('users/me')
export class MyCommunityController {
  constructor(
    @Inject(IdeasService) private readonly ideas: IdeasService,
    @Inject(OffersService) private readonly offers: OffersService,
  ) {}

  @Get('community')
  state(@CurrentUser() user: AuthUser): Promise<CommunityState> {
    return this.ideas.state(user.id);
  }

  @Get('interests')
  interests(@CurrentUser() user: AuthUser): Promise<IdeaDto[]> {
    return this.ideas.listInterested(user.id);
  }

  @Get('interest-events')
  interestEvents(@CurrentUser() user: AuthUser): Promise<PublicEventSummary[]> {
    return this.ideas.listInterestEvents(user.id);
  }

  @Get('offers')
  myOffers(@CurrentUser() user: AuthUser): Promise<MyOfferDto[]> {
    return this.offers.mine(user.id);
  }

  @Get('ideas')
  myIdeas(@CurrentUser() user: AuthUser): Promise<OwnIdeaSummary[]> {
    return this.ideas.listOwn(user.id);
  }

  @Get('ideas/:id')
  myIdea(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
  ): Promise<OwnIdeaDto> {
    return this.offers.ownIdea(user.id, id);
  }

  @Post('ideas/:id/covered')
  @HttpCode(204)
  async covered(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(coverResourceSchema)) input: CoverResourceInput,
  ): Promise<void> {
    await this.offers.markCovered(user.id, id, input.resource);
  }
}
