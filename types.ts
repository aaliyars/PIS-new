
export enum InvoiceStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  REVIEW = 'REVIEW',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface LineItem {
  id: string; // Internal ID for UI keys
  itemCode: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface InvoiceData {
  id: string;
  fileName: string;
  fileType: string;
  fileData: string; // Base64
  status: InvoiceStatus;
  
  // Extracted Fields
  vendorName: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: number;
  shipToName: string;
  
  // Line Items
  hasLineItems: boolean; // Whether we TRIED to extract line items
  lineItems: LineItem[];
  
  errorMessage?: string;
  isConfirmed: boolean;
}

export interface VendorTemplate {
  vendorName: string;
  alwaysExtractLineItems: boolean;
  // In a real app, this might include field mapping logic
}

export interface ExtractionRequest {
  base64Data: string;
  mimeType: string;
  extractLineItems: boolean;
}

// --- Auth Types ---

export type UserRole = 'ADMIN' | 'USER';

export interface User {
  id: string;
  username: string;
  password?: string; // In a real app, this would be hashed. Storing plain for mock demo.
  role: UserRole;
  createdAt: string;
}

export type AppView = 'LOGIN' | 'DASHBOARD' | 'WORK_INVOICES' | 'USER_MANAGEMENT' | 'STATEMENT_RECONCILIATION' | 'TIME_LOG' | 'WORK_TRACKER';

// --- Reconciliation Types ---

export interface StatementItem {
  invoiceNumber: string;
  invoiceDate: string;
  amount: number;
}

export interface RawDataItem {
  Number: string; // Invoice Number
  ApprovalStatus: string;
  Amount: number | string;
  CreatedBy: string;
  CreatedOn: string;
  [key: string]: any; // Allow other columns
}

export interface ReconciliationResult {
  id: string;
  // From Statement
  stmtInvoiceNumber: string;
  stmtInvoiceDate: string;
  stmtAmount: number;
  
  // From Raw Data
  rawApprovalStatus: string;
  rawAmount: number | string;
  rawCreatedBy: string;
  rawCreatedOn: string;
  
  // Status
  status: 'MATCHED' | 'MISSING_IN_R365' | 'AMOUNT_MISMATCH';
}

// --- Time Log & Leave Types ---

export interface TimeBreak {
  startTime: string; // ISO string
  endTime?: string; // ISO string
}

export interface TimeLog {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // ISO string
  endTime?: string; // ISO string
  breaks: TimeBreak[];
  isLate?: boolean;
}

export type LeaveType = 'LEAVE' | 'WFH' | 'ABSENT';
export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface LeaveRequest {
  id: string;
  userId: string;
  type: LeaveType;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason: string;
  status: RequestStatus;
  adminComment?: string;
  createdAt: string;
}

// --- Work Tracker Types ---

export interface TrackerConfig {
  groups: string[]; // List of Restaurant Groups
  locations: Record<string, string[]>; // Map of Group -> [Locations]
  tasks: string[]; // List of available tasks
}

export interface InvoiceWorkLog {
  id: string;
  userId: string;
  timestamp: string;
  group: string;
  location: string;
  processedCount: number;
  attachedCount: number;
  editedCount: number;
  duplicateCount: number;
  query: string;
}

export interface StatementWorkLog {
  id: string;
  userId: string;
  timestamp: string;
  group: string;
  location: string;
  task: string;
  query: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  notes: string;
}
