
import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import UserManagement from './components/UserManagement';
import InvoiceWorkspace from './components/InvoiceWorkspace';
import StatementReconciliation from './components/StatementReconciliation';
import TimeLogApp from './components/TimeLogApp';
import WorkTrackerApp from './components/WorkTrackerApp';
import { authService } from './services/authService';
import { User, AppView } from './types';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<AppView>('LOGIN');

  useEffect(() => {
    // Init auth service (creates default admin if needed)
    authService.init();
    
    // Check for existing session
    const currentUser = authService.getCurrentUser();
    if (currentUser) {
      setUser(currentUser);
      setCurrentView('DASHBOARD');
    }
  }, []);

  const handleLoginSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    setCurrentView('DASHBOARD');
  };

  const handleLogout = () => {
    authService.logout();
    setUser(null);
    setCurrentView('LOGIN');
  };

  const handleNavigate = (view: AppView) => {
    setCurrentView(view);
  };

  // --- Router Logic ---

  if (!user || currentView === 'LOGIN') {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  if (currentView === 'WORK_INVOICES') {
    return <InvoiceWorkspace onBack={() => setCurrentView('DASHBOARD')} />;
  }

  if (currentView === 'STATEMENT_RECONCILIATION') {
    return <StatementReconciliation onBack={() => setCurrentView('DASHBOARD')} />;
  }

  if (currentView === 'WORK_TRACKER') {
    return <WorkTrackerApp currentUser={user} onBack={() => setCurrentView('DASHBOARD')} />;
  }

  if (currentView === 'TIME_LOG') {
    return <TimeLogApp currentUser={user} onBack={() => setCurrentView('DASHBOARD')} />;
  }

  if (currentView === 'USER_MANAGEMENT') {
    if (user.role !== 'ADMIN') {
      // Fallback if unauthorized access attempted
      setCurrentView('DASHBOARD');
      return null;
    }
    return <UserManagement onBack={() => setCurrentView('DASHBOARD')} />;
  }

  // Default to Dashboard
  return (
    <Dashboard 
      user={user} 
      onNavigate={handleNavigate} 
      onLogout={handleLogout} 
    />
  );
};

export default App;
