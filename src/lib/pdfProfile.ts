import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { MaidProfile, SERVICE_LABELS } from "@/types/maid";

export interface ProfileTemplate {
  showPhoto: boolean;
  showAge: boolean;
  showReligion: boolean;
  showLanguages: boolean;
  showExperience: boolean;
  showSalary: boolean;
  showSkills: boolean;
  showCookDetails: boolean;
  showWorkDetails: boolean;
  showReferral: boolean;
  showPerformance: boolean;
  termsText: string;
  companyName: string;
  companyPhone: string;
}

export const DEFAULT_TEMPLATE: ProfileTemplate = {
  showPhoto: true,
  showAge: true,
  showReligion: true,
  showLanguages: true,
  showExperience: true,
  showSalary: true,
  showSkills: true,
  showCookDetails: true,
  showWorkDetails: true,
  showReferral: false,
  showPerformance: false,
  termsText: `Terms & Conditions:\n\n1. This profile is shared for employment matching purposes only.\n2. All information is provided by the candidate and verified to the best of our ability.\n3. The agency is not responsible for any disputes between employer and employee after placement.\n4. A placement fee is applicable upon successful hiring.\n5. Replacement guarantee is valid for 30 days from the date of joining.\n6. Salary mentioned is the candidate's expectation and may be negotiated.\n7. Background verification is recommended before final hiring.\n8. The candidate's personal information must not be shared with third parties.`,
  companyName: "kaamvali.com",
  companyPhone: "",
};

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.substring(0, 2), 16),
    parseInt(h.substring(2, 4), 16),
    parseInt(h.substring(4, 6), 16),
  ];
}

function getLastY(doc: jsPDF): number {
  return (doc as any).lastAutoTable?.finalY ?? 50;
}

function drawPhotoPlaceholder(doc: jsPDF, pageWidth: number, y: number) {
  doc.setDrawColor(180);
  doc.setFillColor(245, 245, 245);
  doc.roundedRect(pageWidth / 2 - 25, y, 50, 50, 3, 3, "FD");
  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text("Photo", pageWidth / 2, y + 28, { align: "center" });
  doc.setTextColor(0);
}

