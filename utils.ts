
import * as XLSX from 'xlsx';
import { InvoiceData, ReconciliationResult, RawDataItem, TimeLog, TrackerConfig, InvoiceWorkLog, StatementWorkLog } from './types';
import { authService } from './services/authService';

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

export const exportToExcel = (invoices: InvoiceData[]) => {
  // Flatten data
  const flatData: any[] = [];

  invoices.forEach(inv => {
    // If we have line items and they are extracted, create a row for each
    if (inv.hasLineItems && inv.lineItems && inv.lineItems.length > 0) {
      inv.lineItems.forEach((item) => {
        flatData.push({
          "Vendor Name": inv.vendorName,
          "Ship To Name": inv.shipToName,
          "Invoice Number": inv.invoiceNumber,
          "Invoice Date": inv.invoiceDate,
          "Item Number/ SKU": item.itemCode,
          "Item Description": item.description,
          "Quantity": item.quantity,
          "Unit Price": item.rate,
          "Amount": item.amount,
          "Total Amount": inv.totalAmount
        });
      });
    } else {
      // Basic details only row
      flatData.push({
        "Vendor Name": inv.vendorName,
        "Ship To Name": inv.shipToName,
        "Invoice Number": inv.invoiceNumber,
        "Invoice Date": inv.invoiceDate,
        "Item Number/ SKU": "",
        "Item Description": "Basic Extraction Only",
        "Quantity": "",
        "Unit Price": "",
        "Amount": "",
        "Total Amount": inv.totalAmount
      });
    }
  });

  const worksheet = XLSX.utils.json_to_sheet(flatData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Invoices");
  
  // Generate filename with timestamp
  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(workbook, `Invoices_Export_${dateStr}.xlsx`);
};

export const parseCSV = (file: File): Promise<RawDataItem[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(sheet) as RawDataItem[];
        resolve(jsonData);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsBinaryString(file);
  });
};

export const exportReconciliationToExcel = (results: ReconciliationResult[]) => {
  const exportData = results.map(r => ({
    "Invoice Number (Stmt)": r.stmtInvoiceNumber,
    "Invoice Date (Stmt)": r.stmtInvoiceDate,
    "Amount (Stmt)": r.stmtAmount,
    "ApprovalStatus (R365)": r.rawApprovalStatus,
    "Amount (R365)": r.rawAmount,
    "CreatedBy (R365)": r.rawCreatedBy,
    "CreatedOn (R365)": r.rawCreatedOn,
    "Reconciliation Status": r.status === 'MISSING_IN_R365' ? "Missing in R365" : r.status
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Reconciliation Report");
  
  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(workbook, `Reconciliation_Report_${dateStr}.xlsx`);
};

// --- Time Log Export ---

const calculateDuration = (start: string, end?: string): string => {
  if (!end) return "Active";
  const diffMs = new Date(end).getTime() - new Date(start).getTime();
  const hours = Math.floor(diffMs / 3600000);
  const minutes = Math.floor((diffMs % 3600000) / 60000);
  return `${hours}h ${minutes}m`;
};

export const exportTimeLogsToExcel = (logs: TimeLog[]) => {
  const users = authService.getUsers();
  
  const data = logs.map(log => {
    const user = users.find(u => u.id === log.userId);
    
    // Calculate total break time
    let totalBreakMs = 0;
    log.breaks.forEach(b => {
      if (b.endTime) {
        totalBreakMs += new Date(b.endTime).getTime() - new Date(b.startTime).getTime();
      }
    });
    const breakHours = Math.floor(totalBreakMs / 3600000);
    const breakMinutes = Math.floor((totalBreakMs % 3600000) / 60000);
    
    // Calculate Work Duration (Total - Breaks)
    let totalDurationStr = "Active";
    if (log.endTime) {
      const totalMs = new Date(log.endTime).getTime() - new Date(log.startTime).getTime();
      const workMs = totalMs - totalBreakMs;
      const workH = Math.floor(workMs / 3600000);
      const workM = Math.floor((workMs % 3600000) / 60000);
      totalDurationStr = `${workH}h ${workM}m`;
    }

    return {
      "User": user?.username || 'Unknown',
      "Date": log.date,
      "Attendance Status": log.isLate ? 'Late' : 'On Time',
      "Clock In": new Date(log.startTime).toLocaleTimeString(),
      "Clock Out": log.endTime ? new Date(log.endTime).toLocaleTimeString() : 'Active',
      "Total Break Time": `${breakHours}h ${breakMinutes}m`,
      "Work Duration": totalDurationStr,
      "Break Count": log.breaks.length
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Time Logs");
  
  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(workbook, `TimeLogs_${dateStr}.xlsx`);
};

// --- Work Tracker Utils ---

export const parseTrackerConfig = (file: File): Promise<TrackerConfig> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet) as any[];

        const config: TrackerConfig = {
          groups: [],
          locations: {},
          tasks: []
        };

        const groupSet = new Set<string>();
        const locationMap = new Map<string, Set<string>>();
        const taskSet = new Set<string>();

        rows.forEach(row => {
          // Flexible column matching
          const group = row['Restaurant Group'] || row['Group'] || row['group'];
          const location = row['Location'] || row['location'];
          const task = row['Task'] || row['Task Done'] || row['task'];

          if (group) {
            groupSet.add(group);
            if (!locationMap.has(group)) {
              locationMap.set(group, new Set());
            }
            if (location) {
              locationMap.get(group)?.add(location);
            }
          }

          if (task) {
            taskSet.add(task);
          }
        });

        config.groups = Array.from(groupSet).sort();
        config.groups.forEach(g => {
          config.locations[g] = Array.from(locationMap.get(g) || []).sort();
        });
        
        // Only override tasks if found in excel, otherwise keep empty to let service defaults handle (or mix)
        // Here we just return found tasks. Service can merge.
        config.tasks = Array.from(taskSet).sort();

        resolve(config);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsBinaryString(file);
  });
};

export const exportWorkLogsToExcel = (logs: any[], type: 'INVOICE' | 'STATEMENT') => {
  const users = authService.getUsers();
  
  const data = logs.map(log => {
    const user = users.find(u => u.id === log.userId)?.username || 'Unknown';
    const date = new Date(log.timestamp).toLocaleDateString();
    
    if (type === 'INVOICE') {
      return {
        "Date": date,
        "Agent": user,
        "Restaurant Group": log.group,
        "Location": log.location,
        "Invoices Processed": log.processedCount,
        "Invoices Attached": log.attachedCount,
        "Invoices Edited": log.editedCount,
        "Duplicate Attached": log.duplicateCount,
        "Query": log.query
      };
    } else {
      return {
        "Date": date,
        "Agent": user,
        "Restaurant Group": log.group,
        "Location": log.location,
        "Task Done": log.task,
        "Start Time": log.startTime,
        "End Time": log.endTime,
        "Query": log.query,
        "Notes": log.notes
      };
    }
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  const sheetName = type === 'INVOICE' ? 'Invoice Tracker' : 'Statement Tracker';
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  
  const dateStr = new Date().toISOString().split('T')[0];
  XLSX.writeFile(workbook, `${sheetName.replace(' ', '_')}_Report_${dateStr}.xlsx`);
};
