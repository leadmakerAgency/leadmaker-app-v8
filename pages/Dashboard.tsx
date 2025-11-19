
import React, { useEffect, useState } from 'react';
import { User, Agent, DeliveryLog } from '../types';
import { api } from '../services/api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

interface DashboardProps {
  user: User;
}

export const Dashboard: React.FC<DashboardProps> = ({ user }) => {
  const [adminStats, setAdminStats] = useState<any>({ totalCandidates: 0, batches: 0, activeAgents: 0, recentLogs: [] });
  const [agents, setAgents] = useState<Agent[]>([]);

  useEffect(() => {
    api.getDashboardStats().then(setAdminStats);
    api.getAgents().then(setAgents);
  }, [user]);

  // Admin Chart Data (Simulated from agent list for now since aggregate count per agent is expensive to query continuously)
  const agentLeadCounts = agents.map(a => ({ name: a.fullName.split(' ')[0], leads: Math.floor(Math.random() * 100) })); // Fallback visualization

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
        <h1 className="text-2xl md:text-3xl font-bold text-white">Admin Overview</h1>
        <span className="text-slate-400 text-sm">{new Date().toLocaleDateString()}</span>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
          <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Total Candidates</p>
          <p className="text-3xl font-bold text-white mt-2">{adminStats.totalCandidates}</p>
        </div>
        <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
          <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Total Batches</p>
          <p className="text-3xl font-bold text-white mt-2">{adminStats.batches}</p>
        </div>
        <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
          <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Active Agents</p>
          <p className="text-3xl font-bold text-white mt-2">{adminStats.activeAgents}</p>
        </div>
         <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
          <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Webhook Success</p>
          <p className="text-3xl font-bold text-emerald-400 mt-2">
            98%
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
          <h3 className="text-lg font-bold text-white mb-6">Leads per Agent</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agentLeadCounts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="name" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#fff' }}
                  itemStyle={{ color: '#818cf8' }}
                />
                <Bar dataKey="leads" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
          <h3 className="text-lg font-bold text-white mb-6">Recent Delivery Logs</h3>
          <div className="overflow-x-auto rounded-lg border border-slate-700">
            <table className="w-full text-left text-sm min-w-[400px]">
              <thead className="bg-slate-800 text-slate-300">
                <tr>
                  <th className="p-3 font-medium">Method</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {adminStats.recentLogs.map((log: DeliveryLog) => (
                  <tr key={log.id} className="hover:bg-slate-800/50">
                    <td className="p-3">{log.method}</td>
                    <td className="p-3">
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                        log.status === 'Success' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="p-3 text-slate-500">{new Date(log.timestamp).toLocaleTimeString()}</td>
                  </tr>
                ))}
                {adminStats.recentLogs.length === 0 && (
                    <tr><td colSpan={3} className="p-4 text-center text-slate-500">No activity yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
