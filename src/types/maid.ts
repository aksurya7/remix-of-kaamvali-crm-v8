export type ServiceType =
  | "house_maid"
  | "cook"
  | "babysitter"
  | "elder_care"
  | "patient_care"
  | "japa_maid"
  | "housekeeping";

export type WorkType = "full_time" | "part_time" | "live_in";
export type WorkHours = "8" | "10" | "12" | "24";
export type MaidStatus = "active" | "inactive" | "on_hold";
export type LeadSource = "whatsapp_ad" | "facebook_ad" | "referral" | "walk_in" | "phone_call" | "other";

export const SERVICE_LABELS: Record<ServiceType, string> = {
  house_maid: "House Maid",
  cook: "Cook / Maharaj",
  babysitter: "Babysitter / Nanny",
  elder_care: "Elder Care",
  patient_care: "Patient Care",
  japa_maid: "Japa Maid",
  housekeeping: "Housekeeping",
};

export const SERVICE_ICONS: Record<ServiceType, string> = {
  house_maid: "🏠",
  cook: "👨‍🍳",
  babysitter: "👶",
  elder_care: "👴",
  patient_care: "🏥",
  japa_maid: "🤱",
  housekeeping: "🧹",
};

export interface MaidDocument {
  type: "photo" | "aadhaar_front" | "aadhaar_back" | "other";
  url: string;
  name: string;
}

export interface MaidProfile {
  id: string;
  name: string;
  phone: string;
  alt_phone?: string;
  age?: number;
  gender: "female" | "male" | "other";
  religion?: string;
  photo_url?: string;

  work_area: string;
  current_address: string;
  native_place?: string;

  services: ServiceType[];
  work_type: WorkType;
  work_hours: WorkHours;

  skills: Partial<Record<ServiceType, string[]>>;
  cook_details?: {
    diet_type: "veg" | "non_veg" | "both";
    cuisines: string[];
    best_dishes: string;
  };

  documents: MaidDocument[];
  salary_expectation?: number;
  experience_years?: number;
  languages: string[];
  caller_notes?: string;

  referred_by_name?: string;
  referred_by_phone?: string;
  lead_source: LeadSource;
  acquisition_cost?: number;

  status: MaidStatus;
  times_shared: number;
  times_shortlisted: number;
  times_hired: number;

  created_at: string;
}

export interface ClientRequirement {
  id: string;
  client_name: string;
  phone: string;
  location: string;
  services_needed: ServiceType[];
  budget_min: number;
  budget_max: number;
  hours_needed: WorkHours;
  timing: string;
  bhk: string;
  num_persons: number;
  live_in: boolean;
  special_requirements?: string;
  status: "open" | "matched" | "closed";
  created_at: string;
}
