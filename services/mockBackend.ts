
import { 
  User, UserRole, Agent, Candidate, DistributionBatch, 
  BatchStatus, DeliveryLog, Deal, PipelineStage, CandidateStatus, StageCategory, DistributionConfig, DistributionTiming 
} from '../types';

// --- Seed Data ---

const DEFAULT_STAGES: PipelineStage[] = [
  { id: 'stage-1', name: 'Candidates', order: 1, category: StageCategory.LEAD },
  { id: 'stage-2', name: 'Booked Interview', order: 2, category: StageCategory.BOOKED },
  { id: 'stage-3', name: 'No Show', order: 3, category: StageCategory.BOOKED },
  { id: 'stage-4', name: 'Deliberating', order: 4, category: StageCategory.BOOKED },
  { id: 'stage-5', name: 'Won', order: 5, category: StageCategory.WON },
  { id: 'stage-6', name: 'Lost', order: 6, category: StageCategory.LOST },
];

const SEED_AGENTS: Agent[] = [
  {
    id: 'agent-1',
    fullName: 'Sarah Connor',
    email: 'sarah@example.com',
    timezone: 'America/Los_Angeles',
    active: true,
    emailDeliveryEnabled: true,
    minimumLeadsPerMonth: 50,
    dateOnboarded: '2023-01-15',
    webhookUrl: 'https://webhook.site/test-sarah',
    stageWebhooks: {
      'stage-5': 'https://webhook.site/sarah-won-deal'
    },
    pipelineStages: [...DEFAULT_STAGES]
  },
  {
    id: 'agent-2',
    fullName: 'John Wick',
    email: 'john@example.com',
    timezone: 'America/New_York',
    active: true,
    emailDeliveryEnabled: false,
    minimumLeadsPerMonth: 100,
    dateOnboarded: '2023-02-20',
    pipelineStages: [...DEFAULT_STAGES]
  },
  {
    id: 'agent-3',
    fullName: 'Ellen Ripley',
    email: 'ellen@example.com',
    timezone: 'Europe/London',
    active: true,
    emailDeliveryEnabled: true,
    minimumLeadsPerMonth: 40,
    dateOnboarded: '2023-03-10',
    pipelineStages: [...DEFAULT_STAGES]
  }
];

const SEED_USERS: User[] = [
  { id: 'u-1', email: 'admin@leadmaker.com', fullName: 'Boss Admin', role: UserRole.SUPER_ADMIN },
  { id: 'u-2', email: 'manager@leadmaker.com', fullName: 'Manager Mike', role: UserRole.ADMIN },
  { id: 'u-3', email: 'sarah@example.com', fullName: 'Sarah Connor', role: UserRole.AGENT, agentId: 'agent-1' },
  { id: 'u-4', email: 'john@example.com', fullName: 'John Wick', role: UserRole.AGENT, agentId: 'agent-2' },
];

// --- Backend Class ---

class MockBackendService {
  private agents: Agent[] = [...SEED_AGENTS];
  private users: User[] = [...SEED_USERS];
  private batches: DistributionBatch[] = [];
  private candidates: Candidate[] = []; // Global list of all finalized candidates
  private logs: DeliveryLog[] = [];
  private deals: Deal[] = [];
  // We keep a default template, but stages are now owned by agents
  private defaultStages: PipelineStage[] = [...DEFAULT_STAGES];

  constructor() {
    // Try load from localStorage to persist across reloads for better demo experience
    // Using v5 key for updated config schema
    const stored = localStorage.getItem('leadmaker_db_v5');
    if (stored) {
      try {
        const data = JSON.parse(stored);
        this.agents = data.agents || this.agents;
        this.users = data.users || this.users;
        this.batches = data.batches || this.batches;
        this.candidates = data.candidates || this.candidates;
        this.logs = data.logs || this.logs;
        this.deals = data.deals || this.deals;
        
        // Backfill agents if they don't have pipelineStages (migration support)
        this.agents.forEach(agent => {
            if (!agent.pipelineStages || agent.pipelineStages.length === 0) {
                agent.pipelineStages = [...this.defaultStages];
            }
        });

      } catch (e) {
        console.error("Failed to load local storage", e);
      }
    }
  }

  private persist() {
    const data = {
      agents: this.agents,
      users: this.users,
      batches: this.batches,
      candidates: this.candidates,
      logs: this.logs,
      deals: this.deals,
    };
    localStorage.setItem('leadmaker_db_v5', JSON.stringify(data));
  }

