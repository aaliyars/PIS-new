
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Briefcase, Settings, Download, Save, Upload, AlertCircle, CheckCircle, Plus, Trash2, ChevronRight, Calendar } from 'lucide-react';
import { User, TrackerConfig, InvoiceWorkLog, StatementWorkLog } from '../types';
import { workTrackerService } from '../services/workTrackerService';
import { authService } from '../services/authService';
import { parseTrackerConfig, exportWorkLogsToExcel } from '../utils';

interface WorkTrackerAppProps {
  currentUser: User;
  onBack: () => void;
}

type DateRange = 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM';

const WorkTrackerApp: React.FC<WorkTrackerAppProps> = ({ currentUser, onBack }) => {
  const [activeTab, setActiveTab] = useState<'INVOICE' | 'STATEMENT' | 'CONFIG'>('INVOICE');
  const [config, setConfig] = useState<TrackerConfig>({ groups: [], locations: {}, tasks: [] });
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

  // Data State for Inline Reports
  const [invoiceLogs, setInvoiceLogs] = useState<InvoiceWorkLog[]>([]);
  const [statementLogs, setStatementLogs] = useState<StatementWorkLog[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);

  // Config UI State
  const [selectedConfigGroup, setSelectedConfigGroup] = useState<string | null>(null);
  const [newGroupInput, setNewGroupInput] = useState('');
  const [newLocationInput, setNewLocationInput] = useState('');
  const [newTaskInput, setNewTaskInput] = useState('');

  // --- Export State (Admin Only) ---
  const [invExportRange, setInvExportRange] = useState<DateRange>('TODAY');
  const [invCustomStart, setInvCustomStart] = useState('');
  const [invCustomEnd, setInvCustomEnd] = useState('');

  const [stmtExportRange, setStmtExportRange] = useState<DateRange>('TODAY');
  const [stmtCustomStart, setStmtCustomStart] = useState('');
  const [stmtCustomEnd, setStmtCustomEnd] = useState('');

  // --- Form States ---
  const [invForm, setInvForm] = useState({
    group: '',
    location: '',
    processed: '',
    attached: '',
    edited: '',
    duplicate: '',
    query: ''
  });

  const [stmtForm, setStmtForm] = useState({
    group: '',
    location: '',
    task: '',
    query: '',
    startTime: '',
    endTime: '',
    notes: ''
  });

  // --- Load Data ---
  useEffect(() => {
    refreshData();
  }, [currentUser]); // Reload if user changes

  const refreshData = () => {
    setConfig(workTrackerService.getConfig());
    
    // Get all logs
    let rawInvLogs = workTrackerService.getInvoiceLogs();
    let rawStmtLogs = workTrackerService.getStatementLogs();

    // Filter for non-admins
    if (currentUser.role !== 'ADMIN') {
      rawInvLogs = rawInvLogs.filter(log => log.userId === currentUser.id);
      rawStmtLogs = rawStmtLogs.filter(log => log.userId === currentUser.id);
    }

    setInvoiceLogs(rawInvLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    setStatementLogs(rawStmtLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    setAllUsers(authService.getUsers());
  };

  const showMessage = (text: string, type: 'success' | 'error') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3000);
  };

  const getUserName = (userId: string) => {
    if (userId === currentUser.id) return currentUser.username;
    return allUsers.find(u => u.id === userId)?.username || 'Unknown';
  };

  // --- Configuration Handlers ---
  const handleConfigUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      try {
        const parsed = await parseTrackerConfig(e.target.files[0]);
        // Merge tasks with existing defaults if excel has none
        const currentTasks = config.tasks.length > 0 ? config.tasks : workTrackerService.getConfig().tasks;
        const finalTasks = parsed.tasks.length > 0 ? parsed.tasks : currentTasks;

        const newConfig = {
          ...parsed,
          tasks: finalTasks
        };
        
        workTrackerService.saveConfig(newConfig);
        setConfig(newConfig);
        showMessage("Configuration imported successfully!", 'success');
      } catch (err) {
        showMessage("Failed to parse Excel file.", 'error');
      }
    }
  };

  // -- Manual Config Handlers --
  const handleAddGroup = () => {
    if (!newGroupInput.trim()) return;
    const name = newGroupInput.trim();
    if (config.groups.includes(name)) {
      showMessage("Group already exists", 'error');
      return;
    }
    const updated = {
      ...config,
      groups: [...config.groups, name].sort(),
      locations: { ...config.locations, [name]: [] }
    };
    workTrackerService.saveConfig(updated);
    setConfig(updated);
    setNewGroupInput('');
    setSelectedConfigGroup(name);
  };

  const handleDeleteGroup = (group: string) => {
    if (!confirm(`Delete group "${group}" and all its locations?`)) return;
    const newGroups = config.groups.filter(g => g !== group);
    const newLocs = { ...config.locations };
    delete newLocs[group];
    const updated = { ...config, groups: newGroups, locations: newLocs };
    workTrackerService.saveConfig(updated);
    setConfig(updated);
    if (selectedConfigGroup === group) setSelectedConfigGroup(null);
  };

  const handleAddLocation = () => {
    if (!selectedConfigGroup || !newLocationInput.trim()) return;
    const loc = newLocationInput.trim();
    const currentLocs = config.locations[selectedConfigGroup] || [];
    if (currentLocs.includes(loc)) {
      showMessage("Location already exists in this group", 'error');
      return;
    }
    const updated = {
      ...config,
      locations: {
        ...config.locations,
        [selectedConfigGroup]: [...currentLocs, loc].sort()
      }
    };
    workTrackerService.saveConfig(updated);
    setConfig(updated);
    setNewLocationInput('');
  };

  const handleDeleteLocation = (loc: string) => {
    if (!selectedConfigGroup) return;
    const currentLocs = config.locations[selectedConfigGroup] || [];
    const updated = {
      ...config,
      locations: {
        ...config.locations,
        [selectedConfigGroup]: currentLocs.filter(l => l !== loc)
      }
    };
    workTrackerService.saveConfig(updated);
    setConfig(updated);
  };

  const handleAddTask = () => {
    if (!newTaskInput.trim()) return;
    const task = newTaskInput.trim();
    if (config.tasks.includes(task)) return;
    const updated = {
      ...config,
      tasks: [...config.tasks, task].sort()
    };
    workTrackerService.saveConfig(updated);
    setConfig(updated);
    setNewTaskInput('');
  };

  const handleDeleteTask = (task: string) => {
    const updated = {
      ...config,
      tasks: config.tasks.filter(t => t !== task)
    };
    workTrackerService.saveConfig(updated);
    setConfig(updated);
  };

  // --- Submission Handlers ---
  const submitInvoiceLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invForm.group || !invForm.location) {
      showMessage("Please select Group and Location", 'error');
      return;
    }

    workTrackerService.addInvoiceLog({
      userId: currentUser.id,
      group: invForm.group,
      location: invForm.location,
      processedCount: Number(invForm.processed) || 0,
      attachedCount: Number(invForm.attached) || 0,
      editedCount: Number(invForm.edited) || 0,
      duplicateCount: Number(invForm.duplicate) || 0,
      query: invForm.query
    });

    setInvForm({ group: '', location: '', processed: '', attached: '', edited: '', duplicate: '', query: '' });
    showMessage("Invoice work logged!", 'success');
    refreshData();
  };

  const submitStatementLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stmtForm.group || !stmtForm.location || !stmtForm.task) {
      showMessage("Please complete all required fields", 'error');
      return;
    }

    workTrackerService.addStatementLog({
      userId: currentUser.id,
      group: stmtForm.group,
      location: stmtForm.location,
      task: stmtForm.task,
      query: stmtForm.query,
      startTime: stmtForm.startTime,
      endTime: stmtForm.endTime,
      notes: stmtForm.notes
    });

    setStmtForm({ group: '', location: '', task: '', query: '', startTime: '', endTime: '', notes: '' });
    showMessage("Statement work logged!", 'success');
    refreshData();
  };

  // --- Export Helpers ---
  const handleExport = (type: 'INVOICE' | 'STATEMENT') => {
    const range = type === 'INVOICE' ? invExportRange : stmtExportRange;
    const customStart = type === 'INVOICE' ? invCustomStart : stmtCustomStart;
    const customEnd = type === 'INVOICE' ? invCustomEnd : stmtCustomEnd;
    const logs = type === 'INVOICE' ? invoiceLogs : statementLogs;

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    const filteredLogs = logs.filter((log: any) => {
      const logDate = new Date(log.timestamp);
      if (range === 'TODAY') {
          return logDate >= startOfDay;
      }
      if (range === 'WEEK') {
          const weekAgo = new Date(startOfDay);
          weekAgo.setDate(weekAgo.getDate() - 7);
          return logDate >= weekAgo;
      }
      if (range === 'MONTH') {
          const monthAgo = new Date(startOfDay);
          monthAgo.setMonth(monthAgo.getMonth() - 1);
          return logDate >= monthAgo;
      }
      if (range === 'CUSTOM') {
          if (!customStart) return true;
          const start = new Date(customStart);
          const end = customEnd ? new Date(customEnd) : new Date(9999, 11, 31);
          // Set end date to end of day
          end.setHours(23, 59, 59, 999);
          return logDate >= start && logDate <= end;
      }
      return true;
    });

    exportWorkLogsToExcel(filteredLogs, type);
  };

  // --- UI Helpers ---
  const locationOptions = config.locations[activeTab === 'INVOICE' ? invForm.group : stmtForm.group] || [];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition">
              <ArrowLeft size={20} />
            </button>
            <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <Briefcase className="text-indigo-600" /> Work Tracker
            </h1>
          </div>
          
          <div className="flex bg-gray-100 p-1 rounded-lg">
            <button onClick={() => setActiveTab('INVOICE')} className={`px-4 py-2 rounded-md text-sm font-medium transition ${activeTab === 'INVOICE' ? 'bg-white shadow-sm text-indigo-600' : 'text-gray-600'}`}>Invoice Tracker</button>
            <button onClick={() => setActiveTab('STATEMENT')} className={`px-4 py-2 rounded-md text-sm font-medium transition ${activeTab === 'STATEMENT' ? 'bg-white shadow-sm text-indigo-600' : 'text-gray-600'}`}>Statement Tracker</button>
            {currentUser.role === 'ADMIN' && (
              <button onClick={() => setActiveTab('CONFIG')} className={`px-4 py-2 rounded-md text-sm font-medium transition ${activeTab === 'CONFIG' ? 'bg-white shadow-sm text-indigo-600' : 'text-gray-600'}`}>Config</button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 py-8">
        {message && (
          <div className={`mb-6 p-4 rounded-lg flex items-center gap-2 ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
            {message.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
            {message.text}
          </div>
        )}

        {/* === INVOICE FORM & REPORT === */}
        {activeTab === 'INVOICE' && (
          <div className="space-y-8">
            <div className="bg-white rounded-xl shadow-sm border p-8 max-w-4xl mx-auto">
              <h2 className="text-lg font-bold text-gray-800 mb-6 border-b pb-2">Log Invoice Work</h2>
              <form onSubmit={submitInvoiceLog} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Restaurant Group</label>
                    <select 
                      value={invForm.group} 
                      onChange={e => setInvForm({...invForm, group: e.target.value, location: ''})}
                      className="w-full p-2.5 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                      required
                    >
                      <option value="">Select Group...</option>
                      {config.groups.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                    <select 
                      value={invForm.location} 
                      onChange={e => setInvForm({...invForm, location: e.target.value})}
                      className="w-full p-2.5 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                      disabled={!invForm.group}
                      required
                    >
                      <option value="">Select Location...</option>
                      {locationOptions.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Processed</label>
                    <input type="number" value={invForm.processed} onChange={e => setInvForm({...invForm, processed: e.target.value})} className="w-full p-2 border rounded-lg" placeholder="0" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Attached</label>
                    <input type="number" value={invForm.attached} onChange={e => setInvForm({...invForm, attached: e.target.value})} className="w-full p-2 border rounded-lg" placeholder="0" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Edited</label>
                    <input type="number" value={invForm.edited} onChange={e => setInvForm({...invForm, edited: e.target.value})} className="w-full p-2 border rounded-lg" placeholder="0" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Duplicate</label>
                    <input type="number" value={invForm.duplicate} onChange={e => setInvForm({...invForm, duplicate: e.target.value})} className="w-full p-2 border rounded-lg" placeholder="0" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Query / Remarks</label>
                  <input type="text" value={invForm.query} onChange={e => setInvForm({...invForm, query: e.target.value})} className="w-full p-2.5 border rounded-lg" placeholder="Optional notes..." />
                </div>

                <div className="flex justify-end pt-4">
                  <button type="submit" className="px-8 py-2.5 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition shadow-sm flex items-center gap-2">
                    <Save size={18} /> Submit Log
                  </button>
                </div>
              </form>
            </div>

            {/* Admin Export Controls */}
            {currentUser.role === 'ADMIN' && (
              <div className="bg-gradient-to-r from-gray-50 to-white rounded-xl shadow-sm border p-6 flex flex-col md:flex-row items-end gap-6">
                <div className="flex-1">
                  <h3 className="font-bold text-gray-800 flex items-center gap-2 mb-4">
                     <Download size={18} className="text-indigo-600" /> Admin Export Controls
                  </h3>
                  <div className="flex flex-wrap items-end gap-4">
                     <div>
                       <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Date Range</label>
                       <select 
                         value={invExportRange}
                         onChange={e => setInvExportRange(e.target.value as DateRange)}
                         className="p-2 border rounded-lg bg-white text-sm w-40 focus:ring-2 focus:ring-indigo-500"
                       >
                         <option value="TODAY">Today</option>
                         <option value="WEEK">Last 7 Days</option>
                         <option value="MONTH">Last 30 Days</option>
                         <option value="CUSTOM">Custom Range</option>
                       </select>
                     </div>
                     {invExportRange === 'CUSTOM' && (
                       <>
                         <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Start</label>
                            <input type="date" value={invCustomStart} onChange={e => setInvCustomStart(e.target.value)} className="p-2 border rounded-lg text-sm" />
                         </div>
                         <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">End</label>
                            <input type="date" value={invCustomEnd} onChange={e => setInvCustomEnd(e.target.value)} className="p-2 border rounded-lg text-sm" />
                         </div>
                       </>
                     )}
                     <button 
                       onClick={() => handleExport('INVOICE')}
                       className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition shadow-sm"
                     >
                       Export Excel
                     </button>
                  </div>
                </div>
              </div>
            )}

            {/* Inline Report Table */}
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
              <div className="px-6 py-4 bg-gray-50 border-b flex items-center justify-between">
                <h3 className="font-bold text-gray-700">
                  {currentUser.role === 'ADMIN' ? 'All Invoice Logs' : 'My Invoice Logs'}
                </h3>
                <span className="text-xs text-gray-500">Showing {invoiceLogs.length} records</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-white text-xs uppercase text-gray-500 font-semibold border-b">
                    <tr>
                      <th className="px-6 py-3">Date</th>
                      <th className="px-6 py-3">Agent</th>
                      <th className="px-6 py-3">Group</th>
                      <th className="px-6 py-3">Location</th>
                      <th className="px-6 py-3 text-right">Processed</th>
                      <th className="px-6 py-3 text-right">Attached</th>
                      <th className="px-6 py-3 text-right">Edited</th>
                      <th className="px-6 py-3 text-right">Duplicate</th>
                      <th className="px-6 py-3">Query</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {invoiceLogs.map(log => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="px-6 py-3 text-gray-500">{new Date(log.timestamp).toLocaleDateString()}</td>
                        <td className="px-6 py-3 font-medium text-indigo-700">{getUserName(log.userId)}</td>
                        <td className="px-6 py-3 font-medium text-gray-900">{log.group}</td>
                        <td className="px-6 py-3 text-gray-700">{log.location}</td>
                        <td className="px-6 py-3 text-right text-gray-900">{log.processedCount}</td>
                        <td className="px-6 py-3 text-right text-gray-900">{log.attachedCount}</td>
                        <td className="px-6 py-3 text-right text-gray-900">{log.editedCount}</td>
                        <td className="px-6 py-3 text-right text-gray-900">{log.duplicateCount}</td>
                        <td className="px-6 py-3 text-gray-500 italic truncate max-w-xs">{log.query || '-'}</td>
                      </tr>
                    ))}
                    {invoiceLogs.length === 0 && (
                      <tr><td colSpan={9} className="p-8 text-center text-gray-400">No logs found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* === STATEMENT FORM & REPORT === */}
        {activeTab === 'STATEMENT' && (
          <div className="space-y-8">
            <div className="bg-white rounded-xl shadow-sm border p-8 max-w-4xl mx-auto">
              <h2 className="text-lg font-bold text-gray-800 mb-6 border-b pb-2">Log Statement Work</h2>
              <form onSubmit={submitStatementLog} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Restaurant Group</label>
                    <select 
                      value={stmtForm.group} 
                      onChange={e => setStmtForm({...stmtForm, group: e.target.value, location: ''})}
                      className="w-full p-2.5 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                      required
                    >
                      <option value="">Select Group...</option>
                      {config.groups.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                    <select 
                      value={stmtForm.location} 
                      onChange={e => setStmtForm({...stmtForm, location: e.target.value})}
                      className="w-full p-2.5 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                      disabled={!stmtForm.group}
                      required
                    >
                      <option value="">Select Location...</option>
                      {locationOptions.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                   <div className="md:col-span-1">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Task Done</label>
                      <select 
                        value={stmtForm.task} 
                        onChange={e => setStmtForm({...stmtForm, task: e.target.value})}
                        className="w-full p-2.5 bg-gray-50 border rounded-lg focus:ring-2 focus:ring-indigo-500"
                        required
                      >
                        <option value="">Select Task...</option>
                        {config.tasks.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                   </div>
                   <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                      <input type="time" value={stmtForm.startTime} onChange={e => setStmtForm({...stmtForm, startTime: e.target.value})} className="w-full p-2.5 border rounded-lg" required />
                   </div>
                   <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                      <input type="time" value={stmtForm.endTime} onChange={e => setStmtForm({...stmtForm, endTime: e.target.value})} className="w-full p-2.5 border rounded-lg" required />
                   </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Query / Issue</label>
                  <input type="text" value={stmtForm.query} onChange={e => setStmtForm({...stmtForm, query: e.target.value})} className="w-full p-2.5 border rounded-lg" placeholder="Short description of any query..." />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Detailed Notes</label>
                  <textarea 
                    value={stmtForm.notes}
                    onChange={e => setStmtForm({...stmtForm, notes: e.target.value})}
                    rows={3}
                    className="w-full p-2.5 border rounded-lg"
                    placeholder="Additional details..."
                  />
                </div>

                <div className="flex justify-end pt-4">
                  <button type="submit" className="px-8 py-2.5 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition shadow-sm flex items-center gap-2">
                    <Save size={18} /> Submit Log
                  </button>
                </div>
              </form>
            </div>

            {/* Admin Export Controls */}
            {currentUser.role === 'ADMIN' && (
              <div className="bg-gradient-to-r from-gray-50 to-white rounded-xl shadow-sm border p-6 flex flex-col md:flex-row items-end gap-6">
                <div className="flex-1">
                  <h3 className="font-bold text-gray-800 flex items-center gap-2 mb-4">
                     <Download size={18} className="text-indigo-600" /> Admin Export Controls
                  </h3>
                  <div className="flex flex-wrap items-end gap-4">
                     <div>
                       <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Date Range</label>
                       <select 
                         value={stmtExportRange}
                         onChange={e => setStmtExportRange(e.target.value as DateRange)}
                         className="p-2 border rounded-lg bg-white text-sm w-40 focus:ring-2 focus:ring-indigo-500"
                       >
                         <option value="TODAY">Today</option>
                         <option value="WEEK">Last 7 Days</option>
                         <option value="MONTH">Last 30 Days</option>
                         <option value="CUSTOM">Custom Range</option>
                       </select>
                     </div>
                     {stmtExportRange === 'CUSTOM' && (
                       <>
                         <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Start</label>
                            <input type="date" value={stmtCustomStart} onChange={e => setStmtCustomStart(e.target.value)} className="p-2 border rounded-lg text-sm" />
                         </div>
                         <div>
                            <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">End</label>
                            <input type="date" value={stmtCustomEnd} onChange={e => setStmtCustomEnd(e.target.value)} className="p-2 border rounded-lg text-sm" />
                         </div>
                       </>
                     )}
                     <button 
                       onClick={() => handleExport('STATEMENT')}
                       className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition shadow-sm"
                     >
                       Export Excel
                     </button>
                  </div>
                </div>
              </div>
            )}

             {/* Inline Report Table */}
             <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
              <div className="px-6 py-4 bg-gray-50 border-b flex items-center justify-between">
                <h3 className="font-bold text-gray-700">
                  {currentUser.role === 'ADMIN' ? 'All Statement Logs' : 'My Statement Logs'}
                </h3>
                <span className="text-xs text-gray-500">Showing {statementLogs.length} records</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-white text-xs uppercase text-gray-500 font-semibold border-b">
                    <tr>
                      <th className="px-6 py-3">Date</th>
                      <th className="px-6 py-3">Agent</th>
                      <th className="px-6 py-3">Group</th>
                      <th className="px-6 py-3">Location</th>
                      <th className="px-6 py-3">Task</th>
                      <th className="px-6 py-3">Start</th>
                      <th className="px-6 py-3">End</th>
                      <th className="px-6 py-3">Query</th>
                      <th className="px-6 py-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {statementLogs.map(log => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="px-6 py-3 text-gray-500">{new Date(log.timestamp).toLocaleDateString()}</td>
                        <td className="px-6 py-3 font-medium text-indigo-700">{getUserName(log.userId)}</td>
                        <td className="px-6 py-3 font-medium text-gray-900">{log.group}</td>
                        <td className="px-6 py-3 text-gray-700">{log.location}</td>
                        <td className="px-6 py-3 text-gray-700">{log.task}</td>
                        <td className="px-6 py-3 text-gray-600">{log.startTime}</td>
                        <td className="px-6 py-3 text-gray-600">{log.endTime}</td>
                        <td className="px-6 py-3 text-gray-500 italic truncate max-w-xs">{log.query || '-'}</td>
                        <td className="px-6 py-3 text-gray-500 italic truncate max-w-xs">{log.notes || '-'}</td>
                      </tr>
                    ))}
                    {statementLogs.length === 0 && (
                      <tr><td colSpan={9} className="p-8 text-center text-gray-400">No logs found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* === CONFIGURATION === */}
        {activeTab === 'CONFIG' && currentUser.role === 'ADMIN' && (
          <div className="bg-white rounded-xl shadow-sm border p-8 mx-auto w-full">
            <h2 className="text-lg font-bold text-gray-800 mb-6 border-b pb-2 flex items-center gap-2">
              <Settings size={20} /> Configuration
            </h2>
            
            <div className="flex flex-col lg:flex-row gap-8">
              
              {/* Left Column: Tasks & Bulk Import */}
              <div className="lg:w-1/3 space-y-8">
                
                {/* Bulk Import */}
                <div className="bg-gray-50 p-6 rounded-xl border">
                  <h3 className="font-bold text-gray-800 mb-2">Bulk Import</h3>
                  <p className="text-xs text-gray-500 mb-4">
                    Upload an Excel file (.xlsx) with columns: <strong>Restaurant Group</strong>, <strong>Location</strong>, and <strong>Task</strong> to overwrite configuration.
                  </p>
                  <label className="cursor-pointer bg-white hover:bg-gray-100 text-gray-700 font-medium py-2 px-4 rounded-lg flex items-center justify-center gap-2 border border-gray-300 transition text-sm w-full">
                    <Upload size={16} /> Choose Excel File
                    <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleConfigUpload} />
                  </label>
                </div>

                {/* Tasks Manager */}
                <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
                  <div className="bg-gray-50 px-4 py-3 border-b flex justify-between items-center">
                    <h3 className="font-bold text-gray-700">Tasks</h3>
                    <span className="text-xs bg-gray-200 px-2 py-0.5 rounded-full">{config.tasks.length}</span>
                  </div>
                  <div className="p-4 border-b">
                     <div className="flex gap-2">
                       <input 
                         type="text" 
                         value={newTaskInput} 
                         onChange={e => setNewTaskInput(e.target.value)} 
                         placeholder="New Task Name" 
                         className="flex-1 p-2 text-sm border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                       />
                       <button onClick={handleAddTask} className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"><Plus size={18} /></button>
                     </div>
                  </div>
                  <div className="max-h-[400px] overflow-y-auto custom-scrollbar p-2">
                    {config.tasks.map(task => (
                      <div key={task} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded group">
                        <span className="text-sm text-gray-700">{task}</span>
                        <button onClick={() => handleDeleteTask(task)} className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Groups & Locations (Master Detail) */}
              <div className="lg:w-2/3 grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Groups List */}
                <div className="bg-white border rounded-xl overflow-hidden shadow-sm flex flex-col h-[600px]">
                  <div className="bg-gray-50 px-4 py-3 border-b flex justify-between items-center">
                    <h3 className="font-bold text-gray-700">Restaurant Groups</h3>
                    <span className="text-xs bg-gray-200 px-2 py-0.5 rounded-full">{config.groups.length}</span>
                  </div>
                  <div className="p-4 border-b">
                     <div className="flex gap-2">
                       <input 
                         type="text" 
                         value={newGroupInput} 
                         onChange={e => setNewGroupInput(e.target.value)} 
                         placeholder="New Group Name" 
                         className="flex-1 p-2 text-sm border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                       />
                       <button onClick={handleAddGroup} className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"><Plus size={18} /></button>
                     </div>
                  </div>
                  <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                    {config.groups.map(group => (
                      <div 
                        key={group} 
                        onClick={() => setSelectedConfigGroup(group)}
                        className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition ${
                          selectedConfigGroup === group ? 'bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm' : 'hover:bg-gray-50 text-gray-700'
                        }`}
                      >
                        <span className="text-sm font-medium truncate">{group}</span>
                        <div className="flex items-center gap-1">
                           {selectedConfigGroup === group && <ChevronRight size={16} className="text-indigo-400" />}
                           <button 
                             onClick={(e) => { e.stopPropagation(); handleDeleteGroup(group); }} 
                             className="p-1 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded"
                           >
                             <Trash2 size={14} />
                           </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Locations List */}
                <div className="bg-white border rounded-xl overflow-hidden shadow-sm flex flex-col h-[600px]">
                  <div className="bg-gray-50 px-4 py-3 border-b flex justify-between items-center">
                    <h3 className="font-bold text-gray-700">Locations</h3>
                    <span className="text-xs bg-gray-200 px-2 py-0.5 rounded-full">
                      {selectedConfigGroup ? (config.locations[selectedConfigGroup]?.length || 0) : 0}
                    </span>
                  </div>
                  
                  {selectedConfigGroup ? (
                    <>
                      <div className="p-4 border-b bg-indigo-50/30">
                         <div className="text-xs font-semibold text-indigo-600 mb-2 uppercase tracking-wide">
                            Managing: {selectedConfigGroup}
                         </div>
                         <div className="flex gap-2">
                           <input 
                             type="text" 
                             value={newLocationInput} 
                             onChange={e => setNewLocationInput(e.target.value)} 
                             placeholder="New Location" 
                             className="flex-1 p-2 text-sm border rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                           />
                           <button onClick={handleAddLocation} className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"><Plus size={18} /></button>
                         </div>
                      </div>
                      <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
                        {config.locations[selectedConfigGroup]?.length > 0 ? (
                          config.locations[selectedConfigGroup].map(loc => (
                            <div key={loc} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded group">
                              <span className="text-sm text-gray-700">{loc}</span>
                              <button onClick={() => handleDeleteLocation(loc)} className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          ))
                        ) : (
                          <div className="h-full flex flex-col items-center justify-center text-gray-400 p-8 text-center">
                            <Briefcase size={32} className="mb-2 opacity-20" />
                            <p className="text-sm">No locations yet.</p>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-8 text-center">
                      <ArrowLeft size={32} className="mb-4 opacity-20" />
                      <p className="text-sm font-medium">Select a Restaurant Group<br/>to manage locations.</p>
                    </div>
                  )}
                </div>

              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default WorkTrackerApp;
