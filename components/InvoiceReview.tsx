import React, { useState, useEffect } from 'react';
import { InvoiceData, LineItem } from '../types';
import { X, Save, Plus, Trash2, Loader2, ZoomIn, ZoomOut, RotateCcw, ArrowRight, Wand2 } from 'lucide-react';

interface InvoiceReviewProps {
  invoice: InvoiceData;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedInvoice: InvoiceData) => void;
  onReProcess: (invoiceId: string, extractLineItems: boolean) => Promise<void>;
  isProcessing: boolean;
  hasNext?: boolean;
}

const InvoiceReview: React.FC<InvoiceReviewProps> = ({ 
  invoice, 
  isOpen, 
  onClose, 
  onSave, 
  onReProcess,
  isProcessing,
  hasNext
}) => {
  const [formData, setFormData] = useState<InvoiceData>(invoice);
  const [activeTab, setActiveTab] = useState<'details' | 'items'>('details');
  const [zoomLevel, setZoomLevel] = useState(1);

  // Sync state when invoice prop changes
  useEffect(() => {
    setFormData(invoice);
    // Optional: Reset tab to details when switching invoices? 
    // Keeping current tab is usually better for batch processing similar workflows.
  }, [invoice]);

  if (!isOpen) return null;

  const handleInputChange = (field: keyof InvoiceData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleLineItemChange = (id: string, field: keyof LineItem, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      lineItems: prev.lineItems.map(item => 
        item.id === id ? { ...item, [field]: value } : item
      )
    }));
  };

  const addLineItem = () => {
    const newItem: LineItem = {
      id: crypto.randomUUID(),
      itemCode: '',
      description: '',
      quantity: 1,
      rate: 0,
      amount: 0
    };
    setFormData(prev => ({
      ...prev,
      lineItems: [...prev.lineItems, newItem]
    }));
  };

  const removeLineItem = (id: string) => {
    setFormData(prev => ({
      ...prev,
      lineItems: prev.lineItems.filter(item => item.id !== id)
    }));
  };

  const handleSave = () => {
    // We only call onSave. The parent component handles navigation (next or close).
    onSave(formData);
  };

  const toggleLineItemExtraction = async () => {
    const newValue = !formData.hasLineItems;
    await onReProcess(invoice.id, newValue);
  };

  // Prepare the file preview URL
  const fileUrl = formData.fileData.startsWith('data:') 
    ? formData.fileData 
    : `data:${formData.fileType};base64,${formData.fileData}`;

  const calculatedTotal = formData.lineItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl w-full h-[95vh] flex flex-col shadow-2xl overflow-hidden max-w-[1920px]">
        
        {/* Header */}
        <div className="h-16 border-b flex items-center justify-between px-6 bg-white shrink-0 z-20">
          <div className="flex items-center gap-4">
             <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
               Verify Invoice
             </h2>
             <span className="text-sm font-medium text-gray-500 bg-gray-100 px-3 py-1 rounded-full border truncate max-w-[300px]">
                 {formData.fileName}
             </span>
             {isProcessing && (
                <span className="flex items-center gap-2 text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded-full">
                  <Loader2 className="animate-spin h-3 w-3" /> Analyzing...
                </span>
             )}
          </div>
          <div className="flex items-center gap-3">
             <button 
               onClick={handleSave}
               disabled={isProcessing}
               className={`flex items-center gap-2 px-6 py-2 text-white rounded-lg font-medium transition shadow-sm ${
                 hasNext 
                   ? 'bg-indigo-600 hover:bg-indigo-700' 
                   : 'bg-green-600 hover:bg-green-700'
               } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
             >
               {hasNext ? (
                 <>
                   <Save size={18} /> Approve & Next <ArrowRight size={16} className="ml-1 opacity-80" />
                 </>
               ) : (
                 <>
                   <Save size={18} /> Approve & Finish
                 </>
               )}
             </button>
             <button 
               onClick={onClose}
               className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition"
               title="Close without saving"
             >
               <X size={24} />
             </button>
          </div>
        </div>

        {/* Content - Split View */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden relative">
          
          {/* Left: Document Preview */}
          <div className="w-full lg:w-1/2 bg-gray-100 border-b lg:border-b-0 lg:border-r relative flex flex-col h-[40vh] lg:h-auto z-10">
            {/* Zoom Controls */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-white/90 backdrop-blur border shadow-lg rounded-full px-4 py-2 z-20">
              <button onClick={() => setZoomLevel(z => Math.max(0.5, z - 0.25))} className="p-1 hover:text-indigo-600"><ZoomOut size={18} /></button>
              <span className="text-xs font-mono w-12 text-center">{Math.round(zoomLevel * 100)}%</span>
              <button onClick={() => setZoomLevel(z => Math.min(3, z + 0.25))} className="p-1 hover:text-indigo-600"><ZoomIn size={18} /></button>
              <div className="w-px h-4 bg-gray-300 mx-1"></div>
              <button onClick={() => setZoomLevel(1)} className="p-1 hover:text-indigo-600" title="Reset Zoom"><RotateCcw size={16} /></button>
            </div>

            <div className="flex-1 overflow-auto p-8 flex items-start justify-center" style={{ cursor: zoomLevel > 1 ? 'grab' : 'default' }}>
               {formData.fileType === 'application/pdf' ? (
                 <div style={{ width: `${100 * zoomLevel}%`, height: `${100 * zoomLevel}%`, transition: 'width 0.2s, height 0.2s' }} className="min-h-full">
                    <iframe 
                      src={fileUrl} 
                      className="w-full h-full rounded shadow-lg bg-white" 
                      title="PDF Preview"
                    />
                 </div>
               ) : (
                 <div className="relative shadow-xl transition-transform duration-200 origin-top" style={{ transform: `scale(${zoomLevel})` }}>
                    <img src={fileUrl} alt="Invoice" className="max-w-full rounded-lg bg-white" />
                 </div>
               )}
            </div>
          </div>

          {/* Right: Editable Form */}
          <div className="w-full lg:w-1/2 flex flex-col bg-white h-[60vh] lg:h-auto relative">
            
            {/* Loading Overlay for Form Side */}
            {isProcessing && (
              <div className="absolute inset-0 z-50 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center text-indigo-600">
                <Loader2 size={48} className="animate-spin mb-4" />
                <h3 className="text-xl font-semibold">Extracting Data...</h3>
                <p className="text-gray-500 mt-2">Please wait while we analyze this invoice.</p>
              </div>
            )}

            {/* Toolbar / Toggle */}
            <div className="px-6 py-4 border-b bg-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
              <div className="flex bg-gray-200 p-1 rounded-lg">
                <button
                  onClick={() => setActiveTab('details')}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                    activeTab === 'details' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'
                  }`}
                >
                  Header Details
                </button>
                <button
                  onClick={() => setActiveTab('items')}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
                    activeTab === 'items' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'
                  }`}
                >
                  Line Items ({formData.lineItems?.length || 0})
                </button>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-sm font-medium text-gray-700 cursor-pointer" htmlFor="extract-toggle">Extract Line Items</label>
                <button
                  id="extract-toggle"
                  onClick={toggleLineItemExtraction}
                  disabled={isProcessing}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
                    formData.hasLineItems ? 'bg-indigo-600' : 'bg-gray-300'
                  } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                   <span
                    className={`${
                      formData.hasLineItems ? 'translate-x-6' : 'translate-x-1'
                    } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                  />
                </button>
              </div>
            </div>

            {/* Form Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar bg-gray-50/50">
              
              {activeTab === 'details' && (
                <div className="p-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto bg-white p-6 rounded-xl border shadow-sm">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wide text-gray-500">Vendor Name</label>
                      <input
                        type="text"
                        value={formData.vendorName}
                        onChange={(e) => handleInputChange('vendorName', e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:bg-white transition outline-none"
                      />
                    </div>
                     <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wide text-gray-500">Invoice Number</label>
                      <input
                        type="text"
                        value={formData.invoiceNumber}
                        onChange={(e) => handleInputChange('invoiceNumber', e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:bg-white transition outline-none"
                      />
                    </div>
                     <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wide text-gray-500">Invoice Date</label>
                      <input
                        type="text"
                        value={formData.invoiceDate}
                        onChange={(e) => handleInputChange('invoiceDate', e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:bg-white transition outline-none"
                      />
                    </div>
                     <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-wide text-gray-500">Total Amount</label>
                      <div className="relative">
                        <span className="absolute left-3 top-2.5 text-gray-400">$</span>
                        <input
                          type="number"
                          value={formData.totalAmount}
                          onChange={(e) => handleInputChange('totalAmount', parseFloat(e.target.value))}
                          className="w-full pl-7 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:bg-white transition outline-none font-mono"
                        />
                      </div>
                    </div>
                     <div className="space-y-2 md:col-span-2">
                      <label className="text-xs font-bold uppercase tracking-wide text-gray-500">Ship/Bill To Name</label>
                      <input
                        type="text"
                        value={formData.shipToName || ''}
                        onChange={(e) => handleInputChange('shipToName', e.target.value)}
                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:bg-white transition outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'items' && (
                <div className="flex flex-col h-full">
                  {!formData.hasLineItems ? (
                     <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                        <div className="bg-white p-8 rounded-2xl border border-dashed border-gray-300 shadow-sm max-w-md">
                          <Wand2 className="mx-auto h-12 w-12 text-indigo-300 mb-4" />
                          <h3 className="text-lg font-bold text-gray-900 mb-2">Line Extraction is Off</h3>
                          <p className="text-gray-500 mb-6">Enable line item extraction to automatically detect and list items from the invoice.</p>
                          <button 
                            onClick={toggleLineItemExtraction}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition"
                          >
                            Enable Extraction
                          </button>
                        </div>
                     </div>
                  ) : (
                    <div className="flex-1 flex flex-col min-h-0">
                      <div className="flex-1 overflow-auto">
                        <table className="w-full text-left text-sm border-collapse">
                          <thead className="bg-gray-100 sticky top-0 z-10 text-xs uppercase text-gray-500 font-bold tracking-wider shadow-sm">
                            <tr>
                              <th className="p-3 border-b text-center w-12">#</th>
                              <th className="p-3 border-b w-32">Item Code</th>
                              <th className="p-3 border-b">Description</th>
                              <th className="p-3 border-b w-24 text-right">Qty</th>
                              <th className="p-3 border-b w-28 text-right">Rate</th>
                              <th className="p-3 border-b w-32 text-right">Amount</th>
                              <th className="p-3 border-b w-12"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 bg-white">
                            {formData.lineItems.map((item, index) => (
                              <tr key={item.id} className="hover:bg-indigo-50/30 group transition-colors">
                                <td className="p-3 text-center text-gray-400 text-xs">{index + 1}</td>
                                <td className="p-2">
                                  <input
                                    type="text"
                                    value={item.itemCode || ''}
                                    onChange={(e) => handleLineItemChange(item.id, 'itemCode', e.target.value)}
                                    className="w-full px-2 py-1.5 border border-transparent hover:border-gray-200 focus:border-indigo-500 focus:bg-white rounded transition-colors bg-transparent outline-none"
                                    placeholder="-"
                                  />
                                </td>
                                <td className="p-2">
                                  <input
                                    type="text"
                                    value={item.description}
                                    onChange={(e) => handleLineItemChange(item.id, 'description', e.target.value)}
                                    className="w-full px-2 py-1.5 border border-transparent hover:border-gray-200 focus:border-indigo-500 focus:bg-white rounded transition-colors bg-transparent outline-none font-medium"
                                  />
                                </td>
                                <td className="p-2">
                                  <input
                                    type="number"
                                    value={item.quantity}
                                    onChange={(e) => handleLineItemChange(item.id, 'quantity', parseFloat(e.target.value))}
                                    className="w-full px-2 py-1.5 border border-transparent hover:border-gray-200 focus:border-indigo-500 focus:bg-white rounded transition-colors bg-transparent outline-none text-right"
                                  />
                                </td>
                                <td className="p-2">
                                  <input
                                    type="number"
                                    value={item.rate}
                                    onChange={(e) => handleLineItemChange(item.id, 'rate', parseFloat(e.target.value))}
                                    className="w-full px-2 py-1.5 border border-transparent hover:border-gray-200 focus:border-indigo-500 focus:bg-white rounded transition-colors bg-transparent outline-none text-right"
                                  />
                                </td>
                                <td className="p-2">
                                  <input
                                    type="number"
                                    value={item.amount}
                                    onChange={(e) => handleLineItemChange(item.id, 'amount', parseFloat(e.target.value))}
                                    className="w-full px-2 py-1.5 bg-gray-50 border border-transparent focus:border-indigo-500 rounded transition-colors outline-none text-right font-mono font-medium text-gray-700"
                                  />
                                </td>
                                <td className="p-2 text-center">
                                  <button 
                                    onClick={() => removeLineItem(item.id)} 
                                    className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded transition-all opacity-0 group-hover:opacity-100"
                                    title="Remove Row"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      
                      {/* Table Footer */}
                      <div className="p-4 bg-gray-50 border-t shrink-0 space-y-3">
                        <button 
                          onClick={addLineItem}
                          className="w-full py-2 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-indigo-500 hover:text-indigo-600 hover:bg-white flex items-center justify-center gap-2 transition-all font-medium text-sm"
                        >
                          <Plus size={16} /> Add New Line Item
                        </button>
                        <div className="flex justify-between items-center px-2 pt-2">
                           <span className="text-xs font-semibold text-gray-500 uppercase">Calculated Total</span>
                           <span className={`text-lg font-mono font-bold ${Math.abs(calculatedTotal - formData.totalAmount) > 0.1 ? 'text-amber-600' : 'text-gray-900'}`}>
                             ${calculatedTotal.toFixed(2)}
                           </span>
                        </div>
                        {Math.abs(calculatedTotal - formData.totalAmount) > 0.1 && (
                          <div className="text-xs text-amber-600 text-right">
                            Mismatch with extracted total (${formData.totalAmount.toFixed(2)})
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceReview;