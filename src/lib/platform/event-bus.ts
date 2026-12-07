export type DomainEventType =
  | 'contact.upserted'
  | 'message.inbound'
  | 'message.outbound'
  | 'broadcast.completed'
  | 'payment.completed'
  | 'flow.executed'
  | 'integration.connected';

export interface DomainEvent<TPayload = Record<string, unknown>> {
  id: string;
  type: DomainEventType;
  accountId: string;
  occurredAt: string;
  idempotencyKey?: string;
  payload: TPayload;
}

export type DomainEventHandler<TPayload = Record<string, unknown>> = (
  event: DomainEvent<TPayload>,
) => Promise<void> | void;

/**
 * Lightweight in-process workspace event bus with idempotency deduplication
 * and isolated subscriber error handling.
 */
export class WorkspaceEventBus {
  private handlers = new Map<DomainEventType, Set<DomainEventHandler>>();
  private seenKeys = new Set<string>();

  subscribe<TPayload = Record<string, unknown>>(
    type: DomainEventType,
    handler: DomainEventHandler<TPayload>,
  ): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    const wrapped = handler as DomainEventHandler;
    set.add(wrapped);
    return () => {
      set?.delete(wrapped);
    };
  }

  async publish<TPayload = Record<string, unknown>>(
    event: DomainEvent<TPayload>,
  ): Promise<{ delivered: number; failed: number; deduplicated: boolean }> {
    if (event.idempotencyKey) {
      const scopedKey = `${event.accountId}:${event.type}:${event.idempotencyKey}`;
      if (this.seenKeys.has(scopedKey)) {
        return { delivered: 0, failed: 0, deduplicated: true };
      }
      this.seenKeys.add(scopedKey);
      if (this.seenKeys.size > 5000) {
        const first = this.seenKeys.values().next().value;
        if (first) this.seenKeys.delete(first);
      }
    }

    const set = this.handlers.get(event.type);
    if (!set || set.size === 0) {
      return { delivered: 0, failed: 0, deduplicated: false };
    }

    let delivered = 0;
    let failed = 0;
    const results = await Promise.allSettled(
      Array.from(set).map(async (handler) => handler(event as DomainEvent)),
    );

    for (const res of results) {
      if (res.status === 'fulfilled') {
        delivered += 1;
      } else {
        failed += 1;
      }
    }

    return { delivered, failed, deduplicated: false };
  }
}

export const workspaceEventBus = new WorkspaceEventBus();
