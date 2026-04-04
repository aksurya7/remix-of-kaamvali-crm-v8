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

export const CUISINE_DISHES: Record<string, string[]> = {
  "Punjabi": [
    "Sarson da Saag", "Makki di Roti", "Butter Chicken", "Chole Bhature",
    "Rajma Chawal", "Paneer Tikka", "Amritsari Kulcha", "Lassi",
    "Dal Makhani", "Tandoori Chicken", "Aloo Paratha",
  ],
  "Indian (South)": [
    "Idli", "Dosa", "Sambar", "Rasam", "Uttapam", "Vada",
    "Appam", "Pongal", "Curd Rice", "Coconut Chutney",
  ],
  "Marathi": [
    "Puran Poli", "Misal Pav", "Vada Pav", "Pav Bhaji",
    "Poha", "Sabudana Khichdi", "Thalipeeth", "Modak",
    "Bharli Vangi", "Amti Dal", "Kothimbir Vadi",
  ],
  "Gujarati": [
    "Dhokla", "Khandvi", "Thepla", "Undhiyu", "Handvo",
    "Fafda-Jalebi", "Shrikhand", "Dal Dhokli", "Khakhra",
  ],
  "Bengali": [
    "Fish Curry", "Mishti Doi", "Rasgulla", "Luchi-Aloo Dum",
    "Shorshe Ilish", "Kosha Mangsho", "Chingri Malai Curry",
    "Aloo Posto", "Sandesh",
  ],
  "Tamil": [
    "Idli", "Dosa", "Sambar", "Rasam", "Pongal", "Chettinad Chicken",
    "Kothu Parotta", "Payasam", "Kozhukattai",
  ],
  "Kerala": [
    "Appam & Stew", "Puttu & Kadala Curry", "Kerala Fish Curry",
    "Avial", "Sadya Meals", "Malabar Biryani", "Palada Payasam",
  ],
  "Italian": [
    "Pasta (White Sauce)", "Pasta (Red Sauce)", "Pizza", "Risotto",
    "Bruschetta", "Lasagna", "Garlic Bread",
  ],
  "Chinese": [
    "Fried Rice", "Noodles (Hakka)", "Manchurian", "Spring Rolls",
    "Sweet Corn Soup", "Chili Chicken", "Momos",
  ],
  "Continental": [
    "Grilled Chicken", "Soups", "Salads", "Baked Dishes",
    "Omelettes", "Sandwiches", "Burgers",
  ],
  "Indian (North)": [
    "Dal Fry", "Paneer Butter Masala", "Aloo Gobi", "Palak Paneer",
    "Biryani", "Chole", "Kadhi Pakora", "Rajma",
  ],
  "Jain": [
    "Jain Dal", "Jain Sabji (no onion/garlic)", "Jain Pulao",
    "Jain Dhokla", "Jain Pasta",
  ],
};

export const CUISINES = Object.keys(CUISINE_DISHES);

export const LANGUAGES = [
  "Hindi", "Marathi", "English", "Tamil", "Telugu",
  "Bengali", "Gujarati", "Kannada", "Malayalam", "Punjabi",
  "Urdu", "Odia", "Assamese",
];

export const LANGUAGE_PROFICIENCY = ["Thoda (Basic)", "Basic", "Fluent"] as const;

export const RELIGIONS = [
  "Hindu", "Muslim", "Christian", "Sikh", "Buddhist",
  "Jain", "Parsi", "Jewish", "Other",
];

export const MUMBAI_AREAS = [
  "Andheri", "Bandra", "Borivali", "Churchgate", "Colaba",
  "Dadar", "Dindoshi", "Goregaon", "Jogeshwari", "Juhu",
  "Kandivali", "Khar", "Kurla", "Lower Parel", "Malad",
  "Mulund", "Powai", "Santacruz", "Thane", "Vashi",
  "Vikhroli", "Worli", "BKC", "Chembur", "Ghatkopar",
  "Vasai Virar", "Mira Road", "Bhayandar", "Navi Mumbai", "Panvel",
];

export const WORK_HOURS_OPTIONS = [
  "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "24",
];

export const TIME_SLOTS = [
  "6:00 AM", "7:00 AM", "8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
  "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM", "6:00 PM", "7:00 PM",
  "8:00 PM", "9:00 PM", "10:00 PM",
];
