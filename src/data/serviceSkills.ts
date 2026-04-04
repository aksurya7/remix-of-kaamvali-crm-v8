import { ServiceType } from "@/types/maid";

export const SERVICE_SKILLS: Record<ServiceType, string[]> = {
  house_maid: [
    "Bathroom Cleaning",
    "Floor Cleaning (Mopping)",
    "Floor Cleaning (Sweeping)",
    "Dusting",
    "Utensil Cleaning",
    "Clothes Washing (Hand)",
    "Clothes Washing (Machine)",
    "Clothes Ironing",
    "Grocery Shopping",
    "Bed Making",
    "Window Cleaning",
    "Kitchen Cleaning",
  ],
  cook: [
    "Daal", "Rice", "Roti / Chapati", "Sabji", "Paratha",
    "Salad", "Raita", "Kheer", "Pulao / Biryani", "Idli / Dosa",
    "Sambar", "Pasta", "Sandwich", "Soup",
  ],
  babysitter: [
    "Changing Diaper", "Feeding Baby", "Baby Massage",
    "Preparing Baby for Sleep", "Taking Baby for Walk",
    "Cleaning Baby Utensils", "Washing Baby Clothes",
    "Baby Bathing", "Preparing Baby Food", "Mother Massage",
    "Playing with Baby", "School Drop/Pick",
  ],
  elder_care: [
    "Bathing & Sponging", "Feeding", "Giving Medicines",
    "Massage", "Taking Elderly for Walk", "Cleaning Utensils",
    "Cooking for Elderly", "Companionship", "Monitoring Vitals",
  ],
  patient_care: [
    "Bathing & Sponging", "Feeding", "Giving Medicines",
    "Massage", "Wound Dressing", "Monitoring Vitals",
    "Physiotherapy Assistance", "Night Duty", "Hospital Assistance",
  ],
  japa_maid: [
    "Mother Massage", "Newborn Care", "Baby Bathing",
    "Baby Massage", "Cooking for Mother", "Mother Bathing Assistance",
    "Night Duty for Baby", "Breastfeeding Support", "Cord Care",
  ],
  housekeeping: [
    "Deep Cleaning", "Organizing Wardrobes", "Laundry Management",
    "Kitchen Deep Clean", "Bathroom Deep Clean", "Window Cleaning",
    "Carpet Cleaning", "Pantry Management", "Event Setup/Cleanup",
  ],
};

export const CUISINES = [
  "Indian (North)", "Indian (South)", "Punjabi", "Marathi",
  "Gujarati", "Bengali", "Tamil", "Kerala",
  "Italian", "Chinese", "Continental", "Jain",
];

export const LANGUAGES = [
  "Hindi", "Marathi", "English", "Tamil", "Telugu",
  "Bengali", "Gujarati", "Kannada", "Malayalam", "Punjabi",
];

export const MUMBAI_AREAS = [
  "Andheri", "Bandra", "Borivali", "Churchgate", "Colaba",
  "Dadar", "Dindoshi", "Goregaon", "Jogeshwari", "Juhu",
  "Kandivali", "Khar", "Kurla", "Lower Parel", "Malad",
  "Mulund", "Powai", "Santacruz", "Thane", "Vashi",
  "Vikhroli", "Worli", "BKC", "Chembur", "Ghatkopar",
];
