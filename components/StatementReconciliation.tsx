import React, { useState } from 'react';
import { ArrowLeft, Upload, FileType, Play, Download, AlertCircle, CheckCircle, HelpCircle } from 'lucide-react';
import { fileToBase64, parseCSV, exportReconciliationToExcel } from '../utils';
import { extractStatementData } from '../services/geminiService';
import { RawDataItem, ReconciliationResult, StatementItem } from '../types';

interface StatementReconciliationProps {
  onBack: () => void;
}

const StatementReconciliation: React.FC<StatementReconciliationProps> = ({ onBack }) => {
  const [statementFile, setStatementFile] = useState<File | null>(null);
  const [rawDataFile, setRawDataFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [results, setResults] = useState<ReconciliationResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const handleStatementUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setStatementFile(e.target.files[0]);
      setError(null);
    }
  };

  const handleRawDataUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setRawDataFile(e.target.files[0]);
      setError(null);
    }
  };

  const processReconciliation = async () => {
    if (!statementFile || !rawDataFile) {
      setError("Please upload both the Statement (PDF/Image) and the Raw Data (CSV).");
      return;
    }

    setIsProcessing(true);
    setResults([]);
    setError(null);

    try {
      // 1. Extract Data from Statement using Gemini
      const base64Statement = await fileToBase64(statementFile);
      const extractedData = await extractStatementData(base64Statement, statementFile.type);
      const statementInvoices: StatementItem[] = extractedData.invoices || [];

      if (statementInvoices.length === 0) {
        throw new Error("No invoices found in the statement file.");
      }

      // 2. Parse CSV Raw Data
      const rawData: RawDataItem[] = await parseCSV(rawDataFile);

      // 3. Match Logic
      const reconciled: ReconciliationResult[] = statementInvoices.map((stmtInv) => {
        // Normalize for comparison (trim whitespace)
        const stmtNum = String(stmtInv.invoiceNumber).trim();
        
        // Find match in CSV where 'Number' matches 'Invoice Number'
        const match = rawData.find(row => String(row.Number).trim() === stmtNum);

        if (match) {
          // Check for amount mismatch (optional logic, but good for reconciliation)
          // Handling potential formatting issues (removing $ or commas if CSV parses as string)
          const rawAmt = typeof match.Amount === 'string' 
            ? parseFloat(match.Amount.replace(/[^0-9.-]+/g,"")) 
            : Number(match.Amount);

          const status = Math.abs(rawAmt - stmtInv.amount) > 0.05 
            ? 'AMOUNT_MISMATCH' 
            : 'MATCHED';

          return {
            id: crypto.randomUUID(),
            stmtInvoiceNumber: stmtInv.invoiceNumber,
            stmtInvoiceDate: stmtInv.invoiceDate,
            stmtAmount: stmtInv.amount,
            rawApprovalStatus: match.ApprovalStatus || '-',
            rawAmount: match.Amount,
            rawCreatedBy: match.CreatedBy || '-',
            rawCreatedOn: match.CreatedOn || '-',
            status: status
          };
        } else {
          return {
            id: crypto.randomUUID(),
            stmtInvoiceNumber: stmtInv.invoiceNumber,
            stmtInvoiceDate: stmtInv.invoiceDate,
            stmtAmount: stmtInv.amount,
            rawApprovalStatus: '-',
            rawAmount: '-',
            rawCreatedBy: '-',
            rawCreatedOn: '-',
            status: 'MISSING_IN_R365'
          };
        }
      });

      setResults(reconciled);

    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred during reconciliation.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white border-b shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full text-gray-600 transition">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold text-gray-800">Statement Reconciliation</h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 w-full flex-1 flex flex-col gap-8">
        
        {/* Input Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Statement Upload */}
          <div className="bg-white p-6 rounded-xl border shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <FileType className="text-indigo-600" /> Vendor Statement (PDF/Img)
            </h3>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition relative">
              <input 
                type="file" 
                accept="application/pdf,image/*"
                onChange={handleStatementUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="flex flex-col items-center">
                <Upload className="text-gray-400 mb-2" />
                <span className="text-sm font-medium text-gray-600">
                  {statementFile ? statementFile.name : "Click to Upload Statement"}
                </span>
                <span className="text-xs text-gray-400 mt-1">Supports PDF, PNG, JPG</span>
              </div>
            </div>
          </div>

          {/* Raw Data Upload */}
          <div className="bg-white p-6 rounded-xl border shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <FileType className="text-green-600" /> R365 Raw Data (CSV)
            </h3>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition relative">
              <input 
                type="file" 
                accept=".csv"
                onChange={handleRawDataUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              <div className="flex flex-col items-center">
                <Upload className="text-gray-400 mb-2" />
                <span className="text-sm font-medium text-gray-600">
                  {rawDataFile ? rawDataFile.name : "Click to Upload CSV"}
                </span>
                <span className="text-xs text-gray-400 mt-1">Must contain 'Number', 'Amount', etc.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex flex-col items-center gap-4">
          <button
            onClick={processReconciliation}
            disabled={isProcessing || !statementFile || !rawDataFile}
            className={`flex items-center gap-2 px-8 py-3 rounded-xl font-bold text-white shadow-lg transition-all transform hover:-translate-y-0.5 ${
              isProcessing || !statementFile || !rawDataFile 
              ? 'bg-gray-400 cursor-not-allowed' 
              : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
             {isProcessing ? 'Processing...' : 'Run Reconciliation'} 
             {!isProcessing && <Play size={20} fill="currentColor" />}
          </button>
          {error && (
            <div className="text-red-600 bg-red-50 px-4 py-2 rounded-lg flex items-center gap-2 text-sm">
              <AlertCircle size={16} /> {error}
            </div>
          )}
        </div>

        {/* Results Section */}
        {results.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden flex flex-col flex-1 min-h-[400px]">
            <div className="px-6 py-4 border-b bg-gray-50 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <h2 className="font-bold text-gray-800">Reconciliation Report</h2>
                <div className="flex gap-2 text-xs font-medium">
                  <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full border border-green-200">
                    Matched: {results.filter(r => r.status === 'MATCHED').length}
                  </span>
                  <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full border border-red-200">
                    Missing: {results.filter(r => r.status === 'MISSING_IN_R365').length}
                  </span>
                  <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full border border-amber-200">
                    Mismatch: {results.filter(r => r.status === 'AMOUNT_MISMATCH').length}
                  </span>
                </div>
              </div>
              <button 
                onClick={() => exportReconciliationToExcel(results)}
                className="flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg transition"
              >
                <Download size={16} /> Export Excel
              </button>
            </div>
            
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-gray-50 text-gray-500 font-medium border-b sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 border-r">Status</th>
                    <th className="px-4 py-3">Stmt Invoice #</th>
                    <th className="px-4 py-3">Stmt Date</th>
                    <th className="px-4 py-3 text-right border-r">Stmt Amount</th>
                    <th className="px-4 py-3">R365 Status</th>
                    <th className="px-4 py-3 text-right">R365 Amount</th>
                    <th className="px-4 py-3">Created By</th>
                    <th className="px-4 py-3">Created On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {results.map((row) => (
                    <tr key={row.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 border-r">
                         {row.status === 'MATCHED' && (
                           <span className="flex items-center gap-1 text-green-600 font-medium text-xs">
                             <CheckCircle size={14} /> Matched
                           </span>
                         )}
                         {row.status === 'MISSING_IN_R365' && (
                           <span className="flex items-center gap-1 text-red-600 font-medium text-xs">
                             <AlertCircle size={14} /> Missing
                           </span>
                         )}
                         {row.status === 'AMOUNT_MISMATCH' && (
                           <span className="flex items-center gap-1 text-amber-600 font-medium text-xs">
                             <HelpCircle size={14} /> Amount Diff
                           </span>
                         )}
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900">{row.stmtInvoiceNumber}</td>
                      <td className="px-4 py-3 text-gray-600">{row.stmtInvoiceDate}</td>
                      <td className="px-4 py-3 text-right font-mono border-r bg-gray-50/50">
                        {typeof row.stmtAmount === 'number' ? row.stmtAmount.toFixed(2) : row.stmtAmount}
                      </td>
                      <td className="px-4 py-3 text-gray-600">{row.rawApprovalStatus}</td>
                      <td className={`px-4 py-3 text-right font-mono ${row.status === 'AMOUNT_MISMATCH' ? 'text-amber-600 font-bold' : ''}`}>
                         {row.rawAmount}
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{row.rawCreatedBy}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{row.rawCreatedOn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default StatementReconciliation;