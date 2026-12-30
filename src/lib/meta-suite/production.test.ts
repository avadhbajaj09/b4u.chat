import { describe, expect, it } from 'vitest';
import { readAdMetrics } from './ads';
import { hasWhatsAppOptIn } from './leads';
import { extractLeadFields, extractMetaWebhookEvents } from './social';

describe('production Meta controls', () => {
  it('uses Meta’s aggregate conversion values without double counting', () => {
    expect(readAdMetrics({
      spend: '40', impressions: '1000', clicks: '24',
      actions: [{ action_type: 'lead', value: '5' }, { action_type: 'onsite_conversion.lead_grouped', value: '3' }],
      purchase_roas: [{ action_type: 'omni_purchase', value: '2.5' }, { action_type: 'website_purchase', value: '1.5' }],
    })).toEqual({ spend: 40, impressions: 1000, clicks: 24, leads: 5, roas: 2.5 });
    expect(readAdMetrics({ spend: '40' }).roas).toBeNull();
  });

  it('requires a positive response to the exact WhatsApp consent checkbox', () => {
    expect(hasWhatsAppOptIn([{ checkbox_key: 'whatsapp', is_checked: '1' }], 'whatsapp')).toBe(true);
    expect(hasWhatsAppOptIn([{ checkbox_key: 'whatsapp', is_checked: '' }], 'whatsapp')).toBe(false);
    expect(hasWhatsAppOptIn([{ checkbox_key: 'other', is_checked: true }], 'whatsapp')).toBe(false);
    expect(hasWhatsAppOptIn([{ checkbox_key: 'whatsapp', is_checked: 'false' }], 'whatsapp')).toBe(false);
  });

  it('keeps the lead’s phone distinct from a WhatsApp opt-in answer', () => {
    const fields = extractLeadFields([
      { name: 'phone_number', values: ['+15550100123'] }, { name: 'whatsapp_opt_in', values: ['Yes'] },
    ]);
    expect(fields.phone).toBe('+15550100123');
  });

  it('ignores lead events that claim a different Page and ignores WhatsApp objects', () => {
    expect(extractMetaWebhookEvents({
      object: 'page', entry: [{ id: '111', changes: [{ field: 'leadgen', value: { leadgen_id: '333', page_id: '222' } }] }],
    }).leadEvents).toEqual([]);
    expect(extractMetaWebhookEvents({
      object: 'whatsapp_business_account', entry: [{ id: '111', changes: [{ field: 'leadgen', value: { leadgen_id: '333' } }] }],
    }).leadEvents).toEqual([]);
  });
});