  // --- Auth ---
  async login(email: string): Promise<User | null> {
    return this.users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
  }

  // --- Agents ---
  getAgents() { return [...this.agents]; }
  
  getAgent(id: string) { return this.agents.find(a => a.id === id); }

  saveAgent(agent: Agent) {
    const idx = this.agents.findIndex(a => a.id === agent.id);
    if (idx >= 0) {
      this.agents[idx] = agent;
    } else {
      this.agents.push(agent);
      // Create a user login for them implicitly for this demo
      this.users.push({
        id: `u-${Date.now()}`,
        email: agent.email,
        fullName: agent.fullName,
        role: UserRole.AGENT,
        agentId: agent.id
      });
    }
    this.persist();
  }

  // --- Pipeline ---
  
  // Helper to get default stages for new agents
  getDefaultStages() {
      return [...this.defaultStages];
  }

  // Get stages for a specific agent
  getStages(agentId?: string) { 
    if (agentId) {
        const agent = this.getAgent(agentId);
        if (agent && agent.pipelineStages) {
            return [...agent.pipelineStages].sort((a, b) => a.order - b.order);
        }
    }
    // Fallback to default if no agent specified or agent has no stages
    return [...this.defaultStages].sort((a, b) => a.order - b.order); 
  }

  // --- Candidates & Batches ---
  
  // Check duplicates against the ENTIRE database
  checkDuplicates(candidates: Partial<Candidate>[]): { index: number, reason: string }[] {
    const duplicates: { index: number, reason: string }[] = [];
    const existingEmails = new Set(this.candidates.map(c => c.email.toLowerCase()));
    const existingPhones = new Set(this.candidates.map(c => c.phone.replace(/\D/g, '')));

    candidates.forEach((cand, idx) => {
      if (cand.email && existingEmails.has(cand.email.toLowerCase())) {
        duplicates.push({ index: idx, reason: 'Email match in database' });
      } else if (cand.phone && existingPhones.has(cand.phone.replace(/\D/g, ''))) {
        duplicates.push({ index: idx, reason: 'Phone match in database' });
      }
    });
    return duplicates;
  }

  createBatch(name: string, adminId: string, candidates: Candidate[]): DistributionBatch {
    const batch: DistributionBatch = {
      id: `batch-${Date.now()}`,
      name,
      createdByAdminId: adminId,
      dateCreated: new Date().toISOString(),
      totalCandidates: candidates.length,
      totalDistributed: 0,
      agentsInvolved: [],
      weightingMap: {},
      status: BatchStatus.DRAFT,
      candidates: candidates.map(c => ({...c, distributionBatchId: `batch-${Date.now()}`})) // Assign temporary batch ID linkage
    };
    
    // Note: We don't push candidates to global 'this.candidates' until distribution or explicit finalization.
    // For this app flow, we'll store them in the batch object first.
    this.batches.push(batch);
    this.persist();
    return batch;
  }

  getBatches() { return [...this.batches]; }
  
  getBatch(id: string) { return this.batches.find(b => b.id === id); }

  updateBatch(batch: DistributionBatch) {
    const idx = this.batches.findIndex(b => b.id === batch.id);
    if (idx >= 0) {
      this.batches[idx] = batch;
      this.persist();
    }
  }

  // --- Distribution Logic ---

