import { Injectable, Logger } from '@nestjs/common';

export interface DomainEventMap {
  'user.blocked': { userId: string; actorId: string };
  'user.unblocked': { userId: string; actorId: string };
  'role.changed': { roleId: string; actorId: string };
  'event.published': { eventId: string; actorId: string };
}

export type DomainEventName = keyof DomainEventMap;
type Handler<K extends DomainEventName> = (payload: DomainEventMap[K]) => Promise<void> | void;
type AnyHandler = (payload: unknown) => Promise<void> | void;

@Injectable()
export class DomainEventBus {
  private readonly logger = new Logger(DomainEventBus.name);
  private readonly handlers = new Map<DomainEventName, AnyHandler[]>();

  subscribe<K extends DomainEventName>(name: K, handler: Handler<K>): () => void {
    const list = this.handlers.get(name) ?? [];
    const entry = handler as unknown as AnyHandler;
    list.push(entry);
    this.handlers.set(name, list);
    return () => {
      const current = this.handlers.get(name) ?? [];
      this.handlers.set(
        name,
        current.filter((item) => item !== entry),
      );
    };
  }

  async publish<K extends DomainEventName>(name: K, payload: DomainEventMap[K]): Promise<void> {
    const list = this.handlers.get(name) ?? [];
    for (const handler of list) {
      try {
        await handler(payload);
      } catch (error) {
        this.logger.error(`Handler for "${name}" failed`);
        throw error;
      }
    }
  }
}
