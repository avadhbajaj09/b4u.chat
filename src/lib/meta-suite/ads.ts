import { calculateAdMetricsSummary } from './social';
import { graph, type GraphList } from './graph';

export const ADS_DATE_PRESETS = ['last_7d', 'last_30d', 'last_90d'] as const;
const insightsFields = 'spend,impressions,clicks,actions,purchase_roas';

type Action = { action_type: string; value: string };
type Insight = {
  spend?: string;
  impressions?: string;
  clicks?: string;
  actions?: Action[];
  purchase_roas?: Action[];
};
export type AdNode = {
  id: string;
  name: string;
  status: string;
  effective_status?: string;
  campaign_id?: string;
  adset_id?: string;
  objective?: string;
  daily_budget?: string;
  lifetime_budget?: string;
  insights?: GraphList<Insight>;
};

function nonnegative(value: string | undefined) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

export function readAdMetrics(row?: Insight) {
  const actions = row?.actions ?? [];
  const leads = ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead']
    .map((type) => actions.find((action) => action.action_type === type))
    .find(Boolean);
  const ratios = row?.purchase_roas ?? [];
  const aggregate = ratios.find((action) => action.action_type === 'omni_purchase' || action.action_type === 'purchase');
  const ratio = aggregate ?? (ratios.length === 1 ? ratios[0] : undefined);
  return {
    spend: nonnegative(row?.spend),
    impressions: nonnegative(row?.impressions),
    clicks: nonnegative(row?.clicks),
    leads: nonnegative(leads?.value),
    roas: ratio && Number.isFinite(Number(ratio.value)) ? nonnegative(ratio.value) : null,
  };
}

export function adRow(node: AdNode) {
  return {
    id: node.id,
    name: node.name,
    status: node.status,
    effectiveStatus: node.effective_status ?? node.status,
    campaignId: node.campaign_id ?? null,
    adSetId: node.adset_id ?? null,
    objective: node.objective ?? null,
    dailyBudgetMinor: node.daily_budget ? nonnegative(node.daily_budget) : null,
    lifetimeBudgetMinor: node.lifetime_budget ? nonnegative(node.lifetime_budget) : null,
    ...readAdMetrics(node.insights?.data?.[0]),
  };
}

export async function loadAdsDashboard(account: { id: string; token: string }, range: string, view: 'campaigns' | 'adsets' | 'ads', after: string) {
  const fields = view === 'campaigns'
    ? 'id,name,status,effective_status,objective,daily_budget,lifetime_budget'
    : view === 'adsets'
      ? 'id,name,status,effective_status,campaign_id,daily_budget,lifetime_budget'
      : 'id,name,status,effective_status,campaign_id,adset_id';
  const [nodes, accountInsights] = await Promise.all([
    graph<GraphList<AdNode>>(`${account.id}/${view}`, account.token, {
      query: {
        fields: `${fields},insights.date_preset(${range}){${insightsFields}}`,
        limit: 25, ...(after ? { after } : {}),
      },
    }),
    graph<GraphList<Insight>>(`${account.id}/insights`, account.token, {
      query: { fields: insightsFields, date_preset: range, level: 'account' },
    }),
  ]);
  const grandTotal = readAdMetrics(accountInsights.data[0]);
  return {
    rows: nodes.data.map(adRow),
    next: nodes.paging?.next ? nodes.paging.cursors?.after ?? null : null,
    summary: {
      ...calculateAdMetricsSummary([{ id: account.id, status: '', name: '', ...grandTotal }]),
      roas: grandTotal.roas,
    },
  };
}
