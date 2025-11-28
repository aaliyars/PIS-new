import React, { useState, useEffect } from 'react';
import { 
  User, LogOut, LayoutDashboard, FileText, FileSpreadsheet, 
  Briefcase, Clock, Users, ChevronRight, Activity, 
  CheckCircle, Copy, AlertCircle, Timer, Zap, Quote,
  Upload, PieChart, PenTool, Layers
} from 'lucide-react';
import { User as UserType, AppView } from '../types';
import { workTrackerService } from '../services/workTrackerService';
import { timeLogService } from '../services/timeLogService';
import { authService } from '../services/authService';

interface DashboardProps {
  user: UserType;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ user, onNavigate, onLogout }) => {
  const [stats, setStats] = useState({
    processed: 0,
    attached: 0,
    edited: 0,
    duplicate: 0,
    statementHours: 0,
    statementsReconciled: 0,
    hoursWorked: 0,
  });

  useEffect(() => {
    calculateStats();
    // Refresh stats every minute
    const interval = setInterval(calculateStats, 60000);
    return () => clearInterval(interval);
  }, [user]);

  const calculateStats = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const allUsers = authService.getUsers();
    
    // Determine scope: Admin sees all, User sees self
    const targetUserIds = user.role === 'ADMIN' 
      ? allUsers.map(u => u.id)
      : [user.id];

    // 1. Invoice Stats (Work Tracker)
    const allInvLogs = workTrackerService.getInvoiceLogs();
    const todayInvLogs = allInvLogs.filter(log => {
      const logDate = new Date(log.timestamp).toISOString().split('T')[0];
      return logDate === todayStr && targetUserIds.includes(log.userId);
    });

    const processed = todayInvLogs.reduce((acc, log) => acc + (log.processedCount || 0), 0);
    const attached = todayInvLogs.reduce((acc, log) => acc + (log.attachedCount || 0), 0);
    const edited = todayInvLogs.reduce((acc, log) => acc + (log.editedCount || 0), 0);
    const duplicate = todayInvLogs.reduce((acc, log) => acc + (log.duplicateCount || 0), 0);

    // 2. Statement Stats (Work Tracker)
    const allStmtLogs = workTrackerService.getStatementLogs();
    const todayStmtLogs = allStmtLogs.filter(log => {
      const logDate = new Date(log.timestamp).toISOString().split('T')[0];
      return logDate === todayStr && targetUserIds.includes(log.userId);
    });

    let stmtMinutes = 0;
    todayStmtLogs.forEach(log => {
      if (log.startTime && log.endTime) {
        const [h1, m1] = log.startTime.split(':').map(Number);
        const [h2, m2] = log.endTime.split(':').map(Number);
        const start = h1 * 60 + m1;
        const end = h2 * 60 + m2;
        if (end > start) stmtMinutes += (end - start);
      }
    });

    // 3. Time Log Stats (TimeDesk)
    let totalWorkedMs = 0;
    targetUserIds.forEach(uid => {
      const log = timeLogService.getTodayLog(uid);
      if (log) {
        const start = new Date(log.startTime).getTime();
        const end = log.endTime ? new Date(log.endTime).getTime() : Date.now();
        let breakMs = 0;
        log.breaks.forEach(b => {
          const bStart = new Date(b.startTime).getTime();
          const bEnd = b.endTime ? new Date(b.endTime).getTime() : Date.now();
          breakMs += (bEnd - bStart);
        });
        totalWorkedMs += Math.max(0, end - start - breakMs);
      }
    });

    setStats({
      processed,
      attached,
      edited,
      duplicate,
      statementHours: stmtMinutes / 60,
      statementsReconciled: todayStmtLogs.length,
      hoursWorked: totalWorkedMs / (1000 * 60 * 60)
    });
  };

  // Productivity Rates Calculations
  const processedRate = stats.hoursWorked > 0 ? (stats.processed / stats.hoursWorked).toFixed(1) : '0';
  const attachedRate = stats.hoursWorked > 0 ? (stats.attached / stats.hoursWorked).toFixed(1) : '0';

  const AppCard = ({ icon: Icon, title, desc, view, colorClass }: any) => (
    <button 
      onClick={() => onNavigate(view)}
      className="w-full text-left bg-white p-4 rounded-xl border border-gray-100 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all group flex items-start gap-4"
    >
      <div className={`p-3 rounded-lg bg-gray-50 group-hover:bg-white border border-gray-100 group-hover:scale-110 transition-all ${colorClass}`}>
        <Icon size={20} />
      </div>
      <div>
        <h3 className="font-bold text-gray-800 text-sm">{title}</h3>
        <p className="text-xs text-gray-500 mt-1 leading-relaxed">{desc}</p>
      </div>
    </button>
  );

  const StatTile = ({ label, value, icon: Icon, color, bg }: any) => (
    <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-5 hover:shadow-md transition-shadow">
       <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${bg} ${color}`}>
          <Icon size={20} />
       </div>
       <div>
         <p className="text-xs font-medium text-gray-500 mb-0.5">{label}</p>
         <h3 className="text-2xl font-bold text-gray-800">{value}</h3>
       </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-white font-sans overflow-hidden">
      
      {/* --- SIDEBAR --- */}
      <aside className="w-80 bg-white border-r border-gray-100 flex flex-col z-20 hidden md:flex">
        {/* Brand */}
        <div className="h-20 flex items-center px-8 border-b border-gray-50">
           <div className="bg-blue-600 p-1.5 rounded-lg mr-3 shadow-sm">
             <span className="text-white font-bold text-lg">P</span>
           </div>
           <span className="font-bold text-xl text-gray-800 tracking-tight">Provident <span className="text-blue-500">India Services</span></span>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
          {/* Applications Section */}
          <div>
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4 px-1">Applications</h4>
            <div className="space-y-3">
              <AppCard 
                icon={Upload} 
                title="InvoiceAI" 
                desc="Extract, review & export invoice data."
                view="WORK_INVOICES"
                colorClass="text-blue-600"
              />
              <AppCard 
                icon={FileSpreadsheet} 
                title="ReconcilePro" 
                desc="Match statements with raw data."
                view="STATEMENT_RECONCILIATION"
                colorClass="text-emerald-600"
              />
              <AppCard 
                icon={Clock} 
                title="TimeDesk" 
                desc="Hours, Breaks, Leave & WFH."
                view="TIME_LOG"
                colorClass="text-amber-600"
              />
              <AppCard 
                icon={Briefcase} 
                title="WorkSpace" 
                desc="Log daily tasks & activities."
                view="WORK_TRACKER"
                colorClass="text-purple-600"
              />
            </div>
          </div>

          {/* Administration Section */}
          {user.role === 'ADMIN' && (
            <div>
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4 px-1">Administration</h4>
              <div className="space-y-3">
                <AppCard 
                  icon={Users} 
                  title="ManageHub" 
                  desc="Control access & accounts."
                  view="USER_MANAGEMENT"
                  colorClass="text-gray-700"
                />
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* --- MAIN CONTENT --- */}
      <main className="flex-1 flex flex-col h-full overflow-hidden bg-gray-50/50">
        
        {/* Top Header */}
        <header className="h-20 bg-white border-b border-gray-100 flex items-center justify-between md:justify-end px-8 shrink-0">
           {/* Mobile Menu Button Placeholder (if needed in future) */}
           <div className="md:hidden font-bold text-gray-800">Provident IS</div>

           <div className="flex items-center gap-4">
              <div className="flex flex-col items-end mr-2">
                 <span className="text-sm font-bold text-gray-700">{user.username}</span>
                 <span className="text-xs text-gray-400 font-medium uppercase">{user.role}</span>
              </div>
              <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-sm shadow-inner">
                {user.username.charAt(0).toUpperCase()}
              </div>
              <button 
                onClick={onLogout} 
                className="p-2 hover:bg-red-50 rounded-full text-gray-400 hover:text-red-500 transition"
                title="Logout"
              >
                <LogOut size={18} />
              </button>
           </div>
        </header>

        {/* Dashboard Canvas */}
        <div className="flex-1 overflow-y-auto p-8 md:p-10 space-y-8">
          
          <div className="flex items-center gap-4">
            <h1 className="text-3xl font-bold text-gray-900">Today's Analysis</h1>
            <span className="px-3 py-1 bg-indigo-50 text-indigo-600 text-sm font-medium rounded-lg border border-indigo-100 shadow-sm hidden sm:inline-block">
               {new Date().toLocaleDateString()}
            </span>
            <span className="px-3 py-1 bg-green-50 text-green-600 text-xs font-bold rounded-full border border-green-100 flex items-center gap-1 shadow-sm">
               <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div> Cloud Active
            </span>
          </div>
          <p className="text-gray-500 -mt-6">
            {user.role === 'ADMIN' 
              ? "Overview of all team performance and metrics for today." 
              : "Your Performance today."
            }
          </p>

          {/* Analysis Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
               
             {/* Row 1: Time Stats */}
             <StatTile 
               label="Work Hours Today" 
               value={stats.hoursWorked.toFixed(1)} 
               icon={Clock} 
               bg="bg-blue-50" 
               color="text-blue-600" 
             />
             <StatTile 
               label="Statement Hrs Today" 
               value={stats.statementHours.toFixed(1)} 
               icon={Timer} 
               bg="bg-teal-50" 
               color="text-teal-600" 
             />
             <StatTile 
               label="Statements Reconciled" 
               value={stats.statementsReconciled} 
               icon={FileSpreadsheet} 
               bg="bg-emerald-50" 
               color="text-emerald-600" 
             />

             {/* Row 2: Invoice Stats */}
             <StatTile 
               label="Processed Today" 
               value={stats.processed} 
               icon={FileText} 
               bg="bg-indigo-50" 
               color="text-indigo-600" 
             />
             <StatTile 
               label="Attached Today" 
               value={stats.attached} 
               icon={Copy} 
               bg="bg-pink-50" 
               color="text-pink-600" 
             />
             <StatTile 
               label="Edited Today" 
               value={stats.edited} 
               icon={PenTool} 
               bg="bg-orange-50" 
               color="text-orange-600" 
             />

             {/* Row 3: Exceptions */}
             <StatTile 
               label="Duplicate Today" 
               value={stats.duplicate} 
               icon={Layers} 
               bg="bg-red-50" 
               color="text-red-600" 
             />
          </div>

          {/* Productivity Rate (Full Width Below Analysis) */}
          <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm relative overflow-hidden">
             {/* Background blob decoration */}
             <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 opacity-50 pointer-events-none"></div>

             <div className="relative z-10">
               <div className="flex items-center gap-3 mb-8">
                 <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                    <Zap size={20} fill="currentColor" />
                 </div>
                 <h3 className="font-bold text-gray-900 text-lg">Productivity Rate (Today)</h3>
               </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div>
                     <div className="flex items-center gap-4 mb-2">
                       <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-lg shadow-sm">
                         {processedRate}
                       </div>
                       <div>
                         <p className="font-bold text-gray-800 text-lg">Invoices Processed / Hour</p>
                         <p className="text-sm text-gray-400">Based on Today's Work Log & Hours</p>
                       </div>
                     </div>
                     <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden mt-4">
                        <div className="h-full bg-blue-500 rounded-full transition-all duration-1000" style={{ width: `${Math.min(Number(processedRate) * 2, 100)}%` }}></div>
                     </div>
                  </div>

                  <div>
                     <div className="flex items-center gap-4 mb-2">
                       <div className="w-12 h-12 rounded-full bg-pink-100 text-pink-600 flex items-center justify-center font-bold text-lg shadow-sm">
                         {attachedRate}
                       </div>
                       <div>
                         <p className="font-bold text-gray-800 text-lg">Invoices Attached / Hour</p>
                         <p className="text-sm text-gray-400">Based on Today's Work Log & Hours</p>
                       </div>
                     </div>
                     <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden mt-4">
                        <div className="h-full bg-pink-500 rounded-full transition-all duration-1000" style={{ width: `${Math.min(Number(attachedRate) * 2, 100)}%` }}></div>
                     </div>
                  </div>
               </div>
             </div>
          </div>

        </div>

      </main>
    </div>
  );
};

export default Dashboard;
