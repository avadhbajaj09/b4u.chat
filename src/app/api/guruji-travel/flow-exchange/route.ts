import { NextResponse } from 'next/server';
import {
  buildMetaWhatsAppFlowJson,
  handleFlowDataExchange,
  type GurujiFlowKind,
} from '@/lib/guruji-travel/meta-flows';

const VALID_KINDS: readonly GurujiFlowKind[] = [
  'flight_booking',
  'hotel_car_stay',
  'visa_checklist',
  'insurance_quote',
  'manage_booking',
];

/**
 * GET /api/guruji-travel/flow-exchange?kind=flight_booking
 * Returns valid Meta WhatsApp Flow JSON (schema 6.0 / Data API 3.0).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const kindParam = (searchParams.get('kind') || 'flight_booking') as GurujiFlowKind;

  if (!VALID_KINDS.includes(kindParam)) {
    return NextResponse.json({ error: `Unsupported flow kind "${kindParam}".` }, { status: 400 });
  }

  return NextResponse.json({
    kind: kindParam,
    flowJson: buildMetaWhatsAppFlowJson(kindParam),
  });
}

/**
 * POST /api/guruji-travel/flow-exchange
 * Meta WhatsApp Flows Data Exchange callback endpoint.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { action?: string; screen?: string; data?: Record<string, unknown> }
    | null;

  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const result = handleFlowDataExchange(body);
  return NextResponse.json(result);
}
