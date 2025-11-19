
import { supabase } from './supabase';
import { 
  Agent, Candidate, DistributionBatch, BatchStatus, Deal, 
  UserRole, CandidateStatus, StageCategory 
} from '../types';

// Helper to map snake_case DB fields to camelCase types
const mapAgent = (row: any): Agent => ({
  id: row.id,
  fullName: row.full_name,
  email: row.email,
  timezone: row.timezone,
  webhookUrl: row.webhook_url,
  webhookAuthHeader: row.webhook_auth_header,
  stageWebhooks: row.stage_webhooks,
  pipelineStages: row.pipeline_stages || [],
  emailDeliveryEnabled: row.email_delivery_enabled,
  active: row.active,
  dateOnboarded: row.date_onboarded,
  minimumLeadsPerMonth: row.minimum_leads_per_month,
  notes: row.notes,
  created_at: row.created_at
});

const mapCandidate = (row: any): Candidate => ({
  id: row.id,
  firstName: row.first_name,
  lastName: row.last_name,
  email: row.email,
  phone: row.phone,
  advertiserAlias: row.advertiser_alias,
  jobTitle: row.job_title,
  jobBoard: row.job_board,
  source: row.source,
  dateUploaded: row.date_uploaded,
  assignedAgentId: row.assigned_agent_id,
  distributionBatchId: row.distribution_batch_id,
  status: row.status,
  notes: row.notes
});

const mapBatch = (row: any): DistributionBatch => ({
  id: row.id,
  name: row.name,
  createdByAdminId: row.created_by_admin_id,
  dateCreated: row.created_at,
  totalCandidates: row.total_candidates,
  totalDistributed: row.total_distributed,
  status: row.status,
  candidates: [] // Loaded separately if needed
});

const mapDeal = (row: any): Deal => ({
  id: row.id,
  name: row.name,
  candidateId: row.candidate_id,
  agentId: row.agent_id,
  pipelineStageId: row.pipeline_stage_id,
  value: row.value,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  notes: row.notes
});

