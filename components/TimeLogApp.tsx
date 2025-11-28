
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Clock, Coffee, LogOut, Calendar, Download, Check, X, Edit2, AlertCircle, Briefcase, User as UserIcon, Home, Plane, FileText } from 'lucide-react';
import { User, TimeLog, LeaveRequest, LeaveType } from '../types';
import { timeLogService } from '../services/timeLogService';
import { leaveService } from '../services/leaveService';
import { authService } from '../services/authService';
import { exportTimeLogsToExcel } from '../utils';

interface TimeLogAppProps {
  currentUser: User;
  onBack: () => void;
}

const TimeLogApp: React.FC<TimeLogAppProps> = ({ currentUser, onBack }) => {
  const [activeTab, setActiveTab] = useState<'CLOCK' | 'MY_REQUESTS' | 'MY_REPORTS' | 'ADMIN_OVERVIEW' | 'ADMIN_REQUESTS' | 'ADMIN_REPORTS'>('CLOCK');
  
  // Time Clock State
  const [todayLog, setTodayLog] = useState<TimeLog | undefined>();
  const [currentTime, setCurrentTime] = useState(new Date());

  // Request Form State
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestType, setRequestType] = useState<LeaveType>('LEAVE');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [requestError, setRequestError] = useState('');

  // Data Lists
  const [myRequests, setMyRequests] = useState<LeaveRequest[]>([]);
  const [adminRequests, setAdminRequests] = useState<LeaveRequest[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [yearlyLeaveCount, setYearlyLeaveCount] = useState(0);

  // Admin Actions State
  const [editingRequest, setEditingRequest] = useState<LeaveRequest | null>(null);
  const [markAbsentUser, setMarkAbsentUser] = useState('');
  const [markAbsentDate, setMarkAbsentDate] = useState('');

  // Reporting State
  const [reportStartDate, setReportStartDate] = useState('');
  const [reportEndDate, setReportEndDate] = useState('');
  const [reportUser, setReportUser] = useState('');

  useEffect(() => {
    // Clock Timer
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    refreshData();
  }, [currentUser, activeTab]);

  const refreshData = () => {
    setTodayLog(timeLogService.getTodayLog(currentUser.id));
    setMyRequests(leaveService.getUserRequests(currentUser.id));
    setYearlyLeaveCount(leaveService.getYearlyLeaveCount(currentUser.id));

    if (currentUser.role === 'ADMIN') {
      setAdminRequests(leaveService.getAllRequests());
      setUsers(authService.getUsers());
    }
  };

  // --- Clock Actions ---
  const handleClockIn = () => {
    timeLogService.clockIn(currentUser.id);
    refreshData();
  };

  const handleClockOut = () => {
    timeLogService.clockOut(currentUser.id);
    refreshData();
  };

  const handleStartBreak = () => {
    timeLogService.startBreak(currentUser.id);
    refreshData();
  };

  const handleEndBreak = () => {
    timeLogService.endBreak(currentUser.id);
    refreshData();
  };

  // --- Request Actions ---
  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason) {
      setRequestError("All fields are required.");
      return;
    }
    
    leaveService.createRequest(currentUser.id, requestType, startDate, endDate, reason);
    setShowRequestForm(false);
    // Reset form
    setStartDate('');
    setEndDate('');
    setReason('');
    setRequestError('');
    refreshData();
    // Switch to requests tab to see it
    if (activeTab === 'CLOCK') setActiveTab('MY_REQUESTS');
  };

  // --- Admin Actions ---
  const handleApprove = (id: string) => {
    leaveService.updateRequest(id, { status: 'APPROVED' });
    refreshData();
  };

  const handleReject = (id: string) => {
    leaveService.updateRequest(id, { status: 'REJECTED' });
    refreshData();
  };

  const handleUpdateDates = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRequest) {
      leaveService.updateRequest(editingRequest.id, {
        startDate: editingRequest.startDate,
        endDate: editingRequest.endDate,
        status: 'APPROVED' // Auto approve on edit as per common workflow, or keep pending
      });
      setEditingRequest(null);
      refreshData();
    }
  };

  const handleMarkAbsent = () => {
    if (!markAbsentUser || !markAbsentDate) return;
    leaveService.markAbsent(markAbsentUser, markAbsentDate);
    setMarkAbsentUser('');
    setMarkAbsentDate('');
    refreshData();
    alert("Leave marked successfully.");
  };

  const handleExport = (userId?: string) => {
    const logs = timeLogService.getLogsByDateRange(
      reportStartDate || undefined,
      reportEndDate || undefined,
      userId || reportUser || undefined
    );
    exportTimeLogsToExcel(logs);
  };

  // --- UI Helpers ---
  const isOnBreak = todayLog?.breaks.some(b => !b.endTime) || false;
  const isClockedOut = !!todayLog?.endTime;
  const isClockedIn = !!todayLog && !isClockedOut;

  // Determine employees status for Admin Dashboard
  const getEmployeeStatus = (u: User) => {
    const onLeave = leaveService.getEmployeesOnLeaveToday().includes(u.id);
    if (onLeave) return { status: 'LEAVE', color: 'bg-red-100 text-red-700', label: 'On Leave' };
    
    const log = timeLogService.getTodayLog(u.id);
    if (!log) return { status: 'ABSENT', color: 'bg-gray-100 text-gray-500', label: 'Not Clocked In' };
    if (log.endTime) return { status: 'DONE', color: 'bg-blue-100 text-blue-700', label: 'Clocked Out' };
    
    const onBreak = log.breaks.some(b => !b.endTime);
    if (onBreak) return { status: 'BREAK', color: 'bg-amber-100 text-amber-700', label: 'On Break' };
    
    return { status: 'ACTIVE', color: 'bg-green-100 text-green-700', label: 'Active' };
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white border-b shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
             <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition">
               <ArrowLeft size={20} />
             </button>
             <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
               <Clock className="text-indigo-600" /> Time & Leaves
             </h1>
          </div>
          <div className="flex gap-2 text-sm font-medium overflow-x-auto">
             {currentUser.role === 'ADMIN' && (
               <>
                 <button onClick={() => setActiveTab('ADMIN_OVERVIEW')} className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${activeTab === 'ADMIN_OVERVIEW' ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-gray-100'}`}>Overview</button>
                 <button onClick={() => setActiveTab('ADMIN_REQUESTS')} className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${activeTab === 'ADMIN_REQUESTS' ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-gray-100'}`}>Approvals</button>
                 <button onClick={() => setActiveTab('ADMIN_REPORTS')} className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${activeTab === 'ADMIN_REPORTS' ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-gray-100'}`}>Admin Reports</button>
                 <div className="w-px bg-gray-300 mx-1"></div>
               </>
             )}
             <button onClick={() => setActiveTab('CLOCK')} className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${activeTab === 'CLOCK' ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-gray-100'}`}>My Clock</button>
             <button onClick={() => setActiveTab('MY_REQUESTS')} className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${activeTab === 'MY_REQUESTS' ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-gray-100'}`}>My Requests</button>
             <button onClick={() => setActiveTab('MY_REPORTS')} className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${activeTab === 'MY_REPORTS' ? 'bg-indigo-100 text-indigo-700' : 'hover:bg-gray-100'}`}>My Reports</button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        
        {/* === EMPLOYEE: CLOCK VIEW === */}
        {activeTab === 'CLOCK' && (
          <div className="flex flex-col items-center justify-center py-12 gap-8">
            <div className="bg-white rounded-2xl shadow-sm border p-12 text-center w-full max-w-lg relative overflow-hidden">
              
              {todayLog?.isLate && (
                <div className="absolute top-4 right-4 bg-red-100 text-red-700 border border-red-200 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                  Late Arrival
                </div>
              )}

              <h2 className="text-gray-500 font-medium mb-2 uppercase tracking-wide">Current Time</h2>
              <div className="text-6xl font-mono font-bold text-gray-800 mb-8">
                {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                {!isClockedIn ? (
                   <button 
                     onClick={handleClockIn} 
                     disabled={isClockedOut}
                     className="col-span-2 py-4 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-lg shadow-lg shadow-green-200 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                   >
                     <Clock /> {isClockedOut ? 'Shift Completed' : 'Clock In'}
                   </button>
                ) : (
                  <>
                     <button 
                       onClick={isOnBreak ? handleEndBreak : handleStartBreak}
                       className={`py-4 rounded-xl font-bold text-lg shadow-lg transition flex items-center justify-center gap-2 ${
                         isOnBreak ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-200' : 'bg-amber-100 hover:bg-amber-200 text-amber-800'
                       }`}
                     >
                       <Coffee /> {isOnBreak ? 'End Break' : 'Start Break'}
                     </button>
                     <button 
                       onClick={handleClockOut}
                       className="py-4 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-lg shadow-lg shadow-red-200 transition flex items-center justify-center gap-2"
                     >
                       <LogOut /> Clock Out
                     </button>
                  </>
                )}
              </div>

              {/* Status Text */}
              <div className="mt-8 p-4 bg-gray-50 rounded-lg text-sm text-gray-600">
                {isClockedOut ? (
                  <span>You clocked out at <strong>{new Date(todayLog!.endTime!).toLocaleTimeString()}</strong></span>
                ) : isClockedIn ? (
                  <span>You clocked in at <strong>{new Date(todayLog!.startTime).toLocaleTimeString()}</strong></span>
                ) : (
                  <span>You haven't clocked in yet today.</span>
                )}
              </div>
            </div>

            {/* Leave Balance Card */}
            <div className="bg-white rounded-xl shadow-sm border p-6 w-full max-w-lg flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-indigo-100 text-indigo-600 rounded-lg">
                  <Calendar size={24} />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Annual Leave Balance</h3>
                  <p className="text-gray-500 text-sm">Jan 1 - Dec 31</p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-3xl font-bold text-gray-900">{yearlyLeaveCount}</span>
                <span className="text-sm text-gray-500 block">Days Taken</span>
              </div>
            </div>
          </div>
        )}

        {/* === EMPLOYEE: REQUESTS VIEW === */}
        {activeTab === 'MY_REQUESTS' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-800">My Requests</h2>
              <button 
                onClick={() => setShowRequestForm(true)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition"
              >
                + New Request
              </button>
            </div>

            {/* Request Form Modal/Inline */}
            {showRequestForm && (
              <div className="bg-white p-6 rounded-xl border shadow-lg max-w-2xl mx-auto">
                <h3 className="font-semibold text-lg mb-4">Draft Leave/WFH Application</h3>
                <form onSubmit={handleSubmitRequest} className="space-y-4">
                  {requestError && <div className="text-red-600 text-sm bg-red-50 p-2 rounded">{requestError}</div>}
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Request Type</label>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="type" checked={requestType === 'LEAVE'} onChange={() => setRequestType('LEAVE')} />
                        <span className="flex items-center gap-1"><Plane size={16} /> Leave</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="type" checked={requestType === 'WFH'} onChange={() => setRequestType('WFH')} />
                         <span className="flex items-center gap-1"><Home size={16} /> Work From Home</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                      <input 
                        type="date" 
                        value={startDate} 
                        onChange={e => setStartDate(e.target.value)}
                        className="w-full p-2 border rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                      <input 
                        type="date" 
                        value={endDate} 
                        onChange={e => setEndDate(e.target.value)}
                        className="w-full p-2 border rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Reason (Paragraph)</label>
                    <textarea 
                      value={reason} 
                      onChange={e => setReason(e.target.value)}
                      rows={4}
                      className="w-full p-2 border rounded-lg outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="Please explain the reason for your request..."
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-2">
                    <button type="button" onClick={() => setShowRequestForm(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
                    <button type="submit" className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">Submit Application</button>
                  </div>
                </form>
              </div>
            )}

            {/* Requests List */}
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
              <table className="w-full text-left text-sm">
                 <thead className="bg-gray-50 border-b text-gray-500">
                    <tr>
                      <th className="px-6 py-3">Type</th>
                      <th className="px-6 py-3">Dates</th>
                      <th className="px-6 py-3">Reason</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3">Submitted On</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y">
                   {myRequests.map(req => (
                     <tr key={req.id}>
                       <td className="px-6 py-4 font-medium">
                         {req.type === 'LEAVE' ? 'Leave' : req.type === 'WFH' ? 'Work From Home' : 'Absent'}
                       </td>
                       <td className="px-6 py-4">
                         {req.startDate} <span className="text-gray-400 mx-1">to</span> {req.endDate}
                       </td>
                       <td className="px-6 py-4 text-gray-600 max-w-xs truncate" title={req.reason}>{req.reason}</td>
                       <td className="px-6 py-4">
                         <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                           req.status === 'APPROVED' ? 'bg-green-100 text-green-700' :
                           req.status === 'REJECTED' ? 'bg-red-100 text-red-700' :
                           'bg-yellow-100 text-yellow-700'
                         }`}>
                           {req.status}
                         </span>
                       </td>
                       <td className="px-6 py-4 text-gray-500">
                         {new Date(req.createdAt).toLocaleDateString()}
                       </td>
                     </tr>
                   ))}
                   {myRequests.length === 0 && (
                     <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-400">No requests history.</td></tr>
                   )}
                 </tbody>
              </table>
            </div>
          </div>
        )}

        {/* === EMPLOYEE: MY REPORTS VIEW === */}
        {activeTab === 'MY_REPORTS' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">My Attendance Report</h2>
            
            <div className="bg-white p-6 rounded-xl border shadow-sm flex flex-wrap gap-4 items-end">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                <input type="date" value={reportStartDate} onChange={e => setReportStartDate(e.target.value)} className="p-2 border rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                <input type="date" value={reportEndDate} onChange={e => setReportEndDate(e.target.value)} className="p-2 border rounded-lg" />
              </div>
              <button 
                onClick={() => handleExport(currentUser.id)}
                className="ml-auto flex items-center gap-2 px-6 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 shadow-sm"
              >
                <Download size={18} /> Export Excel
              </button>
            </div>

            {/* Report Table */}
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
               <table className="w-full text-left text-sm">
                 <thead className="bg-gray-50 border-b">
                   <tr>
                     <th className="px-6 py-3">Date</th>
                     <th className="px-6 py-3">Status</th>
                     <th className="px-6 py-3">Clock In</th>
                     <th className="px-6 py-3">Clock Out</th>
                     <th className="px-6 py-3">Breaks</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y">
                   {timeLogService.getLogsByDateRange(
                     reportStartDate || undefined, 
                     reportEndDate || undefined, 
                     currentUser.id
                   ).map(log => (
                     <tr key={log.id} className="hover:bg-gray-50">
                       <td className="px-6 py-4 text-gray-900 font-medium">{log.date}</td>
                       <td className="px-6 py-4">
                         {log.isLate ? (
                           <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded text-xs font-bold border border-red-200">Late</span>
                         ) : (
                           <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-xs font-bold border border-green-200">On Time</span>
                         )}
                       </td>
                       <td className="px-6 py-4 text-gray-600">{new Date(log.startTime).toLocaleTimeString()}</td>
                       <td className="px-6 py-4 text-gray-600">{log.endTime ? new Date(log.endTime).toLocaleTimeString() : 'Active'}</td>
                       <td className="px-6 py-4 text-gray-500">{log.breaks.length}</td>
                     </tr>
                   ))}
                   {timeLogService.getLogsByDateRange(reportStartDate || undefined, reportEndDate || undefined, currentUser.id).length === 0 && (
                      <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-400">No logs found for selected period.</td></tr>
                   )}
                 </tbody>
               </table>
            </div>
          </div>
        )}

        {/* === ADMIN: OVERVIEW === */}
        {activeTab === 'ADMIN_OVERVIEW' && (
          <div className="space-y-8">
            <h2 className="text-2xl font-bold text-gray-800">Today's Attendance</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
               {users.map(u => {
                 const status = getEmployeeStatus(u);
                 return (
                   <div key={u.id} className={`p-6 rounded-xl border flex items-center justify-between shadow-sm ${
                     status.status === 'LEAVE' ? 'border-red-200 bg-red-50' : 'bg-white'
                   }`}>
                     <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 font-bold">
                          {u.username.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900">{u.username}</div>
                          <div className="text-xs text-gray-500 uppercase">{u.role}</div>
                        </div>
                     </div>
                     <div className={`px-3 py-1 rounded-full text-xs font-bold ${status.color}`}>
                       {status.label}
                     </div>
                   </div>
                 )
               })}
            </div>

            <div className="border-t pt-8">
              <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                <AlertCircle className="text-red-600" size={20} /> Mark Absent / Unplanned Leave
              </h3>
              <div className="bg-white p-6 rounded-xl border shadow-sm max-w-3xl flex gap-4 items-end">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Employee</label>
                  <select 
                    value={markAbsentUser} 
                    onChange={e => setMarkAbsentUser(e.target.value)}
                    className="w-full p-2 border rounded-lg bg-white"
                  >
                    <option value="">Select Employee...</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                  </select>
                </div>
                <div className="flex-1">
                   <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                   <input 
                    type="date" 
                    value={markAbsentDate}
                    onChange={e => setMarkAbsentDate(e.target.value)}
                    className="w-full p-2 border rounded-lg"
                   />
                </div>
                <button 
                  onClick={handleMarkAbsent}
                  disabled={!markAbsentUser || !markAbsentDate}
                  className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Mark Absent
                </button>
              </div>
            </div>
          </div>
        )}

        {/* === ADMIN: MANAGE REQUESTS === */}
        {activeTab === 'ADMIN_REQUESTS' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">Pending Requests</h2>
            
            <div className="grid gap-4">
              {adminRequests.filter(r => r.status === 'PENDING').map(req => {
                const reqUser = users.find(u => u.id === req.userId);
                const isEditing = editingRequest?.id === req.id;

                return (
                  <div key={req.id} className="bg-white p-6 rounded-xl border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                     <div className="flex-1">
                       <div className="flex items-center gap-2 mb-2">
                          <span className="font-bold text-lg text-gray-900">{reqUser?.username || 'Unknown'}</span>
                          <span className={`text-xs px-2 py-0.5 rounded border ${req.type === 'WFH' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-purple-50 text-purple-700 border-purple-200'}`}>
                            Requesting {req.type}
                          </span>
                       </div>
                       
                       {isEditing ? (
                         <form onSubmit={handleUpdateDates} className="flex gap-2 items-center my-2 p-2 bg-gray-50 rounded border">
                            <input 
                              type="date" 
                              value={editingRequest.startDate}
                              onChange={e => setEditingRequest({...editingRequest, startDate: e.target.value})}
                              className="p-1 border rounded"
                            />
                            <span>to</span>
                            <input 
                              type="date" 
                              value={editingRequest.endDate}
                              onChange={e => setEditingRequest({...editingRequest, endDate: e.target.value})}
                              className="p-1 border rounded"
                            />
                            <button type="submit" className="text-xs bg-green-600 text-white px-2 py-1 rounded">Save & Approve</button>
                            <button type="button" onClick={() => setEditingRequest(null)} className="text-xs text-gray-500 hover:text-gray-700">Cancel</button>
                         </form>
                       ) : (
                         <div className="text-gray-600 font-medium">
                           {req.startDate} — {req.endDate}
                         </div>
                       )}

                       <p className="text-gray-500 mt-2 text-sm italic">"{req.reason}"</p>
                     </div>

                     <div className="flex items-center gap-2">
                       <button onClick={() => setEditingRequest(req)} className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg" title="Edit Dates">
                         <Edit2 size={18} />
                       </button>
                       <button onClick={() => handleApprove(req.id)} className="flex items-center gap-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium">
                         <Check size={16} /> Approve
                       </button>
                       <button onClick={() => handleReject(req.id)} className="flex items-center gap-1 px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 text-sm font-medium">
                         <X size={16} /> Reject
                       </button>
                     </div>
                  </div>
                )
              })}

              {adminRequests.filter(r => r.status === 'PENDING').length === 0 && (
                <div className="text-center py-12 text-gray-400 bg-white rounded-xl border border-dashed">
                  No pending requests to review.
                </div>
              )}
            </div>

            <h3 className="text-lg font-bold text-gray-700 mt-8">Recent History</h3>
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden opacity-80">
               <table className="w-full text-left text-sm">
                 <thead className="bg-gray-50 border-b">
                   <tr>
                     <th className="px-6 py-3">User</th>
                     <th className="px-6 py-3">Type</th>
                     <th className="px-6 py-3">Dates</th>
                     <th className="px-6 py-3">Status</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y">
                   {adminRequests.filter(r => r.status !== 'PENDING').slice(0, 5).map(req => {
                     const u = users.find(user => user.id === req.userId);
                     return (
                       <tr key={req.id}>
                         <td className="px-6 py-3 font-medium">{u?.username}</td>
                         <td className="px-6 py-3 text-xs">{req.type}</td>
                         <td className="px-6 py-3">{req.startDate} to {req.endDate}</td>
                         <td className="px-6 py-3">
                           <span className={`text-xs px-2 py-0.5 rounded-full ${req.status === 'APPROVED' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{req.status}</span>
                         </td>
                       </tr>
                     )
                   })}
                 </tbody>
               </table>
            </div>
          </div>
        )}

        {/* === ADMIN: REPORTS === */}
        {activeTab === 'ADMIN_REPORTS' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-800">Time Reports</h2>
            
            <div className="bg-white p-6 rounded-xl border shadow-sm flex flex-wrap gap-4 items-end">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                <input type="date" value={reportStartDate} onChange={e => setReportStartDate(e.target.value)} className="p-2 border rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                <input type="date" value={reportEndDate} onChange={e => setReportEndDate(e.target.value)} className="p-2 border rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">User (Optional)</label>
                <select value={reportUser} onChange={e => setReportUser(e.target.value)} className="p-2 border rounded-lg bg-white w-48">
                  <option value="">All Users</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                </select>
              </div>
              <button 
                onClick={() => handleExport()}
                className="ml-auto flex items-center gap-2 px-6 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 shadow-sm"
              >
                <Download size={18} /> Export Excel
              </button>
            </div>

            {/* Preview Table */}
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
               <div className="px-6 py-3 bg-gray-50 border-b text-sm font-medium text-gray-500">
                 Previewing recent logs...
               </div>
               <table className="w-full text-left text-sm">
                 <thead className="bg-white border-b">
                   <tr>
                     <th className="px-6 py-3">Date</th>
                     <th className="px-6 py-3">User</th>
                     <th className="px-6 py-3">Status</th>
                     <th className="px-6 py-3">In</th>
                     <th className="px-6 py-3">Out</th>
                     <th className="px-6 py-3">Breaks</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y">
                   {timeLogService.getLogsByDateRange(undefined, undefined, reportUser || undefined).slice(0, 10).map(log => {
                     const u = users.find(user => user.id === log.userId);
                     return (
                       <tr key={log.id}>
                         <td className="px-6 py-3">{log.date}</td>
                         <td className="px-6 py-3 font-medium">{u?.username || 'Unknown'}</td>
                         <td className="px-6 py-3">
                           {log.isLate ? (
                             <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded text-xs font-bold border border-red-200">Late</span>
                           ) : (
                             <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-xs font-bold border border-green-200">On Time</span>
                           )}
                         </td>
                         <td className="px-6 py-3 text-gray-600">{new Date(log.startTime).toLocaleTimeString()}</td>
                         <td className="px-6 py-3 text-gray-600">{log.endTime ? new Date(log.endTime).toLocaleTimeString() : 'Active'}</td>
                         <td className="px-6 py-3 text-xs text-gray-500">{log.breaks.length} break(s)</td>
                       </tr>
                     )
                   })}
                 </tbody>
               </table>
            </div>
          </div>
        )}

      </main>
    </div>
  );
};

export default TimeLogApp;