  async distributeBatch(batchId: string, weighting: Record<string, number>, isTest: boolean, config?: DistributionConfig): Promise<void> {
    const batch = this.batches.find(b => b.id === batchId);
    if (!batch) throw new Error("Batch not found");

    const agentsToUse = Object.keys(weighting).filter(id => weighting[id] > 0);
    batch.agentsInvolved = agentsToUse;
    batch.weightingMap = weighting;
    batch.distributionConfig = config;

    // --- Status Transition Logic ---
    if (isTest) {
        batch.status = BatchStatus.TEST_ONLY;
    } else if (config?.timing === DistributionTiming.SCHEDULED) {
        // If scheduled, status is SCHEDULED regardless of whether drip is enabled for later
        batch.status = BatchStatus.SCHEDULED;
        
        // IN A REAL APP: We would create a cron job here.
        // IN THIS MOCK: We stop execution here so NO leads are sent now.
        // They will sit in "Scheduled" state.
        this.persist();
        return; 
    } else if (config?.drip?.enabled) {
        // Instant start + Drip enabled
        batch.status = BatchStatus.DRIPPING;
    } else {
        // Instant start + No drip (Bulk)
        batch.status = BatchStatus.DISTRIBUTED;
    }

    // Calculate allocations
    const total = batch.candidates.length;
    const allocation: Record<string, number> = {};
    let distributedCount = 0;

    agentsToUse.forEach(agentId => {
      const count = Math.floor(total * (weighting[agentId] / 100));
      allocation[agentId] = count;
      distributedCount += count;
    });

    // Distribute remainder to first agent (simple logic)
    if (distributedCount < total && agentsToUse.length > 0) {
      allocation[agentsToUse[0]] += (total - distributedCount);
    }

    // Assign candidates
    let currentIndex = 0;
    for (const agentId of agentsToUse) {
      const count = allocation[agentId];
      for (let i = 0; i < count; i++) {
        if (currentIndex < batch.candidates.length) {
          const candidate = batch.candidates[currentIndex];
          
          // --- Simulation Logic ---
          // For the mock: 
          // If Instant + Drip: Only distribute the first "batch" (config.drip.leadsPerInterval) immediately to simulate the process starting.
          // If Instant + Bulk: Distribute ALL.
          
          let shouldDistributeNow = true;
          if (!isTest && config?.drip?.enabled && config.timing === DistributionTiming.INSTANT) {
             // Just simulate processing the first N leads for visual feedback
             if (currentIndex >= config.drip.leadsPerInterval) {
                 shouldDistributeNow = false;
             }
          }

          if (shouldDistributeNow) {
              const success = Math.random() > 0.1; // 90% success chance
              const log: DeliveryLog = {
                id: `log-${Date.now()}-${i}`,
                candidateId: candidate.id,
                agentId: agentId,
                batchId: batch.id,
                method: 'Webhook',
                status: success ? 'Success' : 'Failed',
                errorMessage: success ? undefined : 'Timeout waiting for remote server',
                payloadPreview: JSON.stringify({ name: candidate.firstName, email: candidate.email }),
                timestamp: new Date().toISOString()
              };
              this.logs.push(log);

              if (!isTest) {
                candidate.assignedAgentId = agentId;
                candidate.distributionBatchId = batch.id;
                candidate.status = CandidateStatus.NEW;
                
                if (!this.candidates.find(c => c.id === candidate.id)) {
                    this.candidates.push(candidate);
                }

                // Create Deal
                const agentStages = this.getStages(agentId);
                const firstStageId = agentStages.length > 0 ? agentStages[0].id : 'stage-1';
                
                const deal: Deal = {
                  id: `deal-${candidate.id}`,
                  name: `${candidate.firstName} ${candidate.lastName} – ${candidate.jobTitle}`,
                  candidateId: candidate.id,
                  agentId: agentId,
                  pipelineStageId: firstStageId,
                  value: 0,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                  notes: ''
                };
                this.deals.push(deal);
              }
          }
          
          // Even if we don't distribute now (drip queue), we still increment index
          // In a real backend, we would assign the agent ID but perhaps not 'send' the webhook yet
          currentIndex++;
        }
      }
    }

    if (!isTest && config?.timing === DistributionTiming.INSTANT && !config?.drip.enabled) {
      batch.totalDistributed = batch.candidates.length;
    } else if (!isTest && config?.drip.enabled) {
      // partial distribution logic
      batch.totalDistributed = Math.min(batch.candidates.length, config.drip.leadsPerInterval);
    }

    this.persist();
  }

  // --- Agent View ---
  getCandidatesForAgent(agentId: string) {
    return this.candidates.filter(c => c.assignedAgentId === agentId);
  }

  getDealsForAgent(agentId: string) {
    return this.deals.filter(d => d.agentId === agentId);
  }

  updateDealStage(dealId: string, stageId: string) {
    const deal = this.deals.find(d => d.id === dealId);
    if (deal) {
      deal.pipelineStageId = stageId;
      deal.updatedAt = new Date().toISOString();

      // TRIGGER WEBHOOK LOGIC
      const agent = this.getAgent(deal.agentId);
      if (agent && agent.stageWebhooks && agent.stageWebhooks[stageId]) {
        const webhookUrl = agent.stageWebhooks[stageId];
        const stage = agent.pipelineStages.find(s => s.id === stageId);
        
        // Simulate firing stage specific webhook
        console.log(`[MockBackend] Firing Stage Webhook for Agent ${agent.fullName} to ${webhookUrl}`);
        
        const log: DeliveryLog = {
          id: `hook-${Date.now()}`,
          candidateId: deal.candidateId,
          agentId: agent.id,
          batchId: 'stage-change-event',
          method: 'StageWebhook',
          status: 'Success',
          payloadPreview: JSON.stringify({
            event: 'stage_change',
            stage: stage?.name,
            dealId: deal.id,
            candidateId: deal.candidateId,
            timestamp: new Date().toISOString()
          }),
          timestamp: new Date().toISOString()
        };
        this.logs.push(log);
      }

      this.persist();
    }
  }

