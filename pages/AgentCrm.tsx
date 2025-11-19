
import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Candidate, Deal, PipelineStage, User } from '../types';
import { Search, Filter, MoreVertical, Calendar, Loader } from 'lucide-react';

interface AgentCrmProps {
  user: User;
}

export const AgentCrm: React.FC<AgentCrmProps> = ({ user }) => {
  const [activeTab, setActiveTab] = useState<'PIPELINE' | 'LIST'>('PIPELINE');
  const [deals, setDeals] = useState<Deal[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [user.agentId]);

  const loadData = async () => {
      if (!user.agentId) return;
      setLoading(true);
      try {
        const [agentData, dealsData, candidatesData] = await Promise.all([
            api.getAgent(user.agentId),
            api.getDealsForAgent(user.agentId),
            api.getCandidatesForAgent(user.agentId)
        ]);

        if (agentData) setStages(agentData.pipelineStages || []);
        setDeals(dealsData);
        setCandidates(candidatesData);
      } catch (e) {
          console.error(e);
      } finally {
          setLoading(false);
      }
  };

  const onDragStart = (e: React.DragEvent, dealId: string) => {
    setDraggedDealId(dealId);
    e.dataTransfer.effectAllowed = "move";
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const onDrop = async (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    if (draggedDealId) {
      // Optimistic update
      setDeals(prev => prev.map(d => d.id === draggedDealId ? {...d, pipelineStageId: stageId} : d));
      setDraggedDealId(null);
      
      // API call
      try {
        await api.updateDealStage(draggedDealId, stageId);
      } catch (e) {
          // Revert on fail (simplified for demo, usually requires refetch)
          console.error("Failed to update stage", e);
      }
    }
  };

  if (!user.agentId) return <div className="p-8 text-slate-400">User is not linked to an Agent profile.</div>;
  if (loading) return <div className="p-8 flex items-center gap-2 text-slate-400"><Loader className="animate-spin"/> Loading Pipeline...</div>;

  return (
    <div className="h-full flex flex-col">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-6 gap-4">
        <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">My Pipeline</h1>
            <p className="text-slate-400 text-sm">Manage your assigned candidates and deals.</p>
        </div>
        <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-800 w-full md:w-auto">
            <button 
                onClick={() => setActiveTab('PIPELINE')}
                className={`flex-1 md:flex-none px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'PIPELINE' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
                Kanban Board
            </button>
            <button 
                onClick={() => setActiveTab('LIST')}
                className={`flex-1 md:flex-none px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'LIST' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
            >
                All Candidates
            </button>
        </div>
      </div>

      {/* Kanban View */}
      {activeTab === 'PIPELINE' && (
        <div className="flex-1 overflow-x-auto pb-4 -mx-4 px-4 md:mx-0 md:px-0">
            <div className="flex h-full gap-4 md:gap-6 min-w-max">
                {stages.map(stage => {
                    const stageDeals = deals.filter(d => d.pipelineStageId === stage.id);
                    return (
                        <div 
                            key={stage.id} 
                            className="w-72 md:w-80 flex flex-col bg-slate-900/50 border border-slate-800/50 rounded-xl h-full max-h-full"
                            onDragOver={onDragOver}
                            onDrop={(e) => onDrop(e, stage.id)}
                        >
                            {/* Header */}
                            <div className="p-4 border-b border-slate-800 flex justify-between items-center sticky top-0 bg-slate-900/90 backdrop-blur rounded-t-xl z-10">
                                <h3 className="font-bold text-slate-200 truncate max-w-[180px]">{stage.name}</h3>
                                <span className="bg-slate-800 text-slate-400 text-xs px-2 py-1 rounded-full">{stageDeals.length}</span>
                            </div>
                            
                            {/* Cards */}
                            <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[200px]">
                                {stageDeals.map(deal => (
                                    <div 
                                        key={deal.id}
                                        draggable
                                        onDragStart={(e) => onDragStart(e, deal.id)}
                                        className="bg-slate-800 hover:bg-slate-700 p-4 rounded-lg border border-slate-700 cursor-move shadow-sm group transition-all active:cursor-grabbing active:scale-95 touch-manipulation"
                                    >
                                        <div className="flex justify-between items-start mb-2">
                                            <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Lead</span>
                                            <button className="text-slate-500 hover:text-white opacity-100 md:opacity-0 group-hover:opacity-100"><MoreVertical size={14} /></button>
                                        </div>
                                        <h4 className="font-bold text-white mb-1">{deal.name}</h4>
                                        <div className="text-xs text-slate-400 flex flex-col gap-1 mt-3">
                                            <div className="flex items-center gap-2">
                                                <Calendar size={12} /> {new Date(deal.createdAt).toLocaleDateString()}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {stageDeals.length === 0 && (
                                    <div className="text-center py-10 border-2 border-dashed border-slate-800 rounded-lg">
                                        <p className="text-slate-600 text-sm">Drag deals here</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
      )}

      {/* List View */}
      {activeTab === 'LIST' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex-1 flex flex-col">
            <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                    <input type="text" placeholder="Search candidates..." className="w-full bg-slate-950 border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-white focus:ring-1 focus:ring-indigo-500 outline-none" />
                </div>
            </div>
            <div className="overflow-auto flex-1">
                <table className="w-full text-left text-sm min-w-[800px]">
                    <thead className="bg-slate-950 text-slate-400 sticky top-0 z-10">
                        <tr>
                            <th className="p-4 font-medium">Name</th>
                            <th className="p-4 font-medium">Email</th>
                            <th className="p-4 font-medium">Phone</th>
                            <th className="p-4 font-medium">Job Title</th>
                            <th className="p-4 font-medium">Job Board</th>
                            <th className="p-4 font-medium">Date</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {candidates.map(c => (
                            <tr key={c.id} className="hover:bg-slate-800/50">
                                <td className="p-4 font-medium text-white">{c.firstName} {c.lastName}</td>
                                <td className="p-4 text-slate-400">{c.email}</td>
                                <td className="p-4 text-slate-400">{c.phone}</td>
                                <td className="p-4 text-slate-300">{c.jobTitle}</td>
                                <td className="p-4"><span className="px-2 py-1 bg-slate-800 rounded text-xs">{c.jobBoard}</span></td>
                                <td className="p-4 text-slate-400">{new Date(c.dateUploaded).toLocaleDateString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
      )}
    </div>
  );
};
