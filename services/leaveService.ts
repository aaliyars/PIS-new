
import { LeaveRequest, LeaveType, RequestStatus } from '../types';

const STORAGE_KEY_LEAVES = 'leave_requests';

export const leaveService = {
  getRequests: (): LeaveRequest[] => {
    const saved = localStorage.getItem(STORAGE_KEY_LEAVES);
    return saved ? JSON.parse(saved) : [];
  },

  saveRequests: (requests: LeaveRequest[]) => {
    localStorage.setItem(STORAGE_KEY_LEAVES, JSON.stringify(requests));
  },

  createRequest: (userId: string, type: LeaveType, startDate: string, endDate: string, reason: string): LeaveRequest => {
    const requests = leaveService.getRequests();
    
    // Basic validation to prevent overlapping requests for same user could be added here
    
    const newRequest: LeaveRequest = {
      id: crypto.randomUUID(),
      userId,
      type,
      startDate,
      endDate,
      reason,
      status: 'PENDING',
      createdAt: new Date().toISOString()
    };

    requests.push(newRequest);
    leaveService.saveRequests(requests);
    return newRequest;
  },

  // Admin function to forcefully mark someone as absent/leave
  markAbsent: (userId: string, date: string, reason: string = "Marked absent by Admin"): LeaveRequest => {
    const requests = leaveService.getRequests();
    
    const newRequest: LeaveRequest = {
      id: crypto.randomUUID(),
      userId,
      type: 'LEAVE', // Or 'ABSENT' if strictly distinguished
      startDate: date,
      endDate: date,
      reason: reason,
      status: 'APPROVED', // Auto-approved
      adminComment: 'System generated absence',
      createdAt: new Date().toISOString()
    };

    requests.push(newRequest);
    leaveService.saveRequests(requests);
    return newRequest;
  },

  updateRequest: (id: string, updates: Partial<LeaveRequest>) => {
    const requests = leaveService.getRequests();
    const index = requests.findIndex(r => r.id === id);
    if (index === -1) throw new Error("Request not found");

    requests[index] = { ...requests[index], ...updates };
    leaveService.saveRequests(requests);
  },

  getUserRequests: (userId: string): LeaveRequest[] => {
    return leaveService.getRequests()
      .filter(r => r.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  getAllRequests: (): LeaveRequest[] => {
    return leaveService.getRequests()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // Calculate approved leave days for the current year (Jan 1 - Dec 31)
  getYearlyLeaveCount: (userId: string): number => {
    const requests = leaveService.getRequests();
    const currentYear = new Date().getFullYear();
    const startOfYear = new Date(currentYear, 0, 1);
    const endOfYear = new Date(currentYear, 11, 31);

    const approvedLeaves = requests.filter(r => 
      r.userId === userId && 
      (r.type === 'LEAVE' || r.type === 'ABSENT') && 
      r.status === 'APPROVED'
    );

    let totalDays = 0;

    approvedLeaves.forEach(req => {
      const start = new Date(req.startDate);
      const end = new Date(req.endDate);

      // Simple day counting loop
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
         if (d >= startOfYear && d <= endOfYear) {
           // Optional: Exclude weekends here if needed. Assuming all days count for now.
           totalDays++;
         }
      }
    });

    return totalDays;
  },

  getEmployeesOnLeaveToday: (): string[] => {
    const today = new Date().toISOString().split('T')[0];
    const requests = leaveService.getRequests();
    
    const activeLeaves = requests.filter(r => 
       r.status === 'APPROVED' && 
       r.startDate <= today && 
       r.endDate >= today
    );

    // Return unique user IDs
    return Array.from(new Set(activeLeaves.map(r => r.userId)));
  }
};
