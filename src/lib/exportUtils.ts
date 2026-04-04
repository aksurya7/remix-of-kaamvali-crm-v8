import * as XLSX from "xlsx";
import { MaidProfile, ClientRequirement, SERVICE_LABELS } from "@/types/maid";

export function exportMaidsToExcel(maids: MaidProfile[]) {
  const data = maids.map((m) => ({
    Name: m.name,
    Phone: m.phone,
    "Alt Phone": m.alt_phone || "",
    Age: m.age || "",
    Gender: m.gender,
    Religion: m.religion || "",
    "Work Area": m.work_area,
    "Current Address": m.current_address,
    "Native Place": m.native_place || "",
    Services: m.services.map((s) => SERVICE_LABELS[s]).join(", "),
    "Work Type": m.work_type.replace("_", " "),
    "Work Hours": m.work_hours,
    "Salary Expectation": m.salary_expectation || "",
    "Experience (Years)": m.experience_years || "",
    Languages: m.languages.join(", "),
    "Lead Source": m.lead_source.replace("_", " "),
    "Acquisition Cost": m.acquisition_cost || 0,
    "Referred By": m.referred_by_name || "",
    Status: m.status,
    "Times Shared": m.times_shared,
    "Times Shortlisted": m.times_shortlisted,
    "Times Hired": m.times_hired,
    "Caller Notes": m.caller_notes || "",
    "Created At": m.created_at,
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Maids");
  XLSX.writeFile(wb, `maids_export_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportClientsToExcel(clients: ClientRequirement[]) {
  const data = clients.map((c) => ({
    "Client Name": c.client_name,
    Phone: c.phone,
    Location: c.location,
    "Services Needed": c.services_needed.map((s) => SERVICE_LABELS[s]).join(", "),
    "Budget Min": c.budget_min,
    "Budget Max": c.budget_max,
    "Hours Needed": c.hours_needed,
    Timing: c.timing || "",
    BHK: c.bhk || "",
    "Num Persons": c.num_persons || "",
    "Live In": c.live_in ? "Yes" : "No",
    "Special Requirements": c.special_requirements || "",
    Status: c.status,
    "Created At": c.created_at,
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Clients");
  XLSX.writeFile(wb, `clients_export_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportAllToExcel(maids: MaidProfile[], clients: ClientRequirement[]) {
  const maidData = maids.map((m) => ({
    Name: m.name, Phone: m.phone, Age: m.age || "", Gender: m.gender,
    "Work Area": m.work_area, Services: m.services.map((s) => SERVICE_LABELS[s]).join(", "),
    "Work Type": m.work_type.replace("_", " "), "Work Hours": m.work_hours,
    "Salary": m.salary_expectation || "", "Experience": m.experience_years || "",
    Status: m.status, "Lead Source": m.lead_source, "CAC": m.acquisition_cost || 0,
    "Hired": m.times_hired, "Shared": m.times_shared,
  }));

  const clientData = clients.map((c) => ({
    "Client Name": c.client_name, Phone: c.phone, Location: c.location,
    Services: c.services_needed.map((s) => SERVICE_LABELS[s]).join(", "),
    "Budget": `${c.budget_min}-${c.budget_max}`, Hours: c.hours_needed,
    BHK: c.bhk || "", Status: c.status,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(maidData), "Maids");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(clientData), "Clients");
  XLSX.writeFile(wb, `kaamcrm_full_export_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
