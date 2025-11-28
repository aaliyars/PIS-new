
import { InvoiceWorkLog, StatementWorkLog, TrackerConfig } from '../types';

const STORAGE_KEY_INVOICE_LOGS = 'work_tracker_invoice_logs';
const STORAGE_KEY_STATEMENT_LOGS = 'work_tracker_statement_logs';
const STORAGE_KEY_CONFIG = 'work_tracker_config';

const DEFAULT_TASKS = [
  'Statement Reconciliation',
  'Missing Invoice Request',
  'Vendor Payment Inquiry',
  'Statement Upload',
  'General Query'
];

const DEFAULT_CONFIG: TrackerConfig = {
  groups: [],
  locations: {},
  tasks: DEFAULT_TASKS
};

export const workTrackerService = {
  // --- Config Management ---
  getConfig: (): TrackerConfig => {
    const saved = localStorage.getItem(STORAGE_KEY_CONFIG);
    return saved ? JSON.parse(saved) : DEFAULT_CONFIG;
  },

  saveConfig: (config: TrackerConfig) => {
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
  },

  // --- Invoice Logs ---
  getInvoiceLogs: (): InvoiceWorkLog[] => {
    const saved = localStorage.getItem(STORAGE_KEY_INVOICE_LOGS);
    return saved ? JSON.parse(saved) : [];
  },

  addInvoiceLog: (log: Omit<InvoiceWorkLog, 'id' | 'timestamp'>) => {
    const logs = workTrackerService.getInvoiceLogs();
    const newLog: InvoiceWorkLog = {
      ...log,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString()
    };
    logs.push(newLog);
    localStorage.setItem(STORAGE_KEY_INVOICE_LOGS, JSON.stringify(logs));
    return newLog;
  },

  // --- Statement Logs ---
  getStatementLogs: (): StatementWorkLog[] => {
    const saved = localStorage.getItem(STORAGE_KEY_STATEMENT_LOGS);
    return saved ? JSON.parse(saved) : [];
  },

  addStatementLog: (log: Omit<StatementWorkLog, 'id' | 'timestamp'>) => {
    const logs = workTrackerService.getStatementLogs();
    const newLog: StatementWorkLog = {
      ...log,
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString()
    };
    logs.push(newLog);
    localStorage.setItem(STORAGE_KEY_STATEMENT_LOGS, JSON.stringify(logs));
    return newLog;
  }
};
