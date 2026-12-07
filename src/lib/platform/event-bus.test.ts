import { describe, expect, it, vi } from 'vitest';
import { WorkspaceEventBus } from './event-bus';
import { getModuleEntitlement } from './entitlements';

describe('WorkspaceEventBus', () => {
  it('delivers events to subscribers and deduplicates by idempotencyKey', async () => {
    const bus = new WorkspaceEventBus();
    const received: string[] = [];

    bus.subscribe('message.inbound', (evt) => {
      received.push(evt.id);
    });

    const first = await bus.publish({
      id: 'evt-1',
      type: 'message.inbound',
      accountId: 'acc-1',
      occurredAt: new Date().toISOString(),
      idempotencyKey: 'wamid-123',
      payload: { text: 'hello' },
    });

    const second = await bus.publish({
      id: 'evt-2',
      type: 'message.inbound',
      accountId: 'acc-1',
      occurredAt: new Date().toISOString(),
      idempotencyKey: 'wamid-123',
      payload: { text: 'hello' },
    });

    expect(first).toEqual({ delivered: 1, failed: 0, deduplicated: false });
    expect(second).toEqual({ delivered: 0, failed: 0, deduplicated: true });
    expect(received).toEqual(['evt-1']);
  });

  it('isolates failing handlers from healthy subscribers', async () => {
    const bus = new WorkspaceEventBus();
    const healthy = vi.fn();

    bus.subscribe('payment.completed', () => {
      throw new Error('downstream error');
    });
    bus.subscribe('payment.completed', healthy);

    const result = await bus.publish({
      id: 'evt-3',
      type: 'payment.completed',
      accountId: 'acc-1',
      occurredAt: new Date().toISOString(),
      payload: { amount: 999 },
    });

    expect(result).toEqual({ delivered: 1, failed: 1, deduplicated: false });
    expect(healthy).toHaveBeenCalledOnce();
  });
});

describe('getModuleEntitlement', () => {
  it('enables available modules and gates configuration by admin/owner role', () => {
    expect(getModuleEntitlement('connect', 'owner')).toEqual({
      moduleId: 'connect',
      status: 'available',
      enabledForWorkspace: true,
      canConfigure: true,
    });

    expect(getModuleEntitlement('connect', 'agent')).toEqual({
      moduleId: 'connect',
      status: 'available',
      enabledForWorkspace: true,
      canConfigure: false,
    });

    expect(getModuleEntitlement('payments', 'owner', false).enabledForWorkspace).toBe(false);
    expect(getModuleEntitlement('payments', 'owner', true).enabledForWorkspace).toBe(true);
    expect(getModuleEntitlement('booking', 'owner', true).enabledForWorkspace).toBe(false);
  });
});
