
import { TimeLog, TimeBreak } from '../types';

const STORAGE_KEY_LOGS = 'time_logs';

export const timeLogService = {
  getLogs: (): TimeLog[] => {
    const logsStr = localStorage.getItem(STORAGE_KEY_LOGS);
    return logsStr ? JSON.parse(logsStr) : [];
  },

  saveLogs: (logs: TimeLog[]) => {
    localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs));
  },

  getTodayLog: (userId: string): TimeLog | undefined => {
    const logs = timeLogService.getLogs();
    const today = new Date().toISOString().split('T')[0];
    return logs.find(l => l.userId === userId && l.date === today);
  },

  clockIn: (userId: string): TimeLog => {
    const logs = timeLogService.getLogs();
    const today = new Date().toISOString().split('T')[0];
    
    // Check if already clocked in
    const existing = logs.find(l => l.userId === userId && l.date === today);
    if (existing) return existing;

    const now = new Date();
    // Check if late (After 10:30 AM)
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const isLate = hours > 10 || (hours === 10 && minutes > 30);

    const newLog: TimeLog = {
      id: crypto.randomUUID(),
      userId,
      date: today,
      startTime: now.toISOString(),
      breaks: [],
      isLate: isLate
    };

    logs.push(newLog);
    timeLogService.saveLogs(logs);
    return newLog;
  },

  clockOut: (userId: string): TimeLog => {
    const logs = timeLogService.getLogs();
    const today = new Date().toISOString().split('T')[0];
    const logIndex = logs.findIndex(l => l.userId === userId && l.date === today);

    if (logIndex === -1) throw new Error("No active shift found for today.");

    const log = logs[logIndex];
    // End any active break first
    const activeBreakIndex = log.breaks.findIndex(b => !b.endTime);
    if (activeBreakIndex !== -1) {
       log.breaks[activeBreakIndex].endTime = new Date().toISOString();
    }

    log.endTime = new Date().toISOString();
    logs[logIndex] = log;
    timeLogService.saveLogs(logs);
    return log;
  },

  startBreak: (userId: string): TimeLog => {
    const logs = timeLogService.getLogs();
    const today = new Date().toISOString().split('T')[0];
    const logIndex = logs.findIndex(l => l.userId === userId && l.date === today);

    if (logIndex === -1) throw new Error("No active shift found.");

    const log = logs[logIndex];
    if (log.endTime) throw new Error("Shift already ended.");
    
    // Check if already on break
    if (log.breaks.some(b => !b.endTime)) throw new Error("Already on break.");

    log.breaks.push({ startTime: new Date().toISOString() });
    logs[logIndex] = log;
    timeLogService.saveLogs(logs);
    return log;
  },

  endBreak: (userId: string): TimeLog => {
    const logs = timeLogService.getLogs();
    const today = new Date().toISOString().split('T')[0];
    const logIndex = logs.findIndex(l => l.userId === userId && l.date === today);

    if (logIndex === -1) throw new Error("No active shift found.");

    const log = logs[logIndex];
    const breakIndex = log.breaks.findIndex(b => !b.endTime);

    if (breakIndex === -1) throw new Error("Not currently on break.");

    log.breaks[breakIndex].endTime = new Date().toISOString();
    logs[logIndex] = log;
    timeLogService.saveLogs(logs);
    return log;
  },

  // Reporting
  getLogsByDateRange: (startDate?: string, endDate?: string, userId?: string): TimeLog[] => {
    let logs = timeLogService.getLogs();

    if (userId) {
      logs = logs.filter(l => l.userId === userId);
    }

    if (startDate) {
      logs = logs.filter(l => l.date >= startDate);
    }

    if (endDate) {
      logs = logs.filter(l => l.date <= endDate);
    }

    // Sort by date desc
    return logs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }
};
