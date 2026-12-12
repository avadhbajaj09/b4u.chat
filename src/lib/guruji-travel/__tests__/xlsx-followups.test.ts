import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  extractTravellersFromText,
  formatRouteWithAirports,
  resolveAirport,
} from '../airports';
import { createInitialTravelSession } from '../ai-engine';
import { buildDefaultServiceModuleFlags } from '../catalog';
import {
  FOLLOWUPS_XLSX_HEADERS,
  LEADS_XLSX_HEADERS,
  buildDefaultFollowupMessage,
  buildGurujiTravelWorkbook,
} from '../followups';
import {
  extractTravelRequirementDeterministic,
  processGurujiSalesLeadTurn,
} from '../lead-engine';
import { parseXlsxWorkbook } from '../xlsx';
import type { TravelWorkspaceConfig } from '../types';

describe('Guruji Travel IATA airport codes, XLSX sync & follow-ups', () => {
  it('resolves Canadian, Indian & multilingual cities to IATA airport codes', () => {
    expect(resolveAirport('Toronto')).toEqual({ city: 'Toronto', code: 'YYZ' });
    expect(resolveAirport('Brampton')).toEqual({ city: 'Toronto', code: 'YYZ' });
    expect(resolveAirport('New Delhi')).toEqual({ city: 'Delhi', code: 'DEL' });
    expect(resolveAirport('अमृतसर')).toEqual({ city: 'Amritsar', code: 'ATQ' });
    expect(resolveAirport('Vancouver (YVR)')).toEqual({ city: 'Vancouver', code: 'YVR' });
    expect(
      formatRouteWithAirports({ origin: 'Toronto', destination: 'Amritsar' }),
    ).toBe('Toronto (YYZ) → Amritsar (ATQ)');
  });

  it('extracts airport codes and traveller counts during lead qualification', () => {
    const { actionable, requirement } = extractTravelRequirementDeterministic({
      text: 'Mujhe Toronto se Amritsar ki flight chahiye January mein for 2 adults',
    });
    expect(actionable).toBe(true);
    expect(requirement.origin).toBe('Toronto');
    expect(requirement.origin_airport_code).toBe('YYZ');
    expect(requirement.destination).toBe('Amritsar');
    expect(requirement.destination_airport_code).toBe('ATQ');
    expect(requirement.travellers).toBe('2');
    expect(extractTravellersFromText('3 tickets chahidi hai')).toBe('3');
  });

  it('builds Romanized Hinglish and Roman Punjabi follow-up text messages', () => {
    const paMsg = buildDefaultFollowupMessage({
      customerName: 'Harpreet',
      language: 'pa',
      routeLabel: 'Toronto (YYZ) → Amritsar (ATQ)',
      travelPeriod: 'January',
    });
    expect(paMsg).toContain('Sat Sri Akal Harpreet ji');
    expect(paMsg).toContain('Tusi kiven ho');
    expect(paMsg).toContain('Toronto (YYZ) → Amritsar (ATQ)');

    const hiMsg = buildDefaultFollowupMessage({
      customerName: 'Rahul',
      language: 'hi',
      routeLabel: 'Toronto (YYZ) → Delhi (DEL)',
    });
    expect(hiMsg).toContain('Namaste Rahul ji');
    expect(hiMsg).toContain('Aap kaise hain');
  });

  it('generates and round-trip parses a 2-sheet .xlsx workbook (Leads Summary + Follow-ups)', () => {
    const buf = buildGurujiTravelWorkbook({
      leads: [
        {
          id: 'lead-1',
          lead_code: 'GT-1001',
          customer_name: 'Harpreet Singh',
          customer_phone: '16475551234',
          language: 'roman_pa',
          service_type: 'flight_ticket',
          lifecycle_stage: 'AWAITING_QUOTATION',
          origin_airport_code: 'YYZ',
          destination_airport_code: 'ATQ',
          travellers: '2',
          ai_summary: 'Flight from Toronto to Amritsar in January for 2 adults',
          extracted_requirement: {
            origin: 'Toronto',
            destination: 'Amritsar',
            travel_period: 'January',
          },
          created_at: '2026-12-12T18:00:00Z',
        },
      ],
      followups: [
        {
          id: 'fu-1',
          lead_code: 'GT-1001',
          customer_name: 'Harpreet Singh',
          customer_phone: '16475551234',
          language: 'roman_pa',
          route_label: 'Toronto (YYZ) → Amritsar (ATQ)',
          status: 'pending',
          scheduled_for: '2026-12-12T21:00:00Z',
          followup_message: 'Sat Sri Akal Harpreet ji! Tusi kiven ho?',
          owner_notified: true,
          sent_at: '',
          updated_at: '2026-12-12T18:00:00Z',
        },
      ],
    });

    // ZIP PK\x03\x04 magic header
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);

    const parsed = parseXlsxWorkbook(buf);
    expect(parsed).toHaveLength(2);
    expect(parsed[0].name).toBe('Leads Summary');
    expect(parsed[0].headers).toEqual([...LEADS_XLSX_HEADERS]);
    expect(parsed[0].rows[0]['Lead ID']).toBe('GT-1001');
    expect(parsed[0].rows[0]['Origin City']).toBe('Toronto');
    expect(parsed[0].rows[0]['Origin Airport Code']).toBe('YYZ');
    expect(parsed[0].rows[0]['Destination City']).toBe('Amritsar');
    expect(parsed[0].rows[0]['Destination Airport Code']).toBe('ATQ');
    expect(parsed[0].rows[0]['Travellers']).toBe('2');

    expect(parsed[1].name).toBe('Follow-ups');
    expect(parsed[1].headers).toEqual([...FOLLOWUPS_XLSX_HEADERS]);
    expect(parsed[1].rows[0]['Follow-up ID']).toBe('fu-1');
    expect(parsed[1].rows[0]['Owner Notified']).toBe('Yes');
    expect(parsed[1].rows[0]['Follow-up Message']).toBe('Sat Sri Akal Harpreet ji! Tusi kiven ho?');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generates conversational AI replies across multi-turn chats and preserves captured route', async () => {
    const ws: TravelWorkspaceConfig = {
      accountId: 'acc-guruji-avadh',
      brandName: 'Guruji Travel',
      websiteUrl: 'https://www.gurujitravel.ca/',
      ownerEmail: 'avadhbajaj02@gmail.com',
      whatsappNumber: '+917282316090',
      defaultCurrency: 'CAD',
      defaultTimezone: 'America/Toronto',
      enabled: true,
      demoMode: false,
      leadCaptureOnly: true,
      phase2QuotingEnabled: false,
      voiceRepliesEnabled: false,
      supportedLanguages: ['en', 'hi', 'pa', 'hinglish', 'roman_pa'],
      serviceModules: buildDefaultServiceModuleFlags(),
      retentionDays: 365,
      caslConsentRequired: true,
    };

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    'Ji bilkul! Humne aapki Toronto (YYZ) se Amritsar (ATQ) January flight ki requirement note kar li hai. Hamari team best options check karke jaldi update karegi.',
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    'Aapka baggage allowance airline ke hisaab se alag hota hai ji—hamari team Toronto (YYZ) se Amritsar (ATQ) ke quote ke saath exact baggage details bhi share kar degi.',
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const turn1 = await processGurujiSalesLeadTurn({
      workspace: ws,
      session: createInitialTravelSession({
        accountId: ws.accountId,
        contactId: 'c-conv',
        conversationId: 'conv-multi',
      }),
      inboundText: 'Mujhe Toronto se Amritsar ki flight chahiye January mein',
      sarvamApiKey: '',
      openAiApiKey: 'test-openai-key',
    });

    expect(turn1.handled).toBe(true);
    expect(turn1.replyText).toContain('Toronto (YYZ) se Amritsar (ATQ)');
    expect(turn1.state.chatHistory).toHaveLength(2);

    const turn2 = await processGurujiSalesLeadTurn({
      workspace: ws,
      session: turn1.state,
      inboundText: 'Kitna baggage allowed hoga?',
      sarvamApiKey: '',
      openAiApiKey: 'test-openai-key',
    });

    expect(turn2.handled).toBe(true);
    expect(turn2.replyText).not.toBe(turn1.replyText);
    expect(turn2.replyText).toContain('baggage');
    expect(turn2.requirement.origin).toBe('Toronto');
    expect(turn2.requirement.destination).toBe('Amritsar');
    expect(turn2.state.chatHistory).toHaveLength(4);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
