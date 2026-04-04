import { MaidProfile, ClientRequirement } from "@/types/maid";

export const mockMaids: MaidProfile[] = [
  {
    id: "1", name: "Sunita Devi", phone: "9876543210", age: 32, gender: "female",
    religion: "Hindu", photo_url: "", work_area: "Andheri", current_address: "Goregaon East",
    native_place: "Bihar", services: ["house_maid", "cook"], work_type: "full_time", work_hours: "10",
    skills: { house_maid: ["Floor Cleaning (Mopping)", "Dusting", "Utensil Cleaning", "Clothes Washing (Machine)"], cook: ["Daal", "Rice", "Roti / Chapati", "Sabji"] },
    cook_details: { diet_type: "both", cuisines: ["Indian (North)", "Punjabi"], best_dishes: "Paneer Butter Masala, Chole" },
    documents: [], salary_expectation: 15000, experience_years: 5, languages: ["Hindi", "Marathi"],
    lead_source: "whatsapp_ad", acquisition_cost: 80, status: "active",
    times_shared: 12, times_shortlisted: 8, times_hired: 3, created_at: "2026-03-01",
  },
  {
    id: "2", name: "Rekha Patil", phone: "9876543211", age: 28, gender: "female",
    religion: "Hindu", photo_url: "", work_area: "Thane", current_address: "Thane West",
    native_place: "Maharashtra", services: ["cook"], work_type: "part_time", work_hours: "8",
    skills: { cook: ["Daal", "Rice", "Roti / Chapati", "Sabji", "Idli / Dosa", "Sambar"] },
    cook_details: { diet_type: "veg", cuisines: ["Indian (North)", "Indian (South)", "Marathi", "Gujarati"], best_dishes: "Puran Poli, Misal Pav" },
    documents: [], salary_expectation: 12000, experience_years: 7, languages: ["Hindi", "Marathi", "English"],
    lead_source: "referral", referred_by_name: "Seema Patil", referred_by_phone: "9812345678",
    acquisition_cost: 0, status: "active",
    times_shared: 18, times_shortlisted: 14, times_hired: 6, created_at: "2026-02-15",
  },
  {
    id: "3", name: "Laxmi Sharma", phone: "9876543212", age: 35, gender: "female",
    religion: "Hindu", photo_url: "", work_area: "Dindoshi", current_address: "Malad East",
    native_place: "UP", services: ["house_maid"], work_type: "full_time", work_hours: "12",
    skills: { house_maid: ["Bathroom Cleaning", "Floor Cleaning (Mopping)", "Floor Cleaning (Sweeping)", "Dusting", "Utensil Cleaning", "Clothes Washing (Hand)", "Clothes Ironing", "Bed Making"] },
    documents: [], salary_expectation: 16000, experience_years: 8, languages: ["Hindi"],
    lead_source: "phone_call", acquisition_cost: 50, status: "active",
    times_shared: 9, times_shortlisted: 5, times_hired: 2, created_at: "2026-03-10",
  },
  {
    id: "4", name: "Priya Gupta", phone: "9876543213", age: 26, gender: "female",
    religion: "Hindu", photo_url: "", work_area: "Bandra", current_address: "Khar West",
    native_place: "Rajasthan", services: ["babysitter"], work_type: "full_time", work_hours: "10",
    skills: { babysitter: ["Changing Diaper", "Feeding Baby", "Baby Massage", "Preparing Baby for Sleep", "Playing with Baby"] },
    documents: [], salary_expectation: 18000, experience_years: 3, languages: ["Hindi", "English"],
    lead_source: "facebook_ad", acquisition_cost: 150, status: "active",
    times_shared: 6, times_shortlisted: 4, times_hired: 2, created_at: "2026-03-05",
  },
  {
    id: "5", name: "Meena Yadav", phone: "9876543214", age: 40, gender: "female",
    religion: "Hindu", photo_url: "", work_area: "Powai", current_address: "Vikhroli",
    native_place: "Bihar", services: ["elder_care"], work_type: "live_in", work_hours: "24",
    skills: { elder_care: ["Bathing & Sponging", "Feeding", "Giving Medicines", "Massage", "Companionship"] },
    documents: [], salary_expectation: 20000, experience_years: 10, languages: ["Hindi"],
    lead_source: "walk_in", acquisition_cost: 0, status: "active",
    times_shared: 4, times_shortlisted: 3, times_hired: 1, created_at: "2026-02-20",
  },
  {
    id: "6", name: "Rani Das", phone: "9876543215", age: 30, gender: "female",
    religion: "Hindu", photo_url: "", work_area: "Andheri", current_address: "Jogeshwari",
    native_place: "West Bengal", services: ["house_maid", "cook"], work_type: "part_time", work_hours: "8",
    skills: { house_maid: ["Floor Cleaning (Mopping)", "Dusting", "Utensil Cleaning"], cook: ["Daal", "Rice", "Roti / Chapati"] },
    cook_details: { diet_type: "non_veg", cuisines: ["Indian (North)", "Bengali"], best_dishes: "Fish Curry, Chicken Biryani" },
    documents: [], salary_expectation: 10000, experience_years: 4, languages: ["Hindi", "Bengali"],
    lead_source: "whatsapp_ad", acquisition_cost: 80, status: "inactive",
    times_shared: 2, times_shortlisted: 0, times_hired: 0, created_at: "2026-01-10",
  },
];

export const mockClients: ClientRequirement[] = [
  {
    id: "c1", client_name: "Mr. Sharma", phone: "9898989898", location: "Dindoshi",
    services_needed: ["house_maid", "cook"], budget_min: 16000, budget_max: 17000,
    hours_needed: "10", timing: "9 AM to 6 PM", bhk: "2BHK", num_persons: 1,
    live_in: false, status: "open", created_at: "2026-03-20",
  },
  {
    id: "c2", client_name: "Mrs. Mehta", phone: "9797979797", location: "Thane",
    services_needed: ["house_maid"], budget_min: 16000, budget_max: 17000,
    hours_needed: "10", timing: "9 AM to 6 PM", bhk: "2BHK", num_persons: 2,
    live_in: false, status: "open", created_at: "2026-03-22",
  },
];