export const api = {
  // --- Auth / Users ---
  async getUserRole(userId: string): Promise<{ role: UserRole, fullName: string }> {
    console.log('Fetching user role for:', userId);
    
    const { data, error } = await supabase
      .from('user_roles')
      .select('role, full_name')
      .eq('user_id', userId)
      .single();
    
    if (error) {
      console.error('getUserRole error:', error.message, error.details, error.hint);
      throw error;
    }

    if (!data) {
      console.error('No user_roles record found for userId:', userId);
      throw new Error('User role not found in database');
    }

    console.log('getUserRole query result:', data);

    const role = (data.role === 'SUPER_ADMIN') ? UserRole.SUPER_ADMIN : UserRole.ADMIN;
    const fullName = data.full_name || 'Admin User';

    return { role, fullName };
  },

  // --- Agents ---
  async getAgents(): Promise<Agent[]> {
    const { data, error } = await supabase.from('agents').select('*').order('full_name');
    if (error) throw error;
    return data.map(mapAgent);
  },

  async getAgent(id: string): Promise<Agent | null> {
    const { data, error } = await supabase.from('agents').select('*').eq('id', id).single();
    if (error) return null;
    return mapAgent(data);
  },

  async saveAgent(agent: Partial<Agent>): Promise<void> {
    const payload = {
      full_name: agent.fullName,
      email: agent.email,
      timezone: agent.timezone,
      webhook_url: agent.webhookUrl,
      webhook_auth_header: agent.webhookAuthHeader,
      stage_webhooks: agent.stageWebhooks,
      pipeline_stages: agent.pipelineStages,
      email_delivery_enabled: agent.emailDeliveryEnabled,
      active: agent.active,
      date_onboarded: agent.dateOnboarded,
      minimum_leads_per_month: agent.minimumLeadsPerMonth,
      notes: agent.notes
    };

    if (agent.id && !agent.id.startsWith('agent-')) { // Update existing
      const { error } = await supabase.from('agents').update(payload).eq('id', agent.id);
      if (error) throw error;
    } else { // Create new
      const { error } = await supabase.from('agents').insert(payload);
      if (error) throw error;
    }
  },

  async deleteAgent(id: string): Promise<void> {
      const { error } = await supabase.from('agents').delete().eq('id', id);
      if (error) throw error;
  },

  // --- Batches & Candidates ---
  async checkDuplicates(candidates: Partial<Candidate>[]): Promise<{ index: number, reason: string }[]> {
    const emails = candidates.map(c => c.email || '').filter(e => e);
    const phones = candidates.map(c => c.phone || '').filter(p => p);
    
    if (emails.length === 0 && phones.length === 0) return [];

    const { data: emailMatches } = await supabase
        .from('candidates')
        .select('email')
        .in('email', emails);
    
    const { data: phoneMatches } = await supabase
        .from('candidates')
        .select('phone')
        .in('phone', phones);

    const existingEmails = new Set(emailMatches?.map((r: any) => r.email.toLowerCase()));
    const existingPhones = new Set(phoneMatches?.map((r: any) => r.phone));

    const duplicates: { index: number, reason: string }[] = [];
    candidates.forEach((c, idx) => {
        if (c.email && existingEmails.has(c.email.toLowerCase())) {
            duplicates.push({ index: idx, reason: 'Email in database' });
        } else if (c.phone && existingPhones.has(c.phone)) {
             duplicates.push({ index: idx, reason: 'Phone in database' });
        }
    });
    
    return duplicates;
  },

  async createBatch(name: string, adminId: string, candidates: Candidate[]): Promise<string> {
    // 1. Create Batch
    const { data: batch, error: batchError } = await supabase
        .from('batches')
        .insert({
            name,
            created_by_admin_id: adminId,
            total_candidates: candidates.length,
            status: BatchStatus.DRAFT
        })
        .select('id')
        .single();

    if (batchError) throw batchError;

    // 2. Insert Candidates
    const rows = candidates.map(c => ({
        first_name: c.firstName,
        last_name: c.lastName,
        email: c.email,
        phone: c.phone,
        advertiser_alias: c.advertiserAlias,
        job_title: c.jobTitle,
        job_board: c.jobBoard,
        source: c.source,
        status: CandidateStatus.NEW,
        distribution_batch_id: batch.id,
        date_uploaded: new Date().toISOString()
    }));

    const { error: candError } = await supabase.from('candidates').insert(rows);
    if (candError) throw candError;

    return batch.id;
  },

  async getBatches(status?: BatchStatus): Promise<DistributionBatch[]> {
    let query = supabase.from('batches').select('*').order('created_at', { ascending: false });
    if (status) {
        query = query.eq('status', status);
    }
    const { data, error } = await query;
    if (error) throw error;
    return data.map(mapBatch);
  },

  async getBatchDetails(batchId: string): Promise<DistributionBatch | null> {
      const { data: batch, error } = await supabase.from('batches').select('*').eq('id', batchId).single();
      if (error) return null;

      const { data: candidates } = await supabase.from('candidates').select('*').eq('distribution_batch_id', batchId);
      
      const mappedBatch = mapBatch(batch);
      mappedBatch.candidates = candidates?.map(mapCandidate) || [];
      return mappedBatch;
  },

  // --- Distribution Logic ---
  async distributeBatch(batchId: string, weighting: Record<string, number>, isTest: boolean): Promise<void> {
    // 1. Fetch Batch and Unassigned Candidates
    const { data: batch } = await supabase.from('batches').select('*').eq('id', batchId).single();
    if (!batch) throw new Error("Batch not found");

    const { data: candidates } = await supabase
        .from('candidates')
        .select('*')
        .eq('distribution_batch_id', batchId)
        .is('assigned_agent_id', null); // Only unassigned

    if (!candidates || candidates.length === 0) return;

    // 2. Calculate Allocation
    const agentsToUse = Object.keys(weighting).filter(id => weighting[id] > 0);
    const total = candidates.length;
    const allocation: Record<string, number> = {};
    let assignedCount = 0;

    agentsToUse.forEach(agentId => {
        const count = Math.floor(total * (weighting[agentId] / 100));
        allocation[agentId] = count;
        assignedCount += count;
    });
    // Remainder to first agent
    if (assignedCount < total && agentsToUse.length > 0) {
        allocation[agentsToUse[0]] += (total - assignedCount);
    }

    // 3. Assign Logic & Webhook Firing
    if (isTest) {
        await supabase.from('delivery_logs').insert({
            batch_id: batchId,
            method: 'Webhook-Test',
            status: 'Success',
            payload_preview: JSON.stringify({ message: "Test run successful", allocation }),
            agent_id: agentsToUse[0] // dummy
        });
        return;
    }

    let successCount = 0;
    let currentIndex = 0;

    for (const agentId of agentsToUse) {
        const count = allocation[agentId];
        if (count === 0) continue;

        const agentCandidates = candidates.slice(currentIndex, currentIndex + count);
        currentIndex += count;

        if (agentCandidates.length === 0) continue;

        const candidateIds = agentCandidates.map((c: any) => c.id);

        // A. Update DB Assignments
        await supabase
            .from('candidates')
            .update({ 
                assigned_agent_id: agentId,
                status: CandidateStatus.NEW
            })
            .in('id', candidateIds);
        
        // B. Auto-Create Deals (Tracking purposes only, updated via external webhooks later)
        const agent = await this.getAgent(agentId);
        const firstStageId = agent?.pipelineStages?.[0]?.id || 'default';
        
        const dealRows = agentCandidates.map((c: any) => ({
            name: `${c.first_name} ${c.last_name}`,
            candidate_id: c.id,
            agent_id: agentId,
            pipeline_stage_id: firstStageId,
            value: 0
        }));
        await supabase.from('deals').insert(dealRows);

        // C. Send Webhook
        let deliveryStatus: 'Success' | 'Failed' = 'Success';
        let errorMsg = '';
        
        if (agent?.webhookUrl) {
            try {
                const payload = agentCandidates.map((c: any) => ({
                    first_name: c.first_name,
                    last_name: c.last_name,
                    email: c.email,
                    phone: c.phone,
                    job_title: c.job_title,
                    job_board: c.job_board,
                    source: c.source,
                    advertiser_alias: c.advertiser_alias
                }));

                const headers: HeadersInit = { 'Content-Type': 'application/json' };
                if (agent.webhookAuthHeader) {
                    headers['Authorization'] = agent.webhookAuthHeader;
                }

                const response = await fetch(agent.webhookUrl, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(payload),
                    signal: AbortSignal.timeout(30000) // 30s timeout
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

            } catch (err: any) {
                deliveryStatus = 'Failed';
                errorMsg = err.message;
            }
        } else {
            deliveryStatus = 'Failed';
            errorMsg = 'No webhook URL configured';
        }

        if (deliveryStatus === 'Success') successCount += agentCandidates.length;

        // D. Log
        await supabase.from('delivery_logs').insert({
            batch_id: batchId,
            agent_id: agentId,
            candidate_id: candidateIds[0], 
            method: 'Webhook',
            status: deliveryStatus,
            error_message: errorMsg,
            payload_preview: `Sent ${agentCandidates.length} leads.`
        });
    }

    // 4. Update Batch Status
    await supabase
        .from('batches')
        .update({ 
            status: BatchStatus.DISTRIBUTED,
            total_distributed: successCount
        })
        .eq('id', batchId);
  },

  async getCandidatesForAgent(agentId: string): Promise<Candidate[]> {
      const { data } = await supabase
        .from('candidates')
        .select('*')
        .eq('assigned_agent_id', agentId)
        .order('date_uploaded', { ascending: false });
      return data?.map(mapCandidate) || [];
  },

  async getDealsForAgent(agentId: string): Promise<Deal[]> {
      const { data } = await supabase.from('deals').select('*').eq('agent_id', agentId);
      return data?.map(mapDeal) || [];
  },

  async updateDealStage(dealId: string, stageId: string): Promise<void> {
      await supabase
        .from('deals')
        .update({ pipeline_stage_id: stageId, updated_at: new Date().toISOString() })
        .eq('id', dealId);
  },

  // --- Stats & Quality ---
  async getDashboardStats() {
      const { count: candidates } = await supabase.from('candidates').select('*', { count: 'exact', head: true });
      const { count: batches } = await supabase.from('batches').select('*', { count: 'exact', head: true });
      const { count: agents } = await supabase.from('agents').select('*', { count: 'exact', head: true }).eq('active', true);
      
      const { data: logs } = await supabase.from('delivery_logs').select('*').order('created_at', { ascending: false }).limit(10);

      return {
          totalCandidates: candidates || 0,
          batches: batches || 0,
          activeAgents: agents || 0,
          recentLogs: logs || []
      };
  },

  async getQualityStats(dimension: 'source' | 'job_board', timeFrame: 'MONTH' | 'ALL_TIME') {
      let query = supabase
        .from('deals')
        .select(`
            pipeline_stage_id,
            agent_id,
            candidates!inner (
                source,
                job_board,
                date_uploaded
            )
        `);
      
      if (timeFrame === 'MONTH') {
          const startOfMonth = new Date();
          startOfMonth.setDate(1);
          query = query.gte('candidates.date_uploaded', startOfMonth.toISOString());
      }

      const { data, error } = await query;
      if (error) return [];

      const agents = await this.getAgents();
      const agentMap = new Map<string, Agent>(agents.map(a => [a.id, a]));

      const statsMap = new Map<string, { name: string, total: number, booked: number, won: number }>();

      data.forEach((deal: any) => {
          const cand = deal.candidates;
          const key = dimension === 'source' ? cand.source : cand.job_board;
          const safeKey = key || 'Unknown';

          if (!statsMap.has(safeKey)) {
              statsMap.set(safeKey, { name: safeKey, total: 0, booked: 0, won: 0 });
          }
          const stat = statsMap.get(safeKey)!;
          stat.total++;

          const agent = agentMap.get(deal.agent_id);
          if (agent) {
              const stage = agent.pipelineStages.find(s => s.id === deal.pipeline_stage_id);
              if (stage) {
                  if (stage.category === StageCategory.BOOKED || stage.category === StageCategory.WON) stat.booked++;
                  if (stage.category === StageCategory.WON) stat.won++;
              }
          }
      });

      return Array.from(statsMap.values()).sort((a, b) => b.total - a.total);
  }
};
