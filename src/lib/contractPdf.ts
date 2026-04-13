import { jsPDF } from "jspdf";

interface ContractPdfData {
  clientName: string;
  maidName: string;
  service: string;
  workType: string;
  duration: string;
  startDate: string;
  endDate: string;
  feeType: string;
  totalFee: number;
  feeReceived: boolean;
  advanceTaken: boolean;
  advanceAmount: number;
  replacementsAllowed: number;
  trialDays: number;
  customTerms: string | null;
  paymentMode: string | null;
  transactionId: string | null;
}

export function generateContractPdf(data: ContractPdfData): jsPDF {
  const doc = new jsPDF();
  const pw = doc.internal.pageSize.getWidth();
  let y = 20;

  // Title
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("Service Contract", pw / 2, y, { align: "center" });
  y += 12;

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`Generated: ${new Date().toLocaleDateString("en-IN")}`, pw / 2, y, { align: "center" });
  y += 12;

  // Line
  doc.setDrawColor(200);
  doc.line(15, y, pw - 15, y);
  y += 8;

  const addSection = (title: string) => {
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(title, 15, y);
    y += 7;
  };

  const addRow = (label: string, value: string) => {
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(label, 20, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, 75, y);
    y += 6;
  };

  // Parties
  addSection("Parties");
  addRow("Client:", data.clientName);
  addRow("Service Staff:", data.maidName);
  addRow("Service:", data.service);
  addRow("Work Type:", data.workType);
  y += 4;

  // Duration
  addSection("Contract Duration");
  addRow("Duration:", data.duration);
  addRow("Start Date:", data.startDate);
  addRow("End Date:", data.endDate);
  addRow("Trial Period:", `${data.trialDays} days`);
  y += 4;

  // Payment
  addSection("Payment Details");
  addRow("Fee Type:", data.feeType.replace(/_/g, " "));
  addRow("Total Fee:", `₹${data.totalFee.toLocaleString()}`);
  addRow("Fee Received:", data.feeReceived ? "Yes" : "No");
  if (data.paymentMode) addRow("Payment Mode:", data.paymentMode);
  if (data.transactionId) addRow("Transaction ID:", data.transactionId);
  if (data.advanceTaken) {
    addRow("Advance:", `₹${data.advanceAmount.toLocaleString()}`);
  }
  y += 4;

  // Terms
  addSection("Terms");
  addRow("Replacements:", `${data.replacementsAllowed} allowed`);
  if (data.customTerms) {
    y += 2;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(data.customTerms, pw - 40);
    doc.text(lines, 20, y);
    y += lines.length * 5;
  }

  // Signature lines
  y += 20;
  doc.setDrawColor(100);
  doc.line(20, y, 85, y);
  doc.line(pw - 85, y, pw - 20, y);
  y += 5;
  doc.setFontSize(9);
  doc.text("Client Signature", 30, y);
  doc.text("Company Signature", pw - 75, y);

  return doc;
}

export function shareContractWhatsApp(data: ContractPdfData, phone: string) {
  const text = `📄 *Service Contract*
  
👤 Client: ${data.clientName}
👩 Staff: ${data.maidName}
🔧 Service: ${data.service}
📅 Duration: ${data.duration}
📅 Start: ${data.startDate}
📅 End: ${data.endDate}
💰 Fee: ₹${data.totalFee.toLocaleString()} (${data.feeType.replace(/_/g, " ")})
${data.paymentMode ? `💳 Mode: ${data.paymentMode}` : ""}
🔄 Replacements: ${data.replacementsAllowed}
${data.customTerms ? `📋 Terms: ${data.customTerms}` : ""}`;

  const cleanPhone = phone.replace(/\D/g, "");
  const formatted = cleanPhone.startsWith("91") ? cleanPhone : `91${cleanPhone}`;
  window.open(`https://wa.me/${formatted}?text=${encodeURIComponent(text)}`, "_blank");
}
