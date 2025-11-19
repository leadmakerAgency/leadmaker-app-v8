
export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  AGENT = 'AGENT'
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  agentId?: string;
}

export enum StageCategory {
  LEAD = 'LEAD',
  BOOKED = 'BOOKED',
  WON = 'WON',
  LOST = 'LOST',
  OTHER = 'OTHER'
}

export interface PipelineStage {
  id: string;
  name: string;
  order: number;
  category: StageCategory;
}

export interface Agent {
  id: string;
  fullName: string; // Mapped to full_name
  email: string;
  timezone: string;
  webhookUrl?: string; // Mapped to webhook_url
  webhookAuthHeader?: string; // Mapped to webhook_auth_header
  stageWebhooks?: Record<string, string>; // Mapped to stage_webhooks (JSONB)
  pipelineStages: PipelineStage[]; // Mapped to pipeline_stages (JSONB)
  emailDeliveryEnabled: boolean; // Mapped to email_delivery_enabled
  active: boolean;
  dateOnboarded: string; // Mapped to date_onboarded
  minimumLeadsPerMonth: number; // Mapped to minimum_leads_per_month
  notes?: string;
  created_at?: string;
}

export enum CandidateStatus {
  NEW = 'New',
  IN_PROGRESS = 'In Progress',
  CLOSED = 'Closed',
  NOT_SUITABLE = 'Not Suitable'
}

export interface Candidate {
  id: string;
  firstName: string; // first_name
  lastName: string; // last_name
  email: string;
  phone: string;
  advertiserAlias: string; // advertiser_alias
  jobTitle: string; // job_title
  jobBoard: string; // job_board
  source?: string;
  dateUploaded: string; // date_uploaded
  assignedAgentId?: string; // assigned_agent_id
  distributionBatchId?: string; // distribution_batch_id
  status: CandidateStatus;
  notes?: string;
}

export enum BatchStatus {
  DRAFT = 'Draft',
  DISTRIBUTED = 'Distributed',
  TEST_ONLY = 'TestOnly',
  SCHEDULED = 'Scheduled',
  DRIPPING = 'Dripping'
}

export enum DistributionTiming {
  INSTANT = 'INSTANT',
  SCHEDULED = 'SCHEDULED'
}

export interface DistributionConfig {
  timing: DistributionTiming;
  drip: {
    enabled: boolean;
    leadsPerInterval: number;
    intervalMinutes: number;
  };
}

export interface DistributionBatch {
  id: string;
  name: string;
  createdByAdminId: string; // created_by_admin_id
  dateCreated: string; // created_at
  totalCandidates: number; // total_candidates
  totalDistributed: number; // total_distributed
  status: BatchStatus;
  // candidates are now fetched via join/relation, not stored in object directly usually
  candidates?: Candidate[]; 
  agentsInvolved?: string[];
  weightingMap?: Record<string, number>;
  distributionConfig?: DistributionConfig;
}

export interface DeliveryLog {
  id: string;
  candidateId: string; // candidate_id
  agentId: string; // agent_id
  batchId: string; // batch_id
  method: 'Webhook' | 'Email' | 'StageWebhook' | 'Webhook-Test';
  status: 'Success' | 'Failed';
  errorMessage?: string; // error_message
  payloadPreview?: string;
  timestamp: string; // created_at
}

export interface Deal {
  id: string;
  name: string;
  candidateId: string; // candidate_id
  agentId: string; // agent_id
  pipelineStageId: string; // pipeline_stage_id
  value: number;
  createdAt: string; // created_at
  updatedAt: string; // updated_at
  notes: string;
}