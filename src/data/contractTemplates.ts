export interface ContractTemplate {
  key: string;
  label: string;
  terms: string;
  defaults: {
    contract_duration_months: number;
    trial_days: number;
    replacements_allowed: number;
    fee_type: string;
  };
}

export const CONTRACT_TEMPLATES: ContractTemplate[] = [
  {
    key: "full_time",
    label: "Full Time",
    terms: `1. Staff will work full-time as per agreed schedule.
2. Trial period as specified. If unsatisfactory, replacement will be provided.
3. Service fee is non-refundable after trial completion.
4. Replacements are subject to availability and within the allowed limit.
5. Any changes to schedule must be communicated 24 hours in advance.
6. Company is not liable for any personal disputes between client and staff.`,
    defaults: {
      contract_duration_months: 12,
      trial_days: 2,
      replacements_allowed: 3,
      fee_type: "salary_based",
    },
  },
  {
    key: "part_time",
    label: "Part Time",
    terms: `1. Staff will work part-time as per agreed hours and schedule.
2. Trial period as specified. If unsatisfactory, replacement will be provided.
3. Service fee is non-refundable after trial completion.
4. Timing changes require 24-hour notice from either party.
5. Replacements are subject to availability.`,
    defaults: {
      contract_duration_months: 6,
      trial_days: 3,
      replacements_allowed: 2,
      fee_type: "fixed",
    },
  },
  {
    key: "cook",
    label: "Cook",
    terms: `1. Cook will prepare meals as per agreed menu and schedule.
2. Trial period as specified for cuisine quality assessment.
3. Service fee is non-refundable after trial completion.
4. Grocery and ingredient costs are borne by the client.
5. Menu changes must be communicated in advance.
6. Replacements are subject to availability of cooks with similar cuisine skills.`,
    defaults: {
      contract_duration_months: 12,
      trial_days: 3,
      replacements_allowed: 3,
      fee_type: "salary_based",
    },
  },
  {
    key: "custom",
    label: "Custom",
    terms: `1. Trial period as specified. If unsatisfactory, replacement will be provided.
2. Service fee is non-refundable after trial completion.
3. Replacements are subject to availability and within the allowed limit.
4. Any changes to schedule must be communicated 24 hours in advance.
5. Company is not liable for any personal disputes between client and staff.`,
    defaults: {
      contract_duration_months: 12,
      trial_days: 2,
      replacements_allowed: 3,
      fee_type: "salary_based",
    },
  },
];
