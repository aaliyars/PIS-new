import { GoogleGenAI, Type, Schema } from "@google/genai";
import { ExtractionRequest } from '../types';

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found in environment");
  }
  return new GoogleGenAI({ apiKey });
};

export const extractInvoiceData = async (request: ExtractionRequest) => {
  const ai = getClient();
  
  // Define Schema
  const lineItemSchema: Schema = {
    type: Type.OBJECT,
    properties: {
      itemCode: { type: Type.STRING, description: "Item number, SKU, or code if available" },
      description: { type: Type.STRING, description: "Description of the item or service" },
      quantity: { type: Type.NUMBER, description: "Quantity provided" },
      rate: { type: Type.NUMBER, description: "Unit price or rate" },
      amount: { type: Type.NUMBER, description: "Total line amount" }
    },
    required: ["description", "amount"]
  };

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      vendorName: { type: Type.STRING, description: "Name of the vendor or supplier" },
      invoiceNumber: { type: Type.STRING, description: "Invoice unique identifier" },
      invoiceDate: { type: Type.STRING, description: "Date of the invoice (YYYY-MM-DD format preferred)" },
      totalAmount: { type: Type.NUMBER, description: "Grand total amount of the invoice" },
      shipToName: { type: Type.STRING, description: "Name of the entity the invoice is shipped or billed to" },
      ...(request.extractLineItems ? {
        lineItems: {
          type: Type.ARRAY,
          items: lineItemSchema,
          description: "List of line items in the invoice"
        }
      } : {})
    },
    required: ["vendorName", "totalAmount"]
  };

  const promptText = request.extractLineItems
    ? "Analyze this invoice. Extract the vendor details, invoice metadata, and all line items. Return JSON."
    : "Analyze this invoice. Extract the vendor details, invoice number, date, ship to name and total amount only. Do not extract line items. Return JSON.";

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: request.mimeType,
              data: request.base64Data
            }
          },
          { text: promptText }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature: 0.1, // Low temperature for factual extraction
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response text from Gemini");
    
    return JSON.parse(text);
  } catch (error) {
    console.error("Gemini Extraction Error:", error);
    throw error;
  }
};

export const extractStatementData = async (base64Data: string, mimeType: string) => {
  const ai = getClient();

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      invoices: {
        type: Type.ARRAY,
        description: "List of all invoices found in the statement",
        items: {
          type: Type.OBJECT,
          properties: {
            invoiceNumber: { type: Type.STRING, description: "The invoice number" },
            invoiceDate: { type: Type.STRING, description: "The date of the invoice (YYYY-MM-DD)" },
            amount: { type: Type.NUMBER, description: "The total amount of the invoice" }
          },
          required: ["invoiceNumber", "amount"]
        }
      }
    },
    required: ["invoices"]
  };

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Data
            }
          },
          { text: "Analyze this vendor statement. Extract a list of all invoices listed in the table or list. For each invoice, extract the Invoice Number, Date, and Amount. Return JSON." }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature: 0.1,
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response text from Gemini");
    
    return JSON.parse(text);
  } catch (error) {
    console.error("Gemini Statement Extraction Error:", error);
    throw error;
  }
};