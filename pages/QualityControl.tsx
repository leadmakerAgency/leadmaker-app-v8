
import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ArrowUpDown, Calendar, Layers, Filter } from 'lucide-react';

type TimeFrame = 'MONTH' | 'ALL_TIME';
type Dimension = 'SOURCE' | 'JOB_BOARD';

export const QualityControl = () => {
  const [timeFrame, setTimeFrame] = useState<TimeFrame>('MONTH');
  const [dimension, setDimension] = useState<Dimension>('SOURCE');
  const [stats, setStats] = useState<any[]>([]);
  const [sortField, setSortField] = useState<string>('total');
  const [sortDesc, setSortDesc] = useState(true);

  useEffect(() => {
    api.getQualityStats(dimension.toLowerCase() as any, timeFrame).then(setStats);
  }, [dimension, timeFrame]);

  const handleSort = (field: string) => {
    if (sortField === field) {
        setSortDesc(!sortDesc);
    } else {
        setSortField(field);
        setSortDesc(true);
    }
  };

  const sortedStats = [...stats].sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (sortDesc) return valB - valA;
      return valA - valB;
  });

  const getPercent = (val: number, total: number) => total > 0 ? Math.round((val / total) * 100) : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white">Quality Control</h1>
            <p className="text-slate-400 text-sm">Live reporting on source quality and conversion performance.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
            <div className="bg-slate-900 border border-slate-800 p-1 rounded-lg flex">
                <button 
                    onClick={() => setTimeFrame('MONTH')}
                    className={`flex-1 px-3 py-1.5 text-sm font-medium rounded-md transition-colors flex items-center justify-center gap-2 ${timeFrame === 'MONTH' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                    <Calendar size={14} /> <span className="hidden sm:inline">This Month</span><span className="sm:hidden">Month</span>
                </button>
                 <button 
                    onClick={() => setTimeFrame('ALL_TIME')}
                    className={`flex-1 px-3 py-1.5 text-sm font-medium rounded-md transition-colors flex items-center justify-center gap-2 ${timeFrame === 'ALL_TIME' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                    <Layers size={14} /> <span className="hidden sm:inline">All Time</span><span className="sm:hidden">All</span>
                </button>
            </div>
            <div className="bg-slate-900 border border-slate-800 p-1 rounded-lg flex">
                 <button 
                    onClick={() => setDimension('SOURCE')}
                    className={`flex-1 px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${dimension === 'SOURCE' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                    By Source
                </button>
                <button 
                    onClick={() => setDimension('JOB_BOARD')}
                    className={`flex-1 px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${dimension === 'JOB_BOARD' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                    By Job Board
                </button>
            </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
            <h3 className="text-slate-400 text-xs uppercase tracking-wider font-bold mb-1">Total Leads Evaluated</h3>
            <p className="text-3xl font-bold text-white">{sortedStats.reduce((a,b) => a + b.total, 0)}</p>
        </div>
        <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
            <h3 className="text-slate-400 text-xs uppercase tracking-wider font-bold mb-1">Avg Booking Rate</h3>
            <p className="text-3xl font-bold text-blue-400">
                {getPercent(sortedStats.reduce((a,b) => a + b.booked, 0), sortedStats.reduce((a,b) => a + b.total, 0))}%
            </p>
        </div>
         <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
            <h3 className="text-slate-400 text-xs uppercase tracking-wider font-bold mb-1">Avg Win Rate</h3>
            <p className="text-3xl font-bold text-emerald-400">
                {getPercent(sortedStats.reduce((a,b) => a + b.won, 0), sortedStats.reduce((a,b) => a + b.total, 0))}%
            </p>
        </div>
        <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
            <h3 className="text-slate-400 text-xs uppercase tracking-wider font-bold mb-1">Top Performer</h3>
            <p className="text-xl font-bold text-white truncate" title={sortedStats.length > 0 ? sortedStats.sort((a,b) => b.won - a.won)[0].name : 'N/A'}>
                {sortedStats.length > 0 ? sortedStats.sort((a,b) => b.won - a.won)[0].name : 'N/A'}
            </p>
        </div>
      </div>

      {/* League Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-800">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Filter size={18} className="text-indigo-500" /> 
                Performance League Table
            </h3>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[800px]">
                <thead className="bg-slate-950 text-slate-400 uppercase text-xs tracking-wider">
                    <tr>
                        <th className="p-4 font-medium">Rank</th>
                        <th className="p-4 font-medium">{dimension === 'SOURCE' ? 'Source Name' : 'Job Board'}</th>
                        <th 
                            className="p-4 font-medium cursor-pointer hover:text-white transition-colors"
                            onClick={() => handleSort('total')}
                        >
                            <div className="flex items-center gap-1">Total Leads <ArrowUpDown size={12}/></div>
                        </th>
                        <th 
                            className="p-4 font-medium cursor-pointer hover:text-white transition-colors"
                            onClick={() => handleSort('booked')}
                        >
                            <div className="flex items-center gap-1">Booked <ArrowUpDown size={12}/></div>
                        </th>
                        <th className="p-4 font-medium">Booking %</th>
                        <th 
                            className="p-4 font-medium cursor-pointer hover:text-white transition-colors"
                            onClick={() => handleSort('won')}
                        >
                             <div className="flex items-center gap-1">Won <ArrowUpDown size={12}/></div>
                        </th>
                        <th className="p-4 font-medium">Win %</th>
                        <th className="p-4 font-medium">Performance</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                    {sortedStats.map((row, index) => {
                        const bookingRate = getPercent(row.booked, row.total);
                        const winRate = getPercent(row.won, row.total);
                        
                        return (
                        <tr key={row.name} className="hover:bg-slate-800/50 transition-colors">
                            <td className="p-4 font-mono text-slate-500">#{index + 1}</td>
                            <td className="p-4 font-bold text-white">{row.name}</td>
                            <td className="p-4">{row.total}</td>
                            <td className="p-4 text-blue-300">{row.booked}</td>
                            <td className="p-4">
                                <div className="flex items-center gap-2">
                                    <span className="w-8 text-right">{bookingRate}%</span>
                                    <div className="w-16 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                        <div className="h-full bg-blue-500" style={{ width: `${bookingRate}%` }} />
                                    </div>
                                </div>
                            </td>
                            <td className="p-4 text-emerald-300">{row.won}</td>
                            <td className="p-4">
                                <div className="flex items-center gap-2">
                                    <span className="w-8 text-right">{winRate}%</span>
                                    <div className="w-16 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                        <div className="h-full bg-emerald-500" style={{ width: `${winRate}%` }} />
                                    </div>
                                </div>
                            </td>
                            <td className="p-4">
                                {/* Simple heatmap logic */}
                                {winRate >= 15 ? (
                                    <span className="px-2 py-1 bg-emerald-500/20 text-emerald-400 text-xs rounded font-bold">Excellent</span>
                                ) : winRate >= 5 ? (
                                    <span className="px-2 py-1 bg-blue-500/20 text-blue-400 text-xs rounded font-bold">Good</span>
                                ) : (
                                    <span className="px-2 py-1 bg-slate-700 text-slate-400 text-xs rounded">Average</span>
                                )}
                            </td>
                        </tr>
                    )})}
                    {sortedStats.length === 0 && (
                        <tr>
                            <td colSpan={8} className="p-8 text-center text-slate-500">
                                No data found for this period.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
      </div>
    </div>
  );
};
