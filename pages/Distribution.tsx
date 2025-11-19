
import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { DistributionBatch, Agent, BatchStatus } from '../types';
import { Play, TestTube, RefreshCw, Zap, CheckCircle, AlertCircle } from 'lucide-react';

export const Distribution = () => {
  const [batches, setBatches] = useState<DistributionBatch[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [distributionResult, setDistributionResult] = useState<any>(null);
  
  // Load initial data
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
      try {
        // Only show Drafts
        const allBatches = await api.getBatches(BatchStatus.DRAFT);
        setBatches(allBatches);
        
        const allAgents = await api.getAgents();
        setAgents(allAgents.filter(a => a.active));
      } catch (e) {
          console.error(e);
          alert("Failed to load distribution data.");
      }
  };

  // Initialize weights when agents load
  useEffect(() => {
    if (agents.length > 0) {
      const initialWeights: Record<string, number> = {};
      const equalShare = Math.floor(100 / agents.length);
      agents.forEach(a => initialWeights[a.id] = equalShare);
      // Fix remainder
      const remainder = 100 - (equalShare * agents.length);
      if (remainder > 0) initialWeights[agents[0].id] += remainder;
      
      setWeights(initialWeights);
    }
  }, [agents]);

  const handleWeightChange = (agentId: string, val: string) => {
    const num = parseInt(val) || 0;
    setWeights(prev => ({...prev, [agentId]: num}));
  };

  const totalWeight = Object.values(weights).reduce((a: number, b: number) => a + b, 0);
  const selectedBatch = batches.find(b => b.id === selectedBatchId);

  const handleDistribute = async (isTest: boolean) => {
    if (!selectedBatchId || totalWeight !== 100) return;

    if (!isTest && !confirm(`Are you sure you want to distribute ${selectedBatch?.totalCandidates} leads to ${Object.keys(weights).filter(k=>weights[k]>0).length} agents? This will trigger webhooks immediately.`)) {
        return;
    }

    setLoading(true);
    try {
        await api.distributeBatch(selectedBatchId, weights, isTest);
        setDistributionResult({
            success: true,
            message: isTest ? "Test Webhooks fired successfully." : "Batch distributed and webhooks fired."
        });
        if (!isTest) {
             // Refresh list to remove the now DISTRIBUTED batch from dropdown
             loadData();
             setSelectedBatchId('');
        }
    } catch (e: any) {
        setDistributionResult({
            success: false,
            message: "Distribution Error: " + e.message
        });
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Distribution Engine</h1>

      {distributionResult && (
          <div className={`p-4 rounded-lg border ${distributionResult.success ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-300' : 'bg-red-500/10 border-red-500/50 text-red-300'} flex items-center gap-3`}>
              {distributionResult.success ? <CheckCircle /> : <AlertCircle />}
              <span>{distributionResult.message}</span>
              <button onClick={() => setDistributionResult(null)} className="ml-auto text-sm underline">Dismiss</button>
          </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Settings Column */}
        <div className="lg:col-span-1 space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-4">1. Select Draft Batch</h3>
                <select 
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 text-white text-sm focus:border-indigo-500 outline-none"
                    value={selectedBatchId}
                    onChange={e => setSelectedBatchId(e.target.value)}
                    disabled={loading}
                >
                    <option value="">-- Choose Batch --</option>
                    {batches.map(b => (
                        <option key={b.id} value={b.id}>
                            {b.name} ({b.totalCandidates} leads)
                        </option>
                    ))}
                </select>
                {selectedBatch && (
                    <div className="mt-4 p-4 border rounded text-sm bg-indigo-500/10 border-indigo-500/20 text-indigo-300">
                        <div className="font-bold mb-1">Ready to distribute</div>
                        <div>{selectedBatch.totalCandidates} candidates in batch.</div>
                    </div>
                )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-4">2. Weighting Allocation</h3>
                <div className="space-y-4">
                    {agents.map(agent => (
                        <div key={agent.id} className="flex items-center justify-between">
                            <span className="text-sm text-slate-300 truncate w-32">{agent.fullName}</span>
                            <div className="flex items-center gap-2">
                                <input 
                                    type="number" 
                                    className="w-20 bg-slate-800 border border-slate-700 rounded p-2 text-right text-white text-sm focus:border-indigo-500 outline-none"
                                    value={weights[agent.id] || 0}
                                    onChange={e => handleWeightChange(agent.id, e.target.value)}
                                    disabled={loading}
                                />
                                <span className="text-slate-500">%</span>
                            </div>
                        </div>
                    ))}
                </div>
                <div className="mt-6 pt-4 border-t border-slate-800 flex justify-between items-center">
                    <span className="text-slate-400 font-medium">Total:</span>
                    <span className={`font-bold text-lg ${totalWeight === 100 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {totalWeight}%
                    </span>
                </div>
            </div>

             <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-4">3. Execute</h3>
                <div className="flex flex-col gap-3">
                    <button 
                        disabled={!selectedBatchId || totalWeight !== 100 || loading}
                        onClick={() => handleDistribute(true)}
                        className="flex items-center justify-center gap-2 w-full bg-slate-800 hover:bg-slate-700 text-white py-3 rounded-lg font-medium disabled:opacity-50"
                    >
                        <TestTube size={18} /> Run Test (No Assignment)
                    </button>
                    <button 
                        disabled={!selectedBatchId || totalWeight !== 100 || loading}
                        onClick={() => handleDistribute(false)}
                        className="flex items-center justify-center gap-2 w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-lg font-bold shadow-lg shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? <RefreshCw className="animate-spin" /> : <Zap size={18} />}
                        Start Distribution
                    </button>
                </div>
                <p className="text-xs text-slate-500 mt-4 text-center">
                    Leads will be assigned to agents and webhooks fired immediately.
                </p>
            </div>
        </div>

        {/* Preview Column */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col min-h-[300px]">
             <h3 className="text-lg font-bold text-white mb-6">Distribution Preview</h3>
             
             {!selectedBatchId ? (
                 <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                     <RefreshCw size={48} className="mb-4 opacity-20" />
                     <p>Select a batch to view preview</p>
                 </div>
             ) : (
                 <div className="flex-1">
                     <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                        {agents.map(agent => {
                            const count = selectedBatch ? Math.floor(selectedBatch.totalCandidates * ((weights[agent.id] || 0) / 100)) : 0;
                            return (
                                <div key={agent.id} className="bg-slate-800/50 rounded-lg p-4 border border-slate-700 relative overflow-hidden">
                                    <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>
                                    <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">{agent.fullName}</p>
                                    <p className="text-2xl font-bold text-white">{count} <span className="text-sm font-normal text-slate-500">leads</span></p>
                                </div>
                            );
                        })}
                     </div>
                     
                     <div className="bg-indigo-900/20 border border-indigo-500/30 rounded-lg p-4 mb-6">
                         <h4 className="text-sm font-bold text-indigo-300 mb-2 flex items-center gap-2">
                             <Zap size={16}/>
                             Configuration Summary
                         </h4>
                         <ul className="text-sm text-slate-300 list-disc list-inside space-y-1">
                             <li>
                                 <strong>Batch:</strong> {selectedBatch.name} ({selectedBatch.totalCandidates} candidates)
                             </li>
                             <li>
                                 <strong>Action:</strong> Bulk Assignment & Immediate Webhook Delivery
                             </li>
                         </ul>
                     </div>
                 </div>
             )}
        </div>
      </div>
    </div>
  );
};
