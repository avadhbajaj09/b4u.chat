export type FeatureStatus = 'available' | 'beta' | 'coming_soon' | 'planned';

export type ModuleId =
  | 'connect'
  | 'inbox'
  | 'ai'
  | 'automation'
  | 'commerce'
  | 'payments'
  | 'crm'
  | 'campaigns'
  | 'analytics'
  | 'booking'
  | 'growth-tools'
  | 'integrations'
  | 'developers'
  | 'enterprise';

export interface ProductModule {
  id: ModuleId;
  slug: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  status: FeatureStatus;
  publicHref: string;
  dashboardHref: string;
  category: 'Core' | 'Automation & AI' | 'Commerce & Revenue' | 'Platform';
  highlights: string[];
}

export interface ProductFeature {
  id: string;
  moduleId: ModuleId;
  name: string;
  description: string;
  status: FeatureStatus;
  industries: string[];
  integrations: string[];
  useCase: string;
  docsHref: string;
  dashboardHref?: string;
  image?: { src: string; alt: string };
}

export type IntegrationCategory =
  | 'Website & E-commerce'
  | 'Payments'
  | 'Google Ecosystem'
  | 'AI & Dev Tools'
  | 'Developer Platforms'
  | 'Automation & CRM'
  | 'Marketing & Messaging';

export interface IntegrationEntry {
  slug: string;
  name: string;
  category: IntegrationCategory;
  status: FeatureStatus;
  authMethod: 'OAuth 2.0' | 'API Key' | 'Webhook' | 'MCP' | 'Native Plugin' | 'SDK';
  summary: string;
  description: string;
  capabilities: string[];
  setupSteps: string[];
  docsHref: string;
  dashboardHref?: string;
}

export interface IndustrySolution {
  slug: string;
  name: string;
  headline: string;
  summary: string;
  problems: string[];
  features: string[];
  workflows: { title: string; trigger: string; outcome: string }[];
  integrations: string[];
  benefits: string[];
}
