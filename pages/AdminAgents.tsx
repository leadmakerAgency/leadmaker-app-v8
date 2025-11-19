
import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Agent, PipelineStage, StageCategory } from '../types';
import { Plus, Edit, Zap, Mail, AlertCircle, CheckCircle, TrendingUp, X, Save, GitBranch, FileText, Send, Settings, Trash2, GripVertical, Loader } from 'lucide-react';

export const AdminAgents = () => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPipelineModalOpen, setIsPipelineModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [editingAgent, setEditingAgent] = useState<Partial<Agent>>({});
  const [editingStages, setEditingStages] = useState<PipelineStage[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
        const data = await api.getAgents();
        setAgents(data);
    } catch (err) {
        alert("Failed to load agents.");
    } finally {
        setLoading(false);
    }
  };

  const testWebhookUrl = async (url?: string) => {
    if (!url) {
        alert('No webhook URL entered to test.');
        return;
    }
    // Send real test request via client (or could use API proxy if CORS is issue, but sticking to client for now)
    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ event: 'test_webhook', timestamp: new Date().toISOString() })
        });
        if(res.ok) alert("Webhook received 200 OK");
        else alert(`Webhook failed: ${res.status} ${res.statusText}`);
    } catch (e) {
        alert("Webhook test failed (Network Error or CORS).");
    }
  };

  // --- Agent Handlers ---

  const handleNewAgent = () => {
    setEditingAgent({
      active: true,
      emailDeliveryEnabled: true,
      minimumLeadsPerMonth: 50,
      timezone: 'America/New_York',
      dateOnboarded: new Date().toISOString().split('T')[0],
      stageWebhooks: {},
      pipelineStages: [
          { id: 'stage-1', name: 'Candidates', order: 1, category: StageCategory.LEAD },
          { id: 'stage-2', name: 'Booked Interview', order: 2, category: StageCategory.BOOKED },
          { id: 'stage-3', name: 'Won', order: 3, category: StageCategory.WON },
          { id: 'stage-4', name: 'Lost', order: 4, category: StageCategory.LOST },
      ]
    });
    setIsModalOpen(true);
  };

  const handleEditAgent = (agent: Agent) => {
    setEditingAgent({ ...agent });
    setIsModalOpen(true);
  };

  const handleSaveAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAgent.fullName || !editingAgent.email) return;

    setSaving(true);
    try {
        await api.saveAgent(editingAgent);
        await loadData();
        setIsModalOpen(false);
    } catch (err: any) {
        alert("Error saving agent: " + err.message);
    } finally {
        setSaving(false);
    }
  };

  const handleStageWebhookChange = (stageId: string, url: string) => {
    setEditingAgent(prev => ({
      ...prev,
      stageWebhooks: {
        ...prev.stageWebhooks,
        [stageId]: url
      }
    }));
  };

  // --- Pipeline Handlers ---

  const handleOpenPipelineModal = () => {
      const currentStages = editingAgent.pipelineStages || [];
      setEditingStages(JSON.parse(JSON.stringify(currentStages))); 
      setIsPipelineModalOpen(true);
  };

  const handleAddStage = () => {
      const newStage: PipelineStage = {
          id: crypto.randomUUID(), 
          name: 'New Stage',
          order: editingStages.length + 1,
          category: StageCategory.OTHER
      };
      setEditingStages([...editingStages, newStage]);
  };

  const handleRemoveStage = (index: number) => {
      if (editingStages.length <= 1) {
          alert("You must have at least one stage.");
          return;
      }
      const newStages = [...editingStages];
      newStages.splice(index, 1);
      setEditingStages(newStages);
  };

  const handleUpdateStage = (index: number, field: keyof PipelineStage, value: any) => {
      const newStages = [...editingStages];
      newStages[index] = { ...newStages[index], [field]: value };
      setEditingStages(newStages);
  };

  const handleSavePipeline = () => {
      const orderedStages = editingStages.map((s, idx) => ({ ...s, order: idx + 1 }));
      setEditingAgent(prev => ({
          ...prev,
          pipelineStages: orderedStages
      }));
      setIsPipelineModalOpen(false);
  };

  // Safe access to stages for rendering
  const currentAgentStages = editingAgent.pipelineStages || [];

  if (loading) return <div className="text-center text-slate-500 mt-20">Loading Agents...</div>;

  return (
    <div className="space-y-6 relative">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl md:text-3xl font-bold text-white">Agents</h1>
        <div className="flex gap-3">
            <button 
                onClick={handleNewAgent}
                className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 font-bold transition-colors shadow-lg shadow-indigo-500/20"
            >
                <Plus size={18} /> New Agent
            </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {agents.map(agent => {
            const webhookCount = agent.stageWebhooks ? Object.keys(agent.stageWebhooks).length : 0;
            
            return (
            <div key={agent.id} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden group hover:border-slate-600 transition-colors flex flex-col">
                <div className="p-6 flex-1">
                    {/* Header */}
                    <div className="flex justify-between items-start mb-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-lg border border-indigo-500/30 shrink-0">
                                {agent.fullName.charAt(0)}
                            </div>
                            <div className="min-w-0">
                                <h3 className="font-bold text-lg text-white leading-tight truncate">{agent.fullName}</h3>
                                <p className="text-slate-400 text-xs truncate">{agent.email}</p>
                            </div>
                        </div>
                        <div className="flex gap-2 shrink-0">
                            <span className={`w-2 h-2 rounded-full mt-2 ${agent.active ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-red-500'}`} />
                        </div>
                    </div>
                    
                    {/* Info Grid */}
                    <div className="grid grid-cols-2 gap-y-2 text-sm text-slate-400 mb-6 border-b border-slate-800 pb-4">
                        <div className="flex flex-col">
                            <span className="text-xs text-slate-500 uppercase tracking-wider">Joined</span>
                            <span className="text-slate-300">{new Date(agent.dateOnboarded).toLocaleDateString()}</span>
                        </div>
                        <div className="flex flex-col text-right">
                            <span className="text-xs text-slate-500 uppercase tracking-wider">Target</span>
                            <span className="text-slate-300">{agent.minimumLeadsPerMonth} / mo</span>
                        </div>
                    </div>
                    
                    {/* Tech Stack / Footer */}
                    <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-2 gap-2">
                         <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-1" title={agent.emailDeliveryEnabled ? "Email fallback enabled" : "Email fallback disabled"}>
                                <Mail size={14} className={agent.emailDeliveryEnabled ? "text-blue-400" : "text-slate-700"} />
                                <span>Email</span>
                            </div>
                            <div className="flex items-center gap-1" title={agent.webhookUrl ? "Webhook configured" : "No webhook"}>
                                <Zap size={14} className={agent.webhookUrl ? "text-yellow-400" : "text-slate-700"} />
                                <span>Webhook</span>
                            </div>
                            <div className="flex items-center gap-1" title={`${webhookCount} stage webhooks configured`}>
                                <GitBranch size={14} className={webhookCount > 0 ? "text-indigo-400" : "text-slate-700"} />
                                <span>Pipeline ({webhookCount})</span>
                            </div>
                         </div>
                    </div>
                </div>

                <div className="bg-slate-950 p-3 border-t border-slate-800 flex justify-end">
                    <button 
                        onClick={() => handleEditAgent(agent)}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded text-sm font-medium border border-slate-700 transition-colors w-full justify-center"
                    >
                        <Edit size={16} /> Edit Details & Pipeline
                    </button>
                </div>
            </div>
            );
        })}
      </div>

      {/* Pipeline Editor Modal */}
      {isPipelineModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-0 md:p-4 bg-black/70 backdrop-blur-sm">
              <div className="bg-slate-900 md:rounded-xl border border-slate-800 w-full h-full md:h-auto md:max-w-3xl md:max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
                  <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-900 shrink-0">
                      <div>
                        <h2 className="text-xl font-bold text-white flex items-center gap-2">
                            <Settings size={20} className="text-indigo-500"/> Pipeline Editor
                        </h2>
                        <p className="text-xs text-slate-400">Editing pipeline for: <span className="text-white font-bold">{editingAgent.fullName || 'New Agent'}</span></p>
                      </div>
                      <button onClick={() => setIsPipelineModalOpen(false)} className="text-slate-500 hover:text-white">
                          <X size={20} />
                      </button>
                  </div>

                  <div className="p-4 md:p-6 space-y-4 overflow-y-auto flex-1">
                      <div className="space-y-2">
                          {editingStages.map((stage, index) => (
                              <div key={stage.id} className="flex flex-col md:flex-row md:items-center gap-3 bg-slate-800 p-3 rounded-lg border border-slate-700 group">
                                  <div className="flex items-center gap-3 w-full md:w-auto">
                                    <div className="text-slate-500 cursor-move">
                                        <GripVertical size={20} />
                                    </div>
                                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-700 text-slate-300 text-xs font-bold shrink-0">
                                        {index + 1}
                                    </div>
                                    <div className="md:hidden ml-auto">
                                         <button 
                                          onClick={() => handleRemoveStage(index)}
                                          className="p-2 text-slate-500 hover:text-red-400 hover:bg-slate-700 rounded transition-colors"
                                      >
                                          <Trash2 size={18} />
                                      </button>
                                    </div>
                                  </div>
                                  
                                  <div className="flex-1 w-full md:w-auto">
                                      <input 
                                          type="text" 
                                          value={stage.name}
                                          onChange={(e) => handleUpdateStage(index, 'name', e.target.value)}
                                          className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-1.5 text-white focus:border-indigo-500 outline-none text-sm"
                                      />
                                  </div>
                                  <div className="w-full md:w-48">
                                      <select 
                                          value={stage.category}
                                          onChange={(e) => handleUpdateStage(index, 'category', e.target.value)}
                                          className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-1.5 text-white focus:border-indigo-500 outline-none text-sm"
                                      >
                                          <option value={StageCategory.LEAD}>Lead</option>
                                          <option value={StageCategory.BOOKED}>Booked</option>
                                          <option value={StageCategory.WON}>Won</option>
                                          <option value={StageCategory.LOST}>Lost</option>
                                          <option value={StageCategory.OTHER}>Other</option>
                                      </select>
                                  </div>
                                  <div className="hidden md:flex items-end h-full pb-1">
                                      <button 
                                          onClick={() => handleRemoveStage(index)}
                                          className="p-2 text-slate-500 hover:text-red-400 hover:bg-slate-700 rounded transition-colors"
                                      >
                                          <Trash2 size={18} />
                                      </button>
                                  </div>
                              </div>
                          ))}
                      </div>

                      <button 
                          onClick={handleAddStage}
                          className="w-full py-3 border-2 border-dashed border-slate-700 rounded-lg text-slate-500 hover:text-indigo-400 hover:border-indigo-500/50 hover:bg-slate-800 transition-all flex items-center justify-center gap-2 font-medium"
                      >
                          <Plus size={18} /> Add Stage
                      </button>
                  </div>

                  <div className="p-6 border-t border-slate-800 flex justify-end gap-3 bg-slate-900 shrink-0">
                      <button 
                          onClick={() => setIsPipelineModalOpen(false)}
                          className="px-4 py-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                      >
                          Cancel
                      </button>
                      <button 
                          onClick={handleSavePipeline}
                          className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-indigo-500/20"
                      >
                          <Save size={18} />
                          Update Pipeline
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* Add/Edit Agent Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4 bg-black/70 backdrop-blur-sm">
            <div className="bg-slate-900 md:rounded-xl border border-slate-800 w-full h-full md:h-auto md:max-w-2xl md:max-h-[90vh] overflow-y-auto shadow-2xl">
                <div className="p-6 border-b border-slate-800 flex justify-between items-center sticky top-0 bg-slate-900 z-10">
                    <h2 className="text-xl font-bold text-white">
                        {editingAgent.id ? 'Edit Agent' : 'New Agent'}
                    </h2>
                    <button onClick={() => setIsModalOpen(false)} className="text-slate-500 hover:text-white">
                        <X size={20} />
                    </button>
                </div>
                
                <form onSubmit={handleSaveAgent} className="p-6 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Basic Info */}
                        <div className="space-y-4">
                            <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider">Profile</h3>
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Full Name *</label>
                                <input 
                                    required
                                    type="text" 
                                    className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white focus:border-indigo-500 outline-none"
                                    value={editingAgent.fullName || ''}
                                    onChange={e => setEditingAgent({...editingAgent, fullName: e.target.value})}
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Email (Login) *</label>
                                <input 
                                    required
                                    type="email" 
                                    className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white focus:border-indigo-500 outline-none"
                                    value={editingAgent.email || ''}
                                    onChange={e => setEditingAgent({...editingAgent, email: e.target.value})}
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Timezone</label>
                                <select 
                                    className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white focus:border-indigo-500 outline-none"
                                    value={editingAgent.timezone || ''}
                                    onChange={e => setEditingAgent({...editingAgent, timezone: e.target.value})}
                                >
                                    <option value="America/Los_Angeles">Los Angeles (PT)</option>
                                    <option value="America/New_York">New York (ET)</option>
                                    <option value="Europe/London">London (GMT)</option>
                                    <option value="Australia/Sydney">Sydney (AEST)</option>
                                </select>
                            </div>
                        </div>

                        {/* Settings */}
                        <div className="space-y-4">
                            <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider">Settings</h3>
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Min. Leads / Month</label>
                                <input 
                                    type="number" 
                                    className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white focus:border-indigo-500 outline-none"
                                    value={editingAgent.minimumLeadsPerMonth || 0}
                                    onChange={e => setEditingAgent({...editingAgent, minimumLeadsPerMonth: parseInt(e.target.value)})}
                                />
                            </div>
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Onboarding Date</label>
                                <input 
                                    type="date" 
                                    className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white focus:border-indigo-500 outline-none"
                                    value={editingAgent.dateOnboarded || ''}
                                    onChange={e => setEditingAgent({...editingAgent, dateOnboarded: e.target.value})}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Tech Specs - Main */}
                    <div className="pt-4 border-t border-slate-800 space-y-4">
                        <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider">Lead Delivery</h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Primary Webhook URL</label>
                                <div className="flex gap-2">
                                    <input 
                                        type="url" 
                                        placeholder="https://n8n.webhook/..."
                                        className="flex-1 bg-slate-800 border border-slate-700 rounded p-2 text-white focus:border-indigo-500 outline-none"
                                        value={editingAgent.webhookUrl || ''}
                                        onChange={e => setEditingAgent({...editingAgent, webhookUrl: e.target.value})}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => testWebhookUrl(editingAgent.webhookUrl)}
                                        className="p-2 bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-400 hover:text-yellow-400 rounded transition-colors"
                                    >
                                        <Zap size={18} />
                                    </button>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm text-slate-400 mb-1">Auth Header (Optional)</label>
                                <input 
                                    type="text" 
                                    placeholder="Bearer sk_..."
                                    className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white focus:border-indigo-500 outline-none"
                                    value={editingAgent.webhookAuthHeader || ''}
                                    onChange={e => setEditingAgent({...editingAgent, webhookAuthHeader: e.target.value})}
                                />
                            </div>
                        </div>
                        
                        <div className="flex flex-col sm:flex-row gap-6 pt-2">
                            <label className="flex items-center gap-3 cursor-pointer">
                                <div className={`w-10 h-6 rounded-full p-1 transition-colors shrink-0 ${editingAgent.active ? 'bg-emerald-600' : 'bg-slate-700'}`} onClick={() => setEditingAgent({...editingAgent, active: !editingAgent.active})}>
                                    <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${editingAgent.active ? 'translate-x-4' : 'translate-x-0'}`} />
                                </div>
                                <span className="text-sm text-white">Account Active</span>
                            </label>

                            <label className="flex items-center gap-3 cursor-pointer">
                                <div className={`w-10 h-6 rounded-full p-1 transition-colors shrink-0 ${editingAgent.emailDeliveryEnabled ? 'bg-indigo-600' : 'bg-slate-700'}`} onClick={() => setEditingAgent({...editingAgent, emailDeliveryEnabled: !editingAgent.emailDeliveryEnabled})}>
                                    <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${editingAgent.emailDeliveryEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                                </div>
                                <span className="text-sm text-white">Email Fallback Enabled</span>
                            </label>
                        </div>
                    </div>

                    {/* Pipeline Webhooks */}
                    <div className="pt-4 border-t border-slate-800 space-y-4">
                         <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider">Pipeline Stage Webhooks</h3>
                            </div>
                            <button 
                                type="button"
                                onClick={handleOpenPipelineModal}
                                className="text-xs bg-slate-800 hover:bg-slate-700 text-indigo-400 hover:text-indigo-300 px-3 py-1.5 rounded border border-slate-700 flex items-center gap-1 transition-colors w-full sm:w-auto justify-center"
                            >
                                <Settings size={12} /> Edit Agent Pipeline
                            </button>
                        </div>
                        
                        <div className="bg-slate-950 p-4 rounded-lg border border-slate-800">
                            <div className="grid grid-cols-1 gap-4">
                                {currentAgentStages.map(stage => (
                                    <div key={stage.id} className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4">
                                        <div className="w-full sm:w-1/3 text-sm text-slate-300 font-medium truncate flex items-center gap-2">
                                            <span className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-xs text-slate-500 shrink-0">{stage.order}</span>
                                            {stage.name}
                                        </div>
                                        <div className="flex-1 relative flex gap-2 w-full sm:w-auto">
                                            <input 
                                                type="url"
                                                placeholder={`Webhook URL for ${stage.name}`}
                                                className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-sm text-white focus:border-indigo-500 outline-none"
                                                value={editingAgent.stageWebhooks?.[stage.id] || ''}
                                                onChange={e => handleStageWebhookChange(stage.id, e.target.value)}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-6 border-t border-slate-800 flex justify-end gap-3">
                        <button 
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="px-4 py-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                        >
                            Cancel
                        </button>
                        <button 
                            type="submit"
                            disabled={saving}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                        >
                            {saving ? <Loader className="animate-spin" size={18} /> : <Save size={18} />}
                            Save Agent
                        </button>
                    </div>
                </form>
            </div>
        </div>
      )}
    </div>
  );
};
