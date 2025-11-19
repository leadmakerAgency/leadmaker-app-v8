
import React, { useState, useRef } from 'react';
import { Candidate } from '../types';
import { api } from '../services/api';
import { CheckCircle, AlertCircle, Trash2, ArrowRight, FileUp, Loader, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface CsvUploadProps {
  adminId: string;
}

type Step = 'UPLOAD' | 'CLEAN' | 'DEDUPE' | 'SUMMARY';

export const CsvUpload: React.FC<CsvUploadProps> = ({ adminId }) => {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('UPLOAD');
  const [rawCandidates, setRawCandidates] = useState<Partial<Candidate>[]>([]);
  const [cleanedCandidates, setCleanedCandidates] = useState<Candidate[]>([]);
  const [duplicates, setDuplicates] = useState<{index: number, reason: string}[]>([]);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [batchName, setBatchName] = useState(`Batch ${new Date().toISOString().split('T')[0]}`);
  const [createdBatchId, setCreatedBatchId] = useState<string | null>(null);

  // --- Step 1: Parse ---
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const rows = text.split('\n').slice(1); // Skip header
      
      const parsed: Partial<Candidate>[] = rows
        .filter(r => r.trim().length > 0)
        .map((row, i) => {
          const cols = row.split(',');
          // Simple CSV parse
          return {
            firstName: cols[0]?.trim(),
            lastName: cols[1]?.trim(),
            email: cols[2]?.trim(),
            phone: cols[3]?.trim(),
            advertiserAlias: cols[4]?.trim() || 'Unknown',
            jobTitle: cols[5]?.trim() || 'General Application',
            jobBoard: cols[6]?.trim() || 'Direct',
            source: cols[7]?.trim() || 'Manual Import',
          };
        });
      setRawCandidates(parsed);
      setStep('CLEAN');
    };
    reader.readAsText(file);
  };

  // --- Step 2: Clean ---
  const runCleaner = async () => {
    setLoading(true);
    const cleaned = rawCandidates.map((c, idx) => {
      const toTitleCase = (str?: string) => str ? str.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()) : '';
      
      return {
        id: `temp-${idx}`, // Temporary ID
        firstName: toTitleCase(c.firstName),
        lastName: toTitleCase(c.lastName),
        email: c.email?.toLowerCase() || '',
        phone: c.phone?.replace(/[^0-9+]/g, '') || '',
        advertiserAlias: c.advertiserAlias || 'Unknown',
        jobTitle: toTitleCase(c.jobTitle),
        jobBoard: c.jobBoard || 'Manual',
        source: c.source || 'Manual Import',
        dateUploaded: new Date().toISOString(),
        status: 'New'
      } as Candidate;
    });
    
    setCleanedCandidates(cleaned);
    
    try {
        const dupes = await api.checkDuplicates(cleaned);
        setDuplicates(dupes);
        setStep('DEDUPE');
    } catch (err) {
        alert("Error checking duplicates: " + err);
    } finally {
        setLoading(false);
    }
  };

  // --- Step 3: Dedupe Actions ---
  const removeRow = (idx: number) => {
    setCleanedCandidates(prev => prev.filter((_, i) => i !== idx));
    setDuplicates(prev => prev.filter(d => d.index !== idx).map(d => d.index > idx ? {...d, index: d.index - 1} : d));
  };

  const skipAllDuplicates = () => {
    const duplicateIndices = new Set(duplicates.map(d => d.index));
    setCleanedCandidates(prev => prev.filter((_, i) => !duplicateIndices.has(i)));
    setDuplicates([]);
  };

  // --- Step 4: Finalize ---
  const createBatch = async () => {
    if (cleanedCandidates.length === 0) return;
    setLoading(true);
    try {
        const batchId = await api.createBatch(batchName, adminId, cleanedCandidates);
        setCreatedBatchId(batchId);
        setStep('SUMMARY');
    } catch (err: any) {
        alert('Failed to create batch: ' + err.message);
    } finally {
        setLoading(false);
    }
  };

  // --- Render ---
  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">Upload Batch</h1>
      <p className="text-slate-400 mb-6 md:mb-8">Import leads from CSV, clean data, and prepare for distribution.</p>

      {/* Progress Steps */}
      <div className="flex items-center gap-2 md:gap-4 mb-8 overflow-x-auto pb-2">
        {['UPLOAD', 'CLEAN', 'DEDUPE', 'SUMMARY'].map((s, i) => (
          <div key={s} className={`flex items-center gap-2 shrink-0 ${step === s ? 'text-indigo-400' : 'text-slate-600'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold border ${step === s ? 'border-indigo-500 bg-indigo-500/20' : 'border-slate-700 bg-slate-800'}`}>
              {i + 1}
            </div>
            <span className="text-sm font-bold hidden sm:block">{s}</span>
            {i < 3 && <div className="w-8 h-px bg-slate-800 hidden sm:block" />}
          </div>
        ))}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 md:p-8 min-h-[400px]">
        {loading && (
            <div className="absolute inset-0 bg-slate-900/80 z-50 flex items-center justify-center rounded-xl">
                <div className="flex flex-col items-center">
                    <Loader className="animate-spin text-indigo-500 w-10 h-10 mb-4" />
                    <p className="text-white font-bold">Processing...</p>
                </div>
            </div>
        )}

        {step === 'UPLOAD' && (
          <div className="text-center flex flex-col items-center justify-center h-full py-12">
            <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6">
              <FileUp className="text-indigo-500 w-10 h-10" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Select CSV File</h3>
            <p className="text-slate-400 mb-8 max-w-md">Expected columns: First Name, Last Name, Email, Phone, Advertiser, Job Title, Job Board, <strong>Source</strong></p>
            
            <div className="mb-6 w-full max-w-sm">
                <label className="block text-left text-sm mb-1 text-slate-400">Batch Name</label>
                <input 
                    type="text" 
                    value={batchName} 
                    onChange={e => setBatchName(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded p-2 text-white"
                />
            </div>

            <input 
              type="file" 
              accept=".csv" 
              ref={fileInputRef} 
              className="hidden" 
              onChange={handleFileUpload}
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-lg font-bold transition-colors shadow-lg shadow-indigo-500/20 w-full sm:w-auto"
            >
              Choose File
            </button>
            <div className="mt-8 text-xs text-slate-500 max-w-full overflow-x-auto">
                <p>Test Sample:</p>
                <code className="block mt-2 bg-slate-950 p-2 rounded text-left whitespace-nowrap">
                    First,Last,Email,Phone,Advertiser,Job,Board,Source<br/>
                    john,doe,john.doe@test.com,555-0199,Google,Dev,LinkedIn,Agency A<br/>
                    JANE,SMITH,jane.smith@test.com,555-0200,Meta,Designer,Indeed,Ref-22
                </code>
            </div>
          </div>
        )}

        {step === 'CLEAN' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h3 className="text-xl font-bold text-white">Data Parsed</h3>
                <button onClick={runCleaner} className="w-full sm:w-auto bg-indigo-600 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2">
                    Run Cleaner & Check Duplicates <ArrowRight size={16} />
                </button>
            </div>
            <div className="overflow-x-auto border border-slate-700 rounded-lg">
                <table className="w-full text-sm text-left text-slate-300 min-w-[600px]">
                    <thead className="bg-slate-800 text-white sticky top-0">
                        <tr>
                            <th className="p-3">First Name</th>
                            <th className="p-3">Last Name</th>
                            <th className="p-3">Email</th>
                            <th className="p-3">Phone</th>
                            <th className="p-3">Source</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rawCandidates.map((c, i) => (
                            <tr key={i} className="border-t border-slate-800 hover:bg-slate-800/50">
                                <td className="p-3">{c.firstName}</td>
                                <td className="p-3">{c.lastName}</td>
                                <td className="p-3">{c.email}</td>
                                <td className="p-3">{c.phone}</td>
                                <td className="p-3 text-slate-500 italic">{c.source}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
          </div>
        )}

        {step === 'DEDUPE' && (
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h3 className="text-xl font-bold text-white">Duplicate Check</h3>
                        <p className="text-slate-400 text-sm">Found {duplicates.length} potential duplicates.</p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                        {duplicates.length > 0 && (
                             <button onClick={skipAllDuplicates} className="w-full sm:w-auto border border-red-500/50 text-red-400 px-4 py-2 rounded-lg hover:bg-red-500/10">
                                Skip All Duplicates
                            </button>
                        )}
                        <button onClick={createBatch} className="w-full sm:w-auto bg-emerald-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-emerald-500">
                            Finalize Batch
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto border border-slate-700 rounded-lg">
                    <table className="w-full text-sm text-left text-slate-300 min-w-[600px]">
                        <thead className="bg-slate-800 text-white sticky top-0">
                            <tr>
                                <th className="p-3">Name</th>
                                <th className="p-3">Email</th>
                                <th className="p-3">Status</th>
                                <th className="p-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {cleanedCandidates.map((c, i) => {
                                const dupe = duplicates.find(d => d.index === i);
                                return (
                                    <tr key={i} className={`border-t border-slate-800 ${dupe ? 'bg-red-500/10' : ''}`}>
                                        <td className="p-3 font-medium text-white">{c.firstName} {c.lastName}</td>
                                        <td className="p-3">{c.email}</td>
                                        <td className="p-3">
                                            {dupe ? (
                                                <span className="flex items-center gap-1 text-red-400">
                                                    <AlertCircle size={14} /> {dupe.reason}
                                                </span>
                                            ) : (
                                                <span className="flex items-center gap-1 text-emerald-400">
                                                    <CheckCircle size={14} /> Ready
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-3">
                                            <button onClick={() => removeRow(i)} className="text-slate-500 hover:text-red-400">
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        )}

        {step === 'SUMMARY' && (
            <div className="text-center py-12">
                <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                    <CheckCircle className="text-emerald-500 w-10 h-10" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Batch Created!</h3>
                <p className="text-slate-400 mb-8">
                    {cleanedCandidates.length} leads prepared in <strong>{batchName}</strong>.
                </p>
                <div className="flex flex-col sm:flex-row justify-center gap-4">
                    <button onClick={() => setStep('UPLOAD')} className="text-slate-400 hover:text-white px-4 py-2">
                        Upload Another
                    </button>
                    <button onClick={() => navigate('/distribution')} className="bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-3 rounded-lg font-bold shadow-lg shadow-indigo-500/25">
                        Go to Distribution
                    </button>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};