  // --- Stats ---
  getAllStats() {
    return {
      totalCandidates: this.candidates.length,
      totalDeals: this.deals.length,
      batches: this.batches.length,
      logs: this.logs
    };
  }

  // --- Quality Control Stats ---
  getQualityControlStats(dimension: 'SOURCE' | 'JOB_BOARD', timeFrame: 'MONTH' | 'ALL_TIME') {
    // 1. Determine Timeframe
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    // 2. Filter Deals based on Candidate Upload Date (Cohort analysis usually works best)
    const relevantDeals = this.deals.filter(deal => {
        const candidate = this.candidates.find(c => c.id === deal.candidateId);
        if (!candidate) return false;
        
        if (timeFrame === 'MONTH') {
            const uploadDate = new Date(candidate.dateUploaded);
            return uploadDate >= startOfMonth;
        }
        return true;
    });

    // 3. Group and Aggregate
    const statsMap = new Map<string, {
        name: string,
        total: number,
        booked: number,
        won: number
    }>();

    relevantDeals.forEach(deal => {
        const candidate = this.candidates.find(c => c.id === deal.candidateId);
        if (!candidate) return;

        const agent = this.getAgent(deal.agentId);
        if (!agent) return;

        // Get category of current stage
        const currentStage = agent.pipelineStages.find(s => s.id === deal.pipelineStageId);
        const category = currentStage?.category || StageCategory.OTHER;

        // Key based on dimension
        let key = 'Unknown';
        if (dimension === 'SOURCE') key = candidate.source || 'Unknown';
        if (dimension === 'JOB_BOARD') key = candidate.jobBoard || 'Unknown';

        if (!statsMap.has(key)) {
            statsMap.set(key, { name: key, total: 0, booked: 0, won: 0 });
        }

        const entry = statsMap.get(key)!;
        entry.total += 1;
        if (category === StageCategory.BOOKED || category === StageCategory.WON) entry.booked += 1;
        if (category === StageCategory.WON) entry.won += 1;
    });

    return Array.from(statsMap.values()).sort((a, b) => b.total - a.total);
  }

  // --- Reporting ---
  getAgentReportStats(agentId: string) {
    const agent = this.getAgent(agentId);
    if (!agent) throw new Error("Agent not found");

    const now = new Date();
    const onboardDate = new Date(agent.dateOnboarded);
    let cycleStart = new Date(now.getFullYear(), now.getMonth(), onboardDate.getDate());
    
    // If today's date is before the anniversary day of the current month, the cycle started last month.
    if (now.getDate() < onboardDate.getDate()) {
        cycleStart.setMonth(cycleStart.getMonth() - 1);
    }

    const deals = this.getDealsForAgent(agentId);
    
    // Use the AGENT'S pipeline to determine categories
    const stageMap = new Map(agent.pipelineStages.map(s => [s.id, s.category]));

    // Metrics logic based on Category
    const isBooked = (stageId: string) => {
        const cat = stageMap.get(stageId);
        return cat === StageCategory.BOOKED || cat === StageCategory.WON;
    };
    const isWon = (stageId: string) => {
        const cat = stageMap.get(stageId);
        return cat === StageCategory.WON;
    };

    // Month Stats
    // Filter Candidates by deal creation date for "Leads delivered this month" logic.
    const monthDeals = deals.filter(d => new Date(d.createdAt) >= cycleStart);
    
    // All Time Stats
    const allTimeDeals = deals;

    return {
        agent,
        periodStart: cycleStart.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
        periodEnd: now.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }),
        month: {
            leads: monthDeals.length,
            booked: monthDeals.filter(d => isBooked(d.pipelineStageId)).length,
            won: monthDeals.filter(d => isWon(d.pipelineStageId)).length
        },
        allTime: {
            leads: allTimeDeals.length,
            booked: allTimeDeals.filter(d => isBooked(d.pipelineStageId)).length,
            won: allTimeDeals.filter(d => isWon(d.pipelineStageId)).length
        }
    };
  }
}

export const mockBackend = new MockBackendService();
