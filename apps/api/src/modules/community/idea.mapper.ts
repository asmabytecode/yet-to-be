import {
  type CityDto,
  type IdeaDto,
  type IdeaStatus,
  type PublicImage,
  type Resource,
  categorySchema,
  resourceSchema,
} from '@yet-to-be/shared';
import type { Idea } from '../../generated/prisma/client';

export function parseResources(raw: string): Resource[] {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.flatMap((item) => {
      const parsed = resourceSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

/** Статус не зберігається: він випливає зі стану ідеї, тож не може «розійтися» з даними. */
export function ideaStatus(idea: Pick<Idea, 'eventId' | 'resources' | 'covered'>): IdeaStatus {
  if (idea.eventId !== null) return 'scheduled';
  const needed = parseResources(idea.resources);
  const covered = parseResources(idea.covered);
  if (needed.length === 0) return 'interest';
  return needed.every((item) => covered.includes(item)) ? 'prep' : 'res';
}

export interface IdeaContext {
  authorName: string;
  authorHandle: string;
  city: CityDto;
  cover: PublicImage | null;
  eventSlug: string | null;
}

/** Allowlist публічних полів: службові (authorId, hidden*, searchText) сюди не потрапляють. */
export function toIdeaDto(idea: Idea, context: IdeaContext): IdeaDto {
  return {
    id: idea.id,
    number: idea.number,
    title: idea.title,
    category: categorySchema.catch('other').parse(idea.category),
    city: context.city,
    authorName: context.authorName,
    authorHandle: context.authorHandle,
    description: idea.description,
    resources: parseResources(idea.resources),
    covered: parseResources(idea.covered),
    needs: idea.needs,
    goal: idea.goal,
    fundUrl: idea.fundUrl,
    fundGot: idea.fundGot,
    fundNeed: idea.fundNeed,
    coverPalette: idea.coverPalette,
    cover: context.cover,
    status: ideaStatus(idea),
    interestCount: idea.interestCount,
    eventSlug: context.eventSlug,
    createdAt: idea.createdAt.toISOString(),
  };
}

export const searchTextOf = (title: string, description: string): string =>
  `${title}\n${description}`.toLocaleLowerCase('uk');
