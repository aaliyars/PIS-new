import React, { useState, useEffect } from 'react';
import FileUpload from './FileUpload';
import InvoiceReview from './InvoiceReview';
import { InvoiceData, InvoiceStatus, VendorTemplate } from '../types';
import { extractInvoiceData } from '../services/geminiService';
import { fileToBase64, exportToExcel } from '../utils';
import { FileText, CheckCircle, AlertCircle, Loader2, Eye, Download, Settings, Trash, ArrowLeft } from 'lucide-react';

const STORAGE_KEY_TEMPLATES = 'invoice_templates';

interface InvoiceWorkspaceProps {
  onBack: () => void;
}

const InvoiceWorkspace: React.FC<InvoiceWorkspaceProps> = ({ onBack }) => {
  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [templates, setTemplates] = useState<VendorTemplate[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<Record<string, boolean>>({});
  
  // Global setting for initial upload, but per-invoice overrides exist
  const [globalLineItemToggle, setGlobalLineItemToggle] = useState(false);

  useEffect(() => {
    // Load templates
    const saved = localStorage.getItem(STORAGE_KEY_TEMPLATES);
    if (saved) {
      try {
        setTemplates(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load templates");
      }
    }
  }, []);

  const saveTemplate = (vendorName: string, alwaysExtractLineItems: boolean) => {
    if (!vendorName) return;
    setTemplates(prev => {
      const existing = prev.findIndex(t => t.vendorName.toLowerCase() === vendorName.toLowerCase());
      const newTemplate = { vendorName, alwaysExtractLineItems };
      let updated;
      if (existing >= 0) {
        updated = [...prev];
        updated[existing] = newTemplate;
      } else {
        updated = [...prev, newTemplate];
      }
      localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(updated));
      return updated;
    });
  };

  const checkTemplate = (vendorName: string): boolean | null => {
    const t = templates.find(t => t.vendorName.toLowerCase() === vendorName.toLowerCase());
    return t ? t.alwaysExtractLineItems : null;
  };

  const handleFilesSelected = async (files: File[]) => {
    const newInvoices: InvoiceData[] = await Promise.all(files.map(async (file) => {
      const base64 = await fileToBase64(file);
      return {
        id: crypto.randomUUID(),
        fileName: file.name,
        fileType: file.type,
        fileData: base64,
        status: InvoiceStatus.PENDING,
        vendorName: '',
        invoiceNumber: '',
        invoiceDate: '',
        totalAmount: 0,
        shipToName: '',
        hasLineItems: globalLineItemToggle,
        lineItems: [],
        isConfirmed: false
      };
    }));

    setInvoices(prev => [...prev, ...newInvoices]);
    
    // Auto-process strictly
    newInvoices.forEach(inv => processInvoice(inv, globalLineItemToggle));
  };

  const processInvoice = async (invoice: InvoiceData, forceLineItems?: boolean, skipTemplateCheck = false) => {
    setIsProcessing(prev => ({ ...prev, [invoice.id]: true }));
    setInvoices(prev => prev.map(inv => 
      inv.id === invoice.id ? { ...inv, status: InvoiceStatus.PROCESSING } : inv
    ));

    try {
      const shouldExtractItems = forceLineItems ?? invoice.hasLineItems;

      const result = await extractInvoiceData({
        base64Data: invoice.fileData,
        mimeType: invoice.fileType,
        extractLineItems: shouldExtractItems
      });

      setInvoices(prev => prev.map(inv => {
        if (inv.id === invoice.id) {
          return {
            ...inv,
            status: InvoiceStatus.REVIEW,
            vendorName: result.vendorName || '',
            invoiceNumber: result.invoiceNumber || '',
            invoiceDate: result.invoiceDate || '',
            totalAmount: result.totalAmount || 0,
            shipToName: result.shipToName || '',
            hasLineItems: shouldExtractItems, // Confirm what we did
            lineItems: result.lineItems ? result.lineItems.map((li: any) => ({...li, id: crypto.randomUUID()})) : []
          };
        }
        return inv;
      }));

      // Template Logic
      if (result.vendorName && !skipTemplateCheck) {
        const templatePref = checkTemplate(result.vendorName);
        if (templatePref === true && !shouldExtractItems) {
           console.log(`Auto-upgrading processing for known vendor: ${result.vendorName}`);
           // Trigger re-process with line items enabled
           setTimeout(() => processInvoice(invoice, true, false), 100); 
        }
      }

    } catch (error) {
      console.error(error);
      setInvoices(prev => prev.map(inv => 
        inv.id === invoice.id ? { ...inv, status: InvoiceStatus.ERROR, errorMessage: 'Extraction Failed' } : inv
      ));
    } finally {
      setIsProcessing(prev => {
        const next = { ...prev };
        delete next[invoice.id];
        return next;
      });
    }
  };

  const handleSaveInvoice = (updated: InvoiceData) => {
    // 1. Update State
    setInvoices(prev => prev.map(inv => inv.id === updated.id ? { ...updated, status: InvoiceStatus.COMPLETED, isConfirmed: true } : inv));
    
    // 2. "Learn" - Update Template
    if (updated.vendorName) {
      saveTemplate(updated.vendorName, updated.hasLineItems);
    }

    // 3. Navigation Logic
    const currentIndex = invoices.findIndex(i => i.id === updated.id);
    if (currentIndex >= 0 && currentIndex < invoices.length - 1) {
      setSelectedInvoiceId(invoices[currentIndex + 1].id);
    } else {
      setSelectedInvoiceId(null);
    }
  };

  const handleDelete = (id: string) => {
    setInvoices(prev => prev.filter(i => i.id !== id));
  };

  const handleReProcess = async (id: string, extractLineItems: boolean) => {
    const inv = invoices.find(i => i.id === id);
    if (inv) {
      await processInvoice(inv, extractLineItems, true);
    }
  };

  const selectedInvoice = invoices.find(i => i.id === selectedInvoiceId);
  const selectedIndex = selectedInvoiceId ? invoices.findIndex(i => i.id === selectedInvoiceId) : -1;
  const hasNext = selectedIndex >= 0 && selectedIndex < invoices.length - 1;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans text-gray-900">
      
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button 
              onClick={onBack}
              className="p-2 rounded-full hover:bg-gray-100 text-gray-500 transition"
              title="Back to Dashboard"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="flex items-center gap-2">
              <div className="bg-indigo-600 p-2 rounded-lg">
                <FileText className="text-white h-5 w-5" />
              </div>
              <h1 className="text-lg font-bold text-gray-800">
                Invoice Workspace
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-2 bg-gray-100 px-3 py-1.5 rounded-full border">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider hidden sm:inline">Default Line Items</span>
                <button
                  onClick={() => setGlobalLineItemToggle(!globalLineItemToggle)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
                    globalLineItemToggle ? 'bg-indigo-600' : 'bg-gray-300'
                  }`}
                  title="Toggle extraction for new uploads"
                >
                  <span
                    className={`${
                      globalLineItemToggle ? 'translate-x-4' : 'translate-x-1'
                    } inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform`}
                  />
                </button>
             </div>
             <button 
               onClick={() => exportToExcel(invoices)}
               disabled={invoices.length === 0}
               className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-sm text-sm font-medium"
             >
               <Download size={18} />
               <span className="hidden sm:inline">Export</span>
             </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Upload Section */}
        <section>
          <FileUpload onFilesSelected={handleFilesSelected} />
        </section>

        {/* List Section */}
        {invoices.length > 0 && (
          <section className="bg-white rounded-xl shadow-sm border overflow-hidden">
            <div className="px-6 py-4 border-b bg-gray-50 flex items-center justify-between">
              <h2 className="font-semibold text-gray-700">Uploaded Invoices ({invoices.length})</h2>
              <span className="text-xs text-gray-500">
                {invoices.filter(i => i.status === InvoiceStatus.COMPLETED).length} Verified
              </span>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-600">
                <thead className="bg-gray-50 text-xs uppercase font-medium text-gray-500 border-b">
                  <tr>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">File Name</th>
                    <th className="px-6 py-3">Vendor</th>
                    <th className="px-6 py-3">Date</th>
                    <th className="px-6 py-3 text-right">Amount</th>
                    <th className="px-6 py-3 text-center">Items</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-gray-50 group transition-colors">
                      <td className="px-6 py-4">
                        {isProcessing[inv.id] ? (
                           <span className="inline-flex items-center gap-1.5 text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full text-xs font-medium">
                             <Loader2 size={12} className="animate-spin" /> Processing
                           </span>
                        ) : inv.status === InvoiceStatus.ERROR ? (
                           <span className="inline-flex items-center gap-1.5 text-red-600 bg-red-50 px-2.5 py-1 rounded-full text-xs font-medium">
                             <AlertCircle size={12} /> Failed
                           </span>
                        ) : inv.status === InvoiceStatus.COMPLETED ? (
                           <span className="inline-flex items-center gap-1.5 text-green-600 bg-green-50 px-2.5 py-1 rounded-full text-xs font-medium">
                             <CheckCircle size={12} /> Ready
                           </span>
                        ) : (
                           <span className="inline-flex items-center gap-1.5 text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full text-xs font-medium">
                             <Eye size={12} /> Review Needed
                           </span>
                        )}
                      </td>
                      <td className="px-6 py-4 font-medium text-gray-900 truncate max-w-[200px]" title={inv.fileName}>
                        {inv.fileName}
                      </td>
                      <td className="px-6 py-4">{inv.vendorName || '-'}</td>
                      <td className="px-6 py-4">{inv.invoiceDate || '-'}</td>
                      <td className="px-6 py-4 text-right font-mono">
                        {inv.totalAmount ? `$${inv.totalAmount.toFixed(2)}` : '-'}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs ${inv.hasLineItems ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                           {inv.hasLineItems ? `${inv.lineItems?.length || 0}` : 'Off'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => setSelectedInvoiceId(inv.id)}
                            className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                            title="Verify & Edit"
                          >
                            <Settings size={18} />
                          </button>
                          <button 
                            onClick={() => handleDelete(inv.id)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                          >
                            <Trash size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {invoices.length === 0 && (
                <div className="text-center py-12 text-gray-400">
                  No invoices processed yet. Upload some files above!
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {selectedInvoice && (
        <InvoiceReview
          invoice={selectedInvoice}
          isOpen={!!selectedInvoice}
          onClose={() => setSelectedInvoiceId(null)}
          onSave={handleSaveInvoice}
          onReProcess={handleReProcess}
          isProcessing={!!isProcessing[selectedInvoice.id]}
          hasNext={hasNext}
        />
      )}
    </div>
  );
};

export default InvoiceWorkspace;