function loadImageAsBase64(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export async function generateMaidPDF(maid: MaidProfile, template: ProfileTemplate = DEFAULT_TEMPLATE) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Load branding color from settings or use default
  const brandColor = localStorage.getItem("company_primary_color") || "#f97316";
  const headerColor: [number, number, number] = hexToRgb(brandColor);

  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(template.companyName, pageWidth / 2, y, { align: "center" });
  y += 8;
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Maid Service Profile", pageWidth / 2, y, { align: "center" });
  y += 12;
  doc.setDrawColor(200);
  doc.line(15, y, pageWidth - 15, y);
  y += 10;

  if (template.showPhoto) {
    if (maid.photo_url) {
      try {
        const img = await loadImageAsBase64(maid.photo_url);
        if (img) {
          doc.addImage(img, "JPEG", pageWidth / 2 - 25, y, 50, 50);
          y += 58;
        } else {
          drawPhotoPlaceholder(doc, pageWidth, y);
          y += 58;
        }
      } catch {
        drawPhotoPlaceholder(doc, pageWidth, y);
        y += 58;
      }
    } else {
      drawPhotoPlaceholder(doc, pageWidth, y);
      y += 58;
    }
  }

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(maid.name, pageWidth / 2, y, { align: "center" });
  y += 6;
  
  // Show Maid ID if available
  const maidId = (maid as any).maid_id;
  if (maidId) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(`ID: ${maidId}`, pageWidth / 2, y, { align: "center" });
    doc.setTextColor(0);
    y += 6;
  }
  y += 4;

  const basicInfo: string[][] = [];
  if (maidId) basicInfo.push(["Maid ID", maidId]);
  basicInfo.push(["Phone", maid.phone]);
  if (maid.alt_phone) basicInfo.push(["Alt Phone", maid.alt_phone]);
  if (template.showAge && maid.age) basicInfo.push(["Age", `${maid.age} years`]);
  basicInfo.push(["Gender", maid.gender.charAt(0).toUpperCase() + maid.gender.slice(1)]);
  if (template.showReligion && maid.religion) basicInfo.push(["Religion", maid.religion]);
  if (template.showLanguages && maid.languages.length) basicInfo.push(["Languages", maid.languages.join(", ")]);

  autoTable(doc, {
    startY: y,
    head: [["Field", "Details"]],
    body: basicInfo,
    theme: "grid",
    headStyles: { fillColor: headerColor, textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 40 } },
    margin: { left: 15, right: 15 },
  });
  y = getLastY(doc) + 10;

  if (template.showWorkDetails) {
    const workInfo: string[][] = [
      ["Work Area", maid.work_area],
      ["Current Address", maid.current_address],
      ["Work Type", maid.work_type.replace("_", " ").replace(/\b\w/g, (c: string) => c.toUpperCase())],
      ["Work Hours", `${maid.work_hours} hours`],
      ["Services", maid.services.map((s) => SERVICE_LABELS[s]).join(", ")],
    ];
    if (maid.native_place) workInfo.push(["Native Place", maid.native_place]);

    autoTable(doc, {
      startY: y,
      head: [["Work Details", ""]],
      body: workInfo,
      theme: "grid",
      headStyles: { fillColor: headerColor, textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 40 } },
      margin: { left: 15, right: 15 },
    });
    y = getLastY(doc) + 10;
  }

  // PAGE 2
  doc.addPage();
  y = 20;
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(`${maid.name} — Skills & Details`, pageWidth / 2, y, { align: "center" });
  y += 12;

  if (template.showExperience || template.showSalary) {
    const expInfo: string[][] = [];
    if (template.showExperience && maid.experience_years != null) expInfo.push(["Experience", `${maid.experience_years} years`]);
    if (template.showSalary && maid.salary_expectation != null) expInfo.push(["Salary Expectation", `₹${maid.salary_expectation.toLocaleString()}/month`]);
    if (expInfo.length) {
      autoTable(doc, {
        startY: y,
        head: [["Compensation", ""]],
        body: expInfo,
        theme: "grid",
        headStyles: { fillColor: headerColor, textColor: 255, fontSize: 9 },
        bodyStyles: { fontSize: 9 },
        columnStyles: { 0: { fontStyle: "bold", cellWidth: 50 } },
        margin: { left: 15, right: 15 },
      });
      y = getLastY(doc) + 10;
    }
  }

  if (template.showSkills && maid.skills) {
    Object.entries(maid.skills).forEach(([service, skills]) => {
      if (skills && (skills as string[]).length) {
        const skillRows = (skills as string[]).map((s, i) => [`${i + 1}`, s]);
        autoTable(doc, {
          startY: y,
          head: [[`${SERVICE_LABELS[service as keyof typeof SERVICE_LABELS] || service} Skills`, ""]],
          body: skillRows,
          theme: "grid",
          headStyles: { fillColor: headerColor, textColor: 255, fontSize: 9 },
          bodyStyles: { fontSize: 9 },
          columnStyles: { 0: { cellWidth: 15, halign: "center" } },
          margin: { left: 15, right: 15 },
        });
        y = getLastY(doc) + 8;
      }
    });
  }

  if (template.showCookDetails && maid.cook_details) {
    const cd = maid.cook_details as any;
    const cookInfo: string[][] = [
      ["Diet Type", cd.diet_type === "both" ? "Veg & Non-Veg" : cd.diet_type === "veg" ? "Vegetarian" : "Non-Vegetarian"],
      ["Cuisines", (cd.cuisines || []).join(", ")],
      ["Best Dishes", cd.best_dishes || ""],
    ];
    autoTable(doc, {
      startY: y,
      head: [["Cooking Details", ""]],
      body: cookInfo,
      theme: "grid",
      headStyles: { fillColor: headerColor, textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 40 } },
      margin: { left: 15, right: 15 },
    });
    y = getLastY(doc) + 10;
  }

  if (template.showPerformance) {
    autoTable(doc, {
      startY: y,
      head: [["Performance Metrics", ""]],
      body: [
        ["Times Shared", `${maid.times_shared}`],
        ["Times Shortlisted", `${maid.times_shortlisted}`],
        ["Times Hired", `${maid.times_hired}`],
      ],
      theme: "grid",
      headStyles: { fillColor: headerColor, textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      columnStyles: { 0: { fontStyle: "bold", cellWidth: 50 } },
      margin: { left: 15, right: 15 },
    });
  }

  if (template.termsText) {
    doc.addPage();
    y = 20;
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(`${template.companyName} — Terms & Conditions`, pageWidth / 2, y, { align: "center" });
    y += 12;
    doc.setDrawColor(200);
    doc.line(15, y, pageWidth - 15, y);
    y += 8;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(template.termsText, pageWidth - 30);
    doc.text(lines, 15, y);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(`Generated by ${template.companyName} on ${new Date().toLocaleDateString()}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 15, { align: "center" });
  }

  doc.save(`${maid.name.replace(/\s+/g, "_")}_profile.pdf`);
}
