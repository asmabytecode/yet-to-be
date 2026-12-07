/** Оновлює кеш спільноти одразу після тапу «Хочу відвідати», не чекаючи сервера. */
export function withInterest(data: unknown, ideaId: string, wanted: boolean): unknown {
  if (Array.isArray(data)) return data.map((item) => withInterest(item, ideaId, wanted));
  if (typeof data !== 'object' || data === null) return data;
  if ('pages' in data) return { ...data, pages: withInterest(data.pages, ideaId, wanted) };
  if ('items' in data) return { ...data, items: withInterest(data.items, ideaId, wanted) };
  if ('interestedIdeaIds' in data && Array.isArray(data.interestedIdeaIds)) {
    const others = data.interestedIdeaIds.filter((id) => id !== ideaId);
    return { ...data, interestedIdeaIds: wanted ? others.concat(ideaId) : others };
  }
  if ('id' in data && data.id === ideaId && 'interestCount' in data) {
    const count = Number(data.interestCount) + (wanted ? 1 : -1);
    return { ...data, interestCount: Math.max(0, count) };
  }
  return data;
}
