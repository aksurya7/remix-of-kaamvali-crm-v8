import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useServiceCategories } from "@/hooks/useServiceCategories";
import { useSkills } from "@/hooks/useSkills";
import { useCuisines, useDishes, useWorkTypes } from "@/hooks/useGlobalData";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import SmartSelect from "@/components/SmartSelect";
import SearchableSelect from "@/components/shared/SearchableSelect";
import SearchableSelectWithAdd from "@/components/shared/SearchableSelectWithAdd";
import ChipInput from "@/components/shared/ChipInput";
import CuisinePicker from "@/components/shared/CuisinePicker";
import LocationCascade from "@/components/shared/LocationCascade";
import ServiceSelector from "@/components/shared/ServiceSelector";
import WorkTypeHoursSelector from "@/components/shared/WorkTypeHoursSelector";
import SalaryRangeSelector from "@/components/shared/SalaryRangeSelector";
import MaidPreferencesForm from "@/components/shared/MaidPreferencesForm";
import PipelineStageBadge from "@/components/shared/PipelineStageBadge";
import SuggestedMaids from "@/components/shared/SuggestedMaids";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";
import CreateContractDialog from "@/components/shared/CreateContractDialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Trash2, Edit, Check, X, Loader2, MapPin, IndianRupee, CheckCircle2, Circle, Search, Sparkles, FileText } from "lucide-react";
import { isTopWorkService, applyTopWorkToggle, topWorkState, intersectTopWork } from "@/data/topWork";
import { useNavigate } from "react-router-dom";

interface Requirement {
  id: string;
  service_type: string;
  location: string;
  budget_min: number;
  budget_max: number;
  hours_needed: string;
  work_type: string;
  status: string;
  notes: string | null;
  family_members: number | null;
  house_type: string | null;
  hiring_timeline: string | null;
  has_pets: boolean;
  pet_types: string[];
  pet_count: number;
  pet_counts: Record<string, number>;
  baby_age: string | null;
  skills: Record<string, string[]>;
  cook_details: any;
  duration_value?: number | null;
  duration_unit?: string | null;
  need_by_date?: string | null;
  lead_heat?: string | null;
  start_time?: string | null;
  end_time?: string | null;
}

const HOUSE_TYPES = ["Flat", "Row House", "Bungalow", "Villa", "Other"];
const BHK_OPTIONS = ["1 BHK", "2 BHK", "3 BHK", "4+ BHK"];

interface Props {
  clientId: string;
  compact?: boolean;
}

const PET_OPTIONS = ["Dog", "Cat", "Bird", "Fish", "Rabbit", "Hamster", "Other"];

const EMPTY_FORM: Record<string, any> = {
  service_type: "",
  location: "",
  budget_min: "",
  budget_max: "",
  hours_needed: "",
  work_type: "",
  status: "open",
  pipeline_stage: "Fresh",
  notes: "",
  family_members: "",
  house_type: "",
  bhk_type: "",
  hiring_timeline: "",
  start_offset_value: "",
  has_pets: false,
  pet_types: [],
  pet_counts: {},
  baby_age: "",
  skills: {},
  cook_details: null,
  visit_type: "single_visit",
  visits_per_day: "",
  meals_required: [],
  meals_per_visit: {},
  diet_type_list: [],
  cuisines: [],
  selected_dishes: [],
  best_dishes: "",
  needs_worker_type: "either",
  has_preferences: false,
  pref_age_min: "",
  pref_age_max: "",
  pref_religion: "",
  pref_caste: "",
  pref_locations: [],
  pref_experience: "any",
  pref_experience_years: "",
  pref_notes: "",
  duration_value: "",
  duration_unit: "",
  need_by_date: "",
  lead_heat: "",
  start_time: "",
  end_time: "",
};

const DIET_OPTIONS = [
  { value: "veg", label: "Vegetarian" },
  { value: "non_veg", label: "Non-Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
];

const PART_TIME_HOURS = ["0.5", "1", "2", "3", "4", "5", "6"];
const FULL_TIME_HOURS = ["6", "7", "8", "9", "10", "11", "12", "13", "14", "15"];

function getHoursForType(workType: string): string[] {
  if (workType === "part_time") return PART_TIME_HOURS;
  if (workType === "full_time") return FULL_TIME_HOURS;
  return [];
}

export default function ClientRequirementsManager({ clientId, compact = false }: Props) {
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>({ ...EMPTY_FORM });
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [pipelineStages, setPipelineStages] = useState<any[]>([]);
  const [reasonOpts, setReasonOpts] = useState<{ lost: any[]; hold: any[] }>({ lost: [], hold: [] });
  const [clientAddress, setClientAddress] = useState<Record<string, any> | null>(null);
  const [addressSource, setAddressSource] = useState<"previous" | "profile" | null>(null);
  // Contract trigger popup state
  const [contractPrompt, setContractPrompt] = useState<{ requirementId: string; assignedMaidId: string | null } | null>(null);
  const [contractDialog, setContractDialog] = useState<{ requirementId: string; maidId: string } | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { categories, labelMap, iconMap } = useServiceCategories();
  const { getSkillsForService } = useSkills();
  const { cuisines: dbCuisines, refetch: refetchCuisines } = useCuisines("cook");
  const { dishes: dbDishes } = useDishes();
  const { workTypes: dbWorkTypes } = useWorkTypes();

  const fetchReqs = async () => {
    const { data } = await supabase
      .from("client_requirements")
      .select("*")
      .eq("client_id", clientId)
      .order("created_at", { ascending: false });
    if (data) setRequirements(data as any[]);
    setLoading(false);
    if (!data || data.length === 0) setShowForm(true);
  };

  const loadReasons = async () => {
    const [{ data: lr }, { data: hr }] = await Promise.all([
      supabase.from("lost_reasons").select("id,name").eq("is_active", true).order("sort_order"),
      supabase.from("hold_reasons").select("id,name").eq("is_active", true).order("sort_order"),
    ]);
    setReasonOpts({ lost: lr || [], hold: hr || [] });
  };

  useEffect(() => {
    const init = async () => {
      const [, { data: ps }, { data: cli }] = await Promise.all([
        fetchReqs(),
        supabase.from("pipeline_stages").select("*").order("sort_order"),
        supabase.from("clients").select("address_flat,address_building,address_landmark,address_area,address_city,address_state,address_pincode,location").eq("id", clientId).maybeSingle(),
      ]);
      if (ps) setPipelineStages(ps);
      if (cli) setClientAddress(cli);
      await loadReasons();
    };
    init();
  }, [clientId]);

  const u = (k: string, v: any) => setForm((p) => ({ ...p, [k]: v }));

  // Latest previous requirement address (most recent requirement that has any address field)
  const previousRequirementAddress = (() => {
    const r = (requirements || []).find((x: any) =>
      x.hiring_address_flat || x.hiring_address_building || x.hiring_address_area ||
      x.hiring_address_city || x.hiring_address_state || x.hiring_address_pincode
    );
    return r || null;
  })();

  const applyPreviousAddress = () => {
    const r: any = previousRequirementAddress;
    if (!r) return;
    setForm((p) => ({
      ...p,
      hiring_address_type: "current",
      hiring_address_flat: r.hiring_address_flat || "",
      hiring_address_building: r.hiring_address_building || "",
      hiring_address_landmark: r.hiring_address_landmark || "",
      hiring_address_area: r.hiring_address_area || "",
      hiring_address_city: r.hiring_address_city || "",
      hiring_address_state: r.hiring_address_state || "",
      hiring_address_pincode: r.hiring_address_pincode || "",
      location: p.location || r.hiring_address_area || r.hiring_address_city || "",
    }));
    setAddressSource("previous");
  };

  const applyClientProfileAddress = () => {
    if (!clientAddress) return;
    setForm((p) => ({
      ...p,
      hiring_address_type: "current",
      hiring_address_flat: clientAddress.address_flat || "",
      hiring_address_building: clientAddress.address_building || "",
      hiring_address_landmark: clientAddress.address_landmark || "",
      hiring_address_area: clientAddress.address_area || "",
      hiring_address_city: clientAddress.address_city || "",
      hiring_address_state: clientAddress.address_state || "",
      hiring_address_pincode: clientAddress.address_pincode || "",
      location: p.location || clientAddress.address_area || clientAddress.location || "",
    }));
    setAddressSource("profile");
  };

  // Reset source label when entering edit or closing form
  useEffect(() => {
    if (!showForm || editId) setAddressSource(null);
  }, [showForm, editId]);

  // Snapshot of current manual address (so unchecking restores user's draft, not blank)
  const [manualAddressBackup, setManualAddressBackup] = useState<Record<string, string> | null>(null);

  const togglePreviousAddress = (checked: boolean) => {
    if (checked) {
      // Save current draft, then autofill
      setManualAddressBackup({
        hiring_address_flat: form.hiring_address_flat || "",
        hiring_address_building: form.hiring_address_building || "",
        hiring_address_landmark: form.hiring_address_landmark || "",
        hiring_address_area: form.hiring_address_area || "",
        hiring_address_city: form.hiring_address_city || "",
        hiring_address_state: form.hiring_address_state || "",
        hiring_address_pincode: form.hiring_address_pincode || "",
      });
      applyPreviousAddress();
    } else {
      // Restore manual draft (or clear)
      const b = manualAddressBackup || {};
      setForm((p) => ({
        ...p,
        hiring_address_flat: b.hiring_address_flat || "",
        hiring_address_building: b.hiring_address_building || "",
        hiring_address_landmark: b.hiring_address_landmark || "",
        hiring_address_area: b.hiring_address_area || "",
        hiring_address_city: b.hiring_address_city || "",
        hiring_address_state: b.hiring_address_state || "",
        hiring_address_pincode: b.hiring_address_pincode || "",
      }));
      setAddressSource(null);
    }
  };

  const toggleClientProfileAddress = (checked: boolean) => {
    if (checked) {
      setManualAddressBackup({
        hiring_address_flat: form.hiring_address_flat || "",
        hiring_address_building: form.hiring_address_building || "",
        hiring_address_landmark: form.hiring_address_landmark || "",
        hiring_address_area: form.hiring_address_area || "",
        hiring_address_city: form.hiring_address_city || "",
        hiring_address_state: form.hiring_address_state || "",
        hiring_address_pincode: form.hiring_address_pincode || "",
      });
      applyClientProfileAddress();
    } else {
      const b = manualAddressBackup || {};
      setForm((p) => ({
        ...p,
        hiring_address_flat: b.hiring_address_flat || "",
        hiring_address_building: b.hiring_address_building || "",
        hiring_address_landmark: b.hiring_address_landmark || "",
        hiring_address_area: b.hiring_address_area || "",
        hiring_address_city: b.hiring_address_city || "",
        hiring_address_state: b.hiring_address_state || "",
        hiring_address_pincode: b.hiring_address_pincode || "",
      }));
      setAddressSource(null);
    }
  };

  const togglePetType = (pet: string) => {
    const current: string[] = form.pet_types || [];
    const counts: Record<string, number> = { ...(form.pet_counts || {}) };
    if (current.includes(pet)) {
      u("pet_types", current.filter((p: string) => p !== pet));
      delete counts[pet];
      u("pet_counts", counts);
    } else {
      u("pet_types", [...current, pet]);
      counts[pet] = 1;
      u("pet_counts", counts);
    }
  };

  const updatePetCount = (pet: string, count: number) => {
    const counts: Record<string, number> = { ...(form.pet_counts || {}) };
    counts[pet] = Math.max(1, count);
    u("pet_counts", counts);
  };

  const handleWorkTypeChange = (v: string) => {
    u("work_type", v);
    if (v === "live_in") {
      u("hours_needed", "24");
    } else {
      const opts = getHoursForType(v);
      if (!opts.includes(form.hours_needed)) u("hours_needed", "");
    }
  };

  const budgetMinNum = parseInt(form.budget_min) || 0;
  const budgetMaxNum = parseInt(form.budget_max) || 0;
  const budgetInvalid = budgetMinNum > 0 && budgetMaxNum > 0 && budgetMinNum > budgetMaxNum;
  const ageMinNum = parseInt(form.pref_age_min) || 0;
  const ageMaxNum = parseInt(form.pref_age_max) || 0;
  const ageInvalid = form.has_preferences && ageMinNum > 0 && ageMaxNum > 0 && ageMinNum > ageMaxNum;

  const save = async () => {
    if (!form.service_type) {
      toast({ title: "Select a service", variant: "destructive" });
      return;
    }
    if (budgetInvalid) {
      toast({ title: "Invalid budget", description: "Min budget cannot be greater than max budget", variant: "destructive" });
      return;
    }
    if (ageInvalid) {
      toast({ title: "Invalid age range", description: "Min age cannot be greater than max age", variant: "destructive" });
      return;
    }
    const petCounts: Record<string, number> = form.pet_counts || {};
    const totalPets = Object.values(petCounts).reduce((a: number, b: number) => a + b, 0);

    // Build skills object (also embeds maid preferences under reserved _preferences key)
    const skillsObj: Record<string, any> = {};
    if (form.service_type && (form.skills?.[form.service_type]?.length > 0)) {
      skillsObj[form.service_type] = form.skills[form.service_type];
    }
    if (form.has_preferences) {
      skillsObj._preferences = {
        enabled: true,
        age_min: form.pref_age_min ? parseInt(form.pref_age_min) : null,
        age_max: form.pref_age_max ? parseInt(form.pref_age_max) : null,
        religion: form.pref_religion || null,
        community: form.pref_caste || null,
        locations: form.pref_locations || [],
        experience: form.pref_experience || "any",
        experience_years: form.pref_experience_years ? parseInt(form.pref_experience_years) : null,
        notes: form.pref_notes || null,
      };
    }

    // Build cook_details if cook service
    let cookDetails = null;
    if (form.service_type === "cook") {
      const isPartTime = form.work_type === "part_time";
      cookDetails = {
        visit_type: isPartTime ? (form.visit_type || "single_visit") : null,
        visits_per_day: isPartTime && form.visit_type === "multi_visit" ? (parseInt(form.visits_per_day) || 2) : (isPartTime ? 1 : null),
        meals_required: form.meals_required || [],
        meals_per_visit: form.meals_per_visit || {},
        diet_type_list: form.diet_type_list || [],
        cuisines: form.cuisines || [],
        selected_dishes: form.selected_dishes || [],
        best_dishes: form.best_dishes || "",
      };
    }

    // Auto-derive single source of truth for short location from structured address
    const derivedLocation = form.hiring_address_area || form.hiring_address_city || form.location || "";

    const payload: any = {
      client_id: clientId,
      service_type: form.service_type,
      location: derivedLocation,
      budget_min: parseInt(form.budget_min) || 0,
      budget_max: parseInt(form.budget_max) || 0,
      hours_needed: form.hours_needed || "8",
      work_type: form.work_type || "full_time",
      status: form.status || "open",
      pipeline_stage: form.pipeline_stage || "Fresh",
      pipeline_reason: form.pipeline_reason || null,
      notes: form.notes || null,
      family_members: parseInt(form.family_members) || null,
      house_type: form.house_type ? `${form.house_type}${form.bhk_type ? ` - ${form.bhk_type}` : ""}` : null,
      hiring_timeline: form.hiring_timeline || null,
      has_pets: form.has_pets || false,
      pet_types: form.pet_types || [],
      pet_count: totalPets,
      pet_counts: petCounts,
      baby_age: form.baby_age || null,
      skills: skillsObj,
      cook_details: cookDetails,
      needs_worker_type: form.needs_worker_type || "either",
      hiring_address_type: form.hiring_address_type || "current",
      hiring_address_flat: form.hiring_address_flat || null,
      hiring_address_building: form.hiring_address_building || null,
      hiring_address_landmark: form.hiring_address_landmark || null,
      hiring_address_area: form.hiring_address_area || null,
      hiring_address_city: form.hiring_address_city || null,
      hiring_address_state: form.hiring_address_state || null,
      hiring_address_pincode: form.hiring_address_pincode || null,
      duration_value: form.duration_value ? parseInt(form.duration_value) : null,
      duration_unit: form.duration_unit || null,
      need_by_date: form.need_by_date || null,
      lead_heat: form.lead_heat || null,
      start_time: form.start_time || null,
      end_time: form.end_time || null,
    };

    if (editId) {
      const { error } = await supabase.from("client_requirements").update(payload).eq("id", editId);
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Requirement updated ✅" });
    } else {
      if (requirements.length >= 10) {
        toast({ title: "Max 10 requirements", variant: "destructive" });
        return;
      }
      const { error } = await supabase.from("client_requirements").insert(payload);
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
      toast({ title: "Requirement added ✅" });
    }
    setForm({ ...EMPTY_FORM });
    setShowForm(false);
    setEditId(null);
    fetchReqs();
  };

  const remove = async (id: string) => {
    await supabase.from("client_requirements").delete().eq("id", id);
    toast({ title: "Removed" });
    fetchReqs();
  };

  const startEdit = (r: Requirement) => {
    const petCounts = (r as any).pet_counts || {};
    // Backward compat: if pet_counts is empty but pet_types exist, init counts to 1
    const counts: Record<string, number> = {};
    (r.pet_types || []).forEach((pt) => {
      counts[pt] = petCounts[pt] || 1;
    });

    const cookD = (r as any).cook_details || null;
    // Parse house_type back into house_type + bhk_type
    const storedHouse = r.house_type || "";
    let parsedHouseType = "";
    let parsedBhkType = "";
    if (storedHouse.includes(" - ")) {
      const parts = storedHouse.split(" - ");
      parsedHouseType = parts[0];
      parsedBhkType = parts[1];
    } else {
      parsedHouseType = storedHouse;
    }
    const allSkills = (r as any).skills || {};
    const savedPrefs = allSkills._preferences || null;
    setForm({
      service_type: r.service_type,
      location: r.location,
      budget_min: r.budget_min.toString(),
      budget_max: r.budget_max.toString(),
      hours_needed: r.hours_needed,
      work_type: r.work_type,
      status: r.status,
      pipeline_stage: (r as any).pipeline_stage || "Fresh",
      pipeline_reason: (r as any).pipeline_reason || "",
      notes: r.notes || "",
      family_members: r.family_members?.toString() || "",
      house_type: parsedHouseType,
      bhk_type: parsedBhkType,
      hiring_timeline: r.hiring_timeline || "",
      start_offset_value: (() => {
        const t = r.hiring_timeline;
        const nbd = (r as any).need_by_date;
        if (!nbd || !["in_days", "in_weeks", "in_months"].includes(t || "")) return "";
        const target = new Date(nbd);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        target.setHours(0, 0, 0, 0);
        const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (t === "in_days") return String(Math.max(1, diffDays));
        if (t === "in_weeks") return String(Math.max(1, Math.round(diffDays / 7)));
        if (t === "in_months") return String(Math.max(1, Math.round(diffDays / 30)));
        return "";
      })(),
      has_pets: r.has_pets || false,
      pet_types: r.pet_types || [],
      pet_counts: counts,
      baby_age: r.baby_age || "",
      skills: allSkills,
      cook_details: cookD,
      visit_type: cookD?.visit_type || "single_visit",
      visits_per_day: cookD?.visits_per_day ? String(cookD.visits_per_day) : "",
      meals_required: cookD?.meals_required || [],
      meals_per_visit: cookD?.meals_per_visit || {},
      diet_type_list: cookD?.diet_type_list || [],
      cuisines: cookD?.cuisines || [],
      selected_dishes: cookD?.selected_dishes || [],
      best_dishes: cookD?.best_dishes || "",
      needs_worker_type: (r as any).needs_worker_type || "either",
      has_preferences: !!savedPrefs?.enabled,
      pref_age_min: savedPrefs?.age_min?.toString() || "",
      pref_age_max: savedPrefs?.age_max?.toString() || "",
      pref_religion: savedPrefs?.religion || "",
      pref_caste: savedPrefs?.community || "",
      pref_locations: savedPrefs?.locations || [],
      pref_experience: savedPrefs?.experience || "any",
      pref_experience_years: savedPrefs?.experience_years?.toString() || "",
      pref_notes: savedPrefs?.notes || "",
      hiring_address_type: (r as any).hiring_address_type || "current",
      hiring_address_flat: (r as any).hiring_address_flat || "",
      hiring_address_building: (r as any).hiring_address_building || "",
      hiring_address_landmark: (r as any).hiring_address_landmark || "",
      hiring_address_area: (r as any).hiring_address_area || "",
      hiring_address_city: (r as any).hiring_address_city || "",
      hiring_address_state: (r as any).hiring_address_state || "",
      hiring_address_pincode: (r as any).hiring_address_pincode || "",
      duration_value: (r as any).duration_value != null ? String((r as any).duration_value) : "",
      duration_unit: (r as any).duration_unit || "",
      need_by_date: (r as any).need_by_date || "",
      lead_heat: (r as any).lead_heat || "",
      start_time: (r as any).start_time || "",
      end_time: (r as any).end_time || "",
    });
    setEditId(r.id);
    setShowForm(true);
  };

  const statusColor = (s: string) => {
    switch (s) {
      case "won": return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
      case "lost": return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
      case "in_progress": return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400";
      default: return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
    }
  };

  const isBabyCare = form.service_type === "babysitter" || form.service_type === "baby_care";
  const isCook = form.service_type === "cook";
  const isLiveIn = form.work_type === "live_in";
  const hoursOptions = getHoursForType(form.work_type);
  const hasSavedClientAddress = !!(
    clientAddress &&
    (clientAddress.address_flat ||
      clientAddress.address_building ||
      clientAddress.address_area ||
      clientAddress.address_city ||
      clientAddress.address_state ||
      clientAddress.address_pincode)
  );

  const allSkillsForService = form.service_type ? getSkillsForService(form.service_type as any) : [];
  const selectedSkills: string[] = form.skills?.[form.service_type] || [];

  const toggleSkill = (skill: string) => {
    const svc = form.service_type;
    if (!svc) return;
    const current: string[] = form.skills?.[svc] || [];
    const updated = current.includes(skill) ? current.filter((s: string) => s !== skill) : [...current, skill];
    u("skills", { ...form.skills, [svc]: updated });
  };

  const selectedCuisines: string[] = form.cuisines || [];
  const toggleCuisine = (c: string) => {
    const updated = selectedCuisines.includes(c) ? selectedCuisines.filter((x: string) => x !== c) : [...selectedCuisines, c];
    u("cuisines", updated);
  };
  const toggleDiet = (val: string) => {
    const dietTypes: string[] = form.diet_type_list || [];
    const updated = dietTypes.includes(val) ? dietTypes.filter((d: string) => d !== val) : [...dietTypes, val];
    u("diet_type_list", updated);
  };
  const cuisineNameToId = Object.fromEntries(dbCuisines.map(c => [c.name, c.id]));
  const selectedCuisineIds = selectedCuisines.map((name: string) => cuisineNameToId[name]).filter(Boolean);
  const autoDishes: string[] = dbDishes.filter(d => selectedCuisineIds.includes(d.cuisine_id)).map(d => d.name);
  const selectedDishes: string[] = form.selected_dishes || [];
  const toggleDish = (d: string) => {
    const updated = selectedDishes.includes(d) ? selectedDishes.filter((x: string) => x !== d) : [...selectedDishes, d];
    u("selected_dishes", updated);
  };

  if (loading) return <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">📌</span>
          <h3 className="text-sm font-semibold text-foreground">Requirements ({requirements.length}/10)</h3>
        </div>
        {!showForm && requirements.length < 10 && (
          <Button size="sm" variant="outline" onClick={() => { setShowForm(true); setEditId(null); setForm({ ...EMPTY_FORM }); }}>
            <Plus className="mr-1 h-3 w-3" /> Add
          </Button>
        )}
      </div>

      {/* Form */}
      {showForm && (
        <Card className="border-dashed border-primary/40">
          <CardContent className="p-4 space-y-3">
            <p className="text-xs font-semibold text-primary">{editId ? "Edit Requirement" : "New Requirement"}</p>

            {/* Service Selector — unified badges */}
            <div className="space-y-1">
              <Label className="text-xs">Service *</Label>
              <ServiceSelector
                selected={form.service_type ? [form.service_type] : []}
                onChange={(svcs) => u("service_type", svcs[0] || "")}
                variant="badges"
                singleSelect
              />
            </div>

            {/* Skills for selected service */}
            {form.service_type && allSkillsForService.length > 0 && (
              <div className="space-y-1.5 rounded-md border p-3">
                <Label className="text-xs font-medium">Skills Needed</Label>
                {isTopWorkService(form.service_type) && intersectTopWork(allSkillsForService, form.service_type).length > 0 && (() => {
                  const state = topWorkState(allSkillsForService, selectedSkills, form.service_type);
                  const variant = state === "all" ? "default" : "outline";
                  const label = state === "all" ? "✓ Top Work" : state === "partial" ? "Top Work (partial)" : "Top Work";
                  return (
                    <Badge
                      variant={variant}
                      className="cursor-pointer text-[10px] px-2 py-1 gap-1 inline-flex items-center mr-1"
                      onClick={() => {
                        const svc = form.service_type;
                        const updated = applyTopWorkToggle(allSkillsForService, selectedSkills, svc);
                        u("skills", { ...form.skills, [svc]: updated });
                      }}
                      title="Quick-select common household tasks"
                    >
                      <Sparkles className="h-3 w-3" />
                      {label}
                    </Badge>
                  );
                })()}
                <div className="flex flex-wrap gap-1.5">
                  {allSkillsForService.map((skill) => (
                    <Badge
                      key={skill}
                      variant={selectedSkills.includes(skill) ? "default" : "outline"}
                      className="cursor-pointer text-[10px] px-2 py-1 transition-colors"
                      onClick={() => toggleSkill(skill)}
                    >
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Cook Details — restored next to Skills (diet/cuisines/dishes only) */}
            {isCook && (
              <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3">
                <Label className="text-xs font-semibold">🍳 Cook Details</Label>
                <div className="space-y-2">
                  <Label className="text-[10px]">Diet Type</Label>
                  <div className="flex flex-wrap gap-2">
                    {DIET_OPTIONS.map((opt) => (
                      <label key={opt.value} className="flex items-center gap-1.5 text-xs cursor-pointer">
                        <Checkbox checked={(form.diet_type_list || []).includes(opt.value)} onCheckedChange={() => toggleDiet(opt.value)} />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px]">Cuisines</Label>
                  <CuisinePicker
                    value={selectedCuisines}
                    onChange={(arr) => u("cuisines", arr)}
                    size="sm"
                  />
                </div>
                {autoDishes.length > 0 && (
                  <div className="space-y-1">
                    <Label className="text-[10px] text-muted-foreground">Popular dishes (tap to select):</Label>
                    <div className="flex flex-wrap gap-1">
                      {[...new Set(autoDishes)].map((dish) => (
                        <Badge key={dish} variant={selectedDishes.includes(dish) ? "default" : "outline"} className="cursor-pointer text-[9px] px-1.5 py-0.5" onClick={() => toggleDish(dish)}>
                          {dish}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-[10px]">Best / Signature Dishes</Label>
                  <ChipInput
                    value={Array.isArray(form.best_dishes) ? form.best_dishes : (form.best_dishes ? String(form.best_dishes).split(",").map((s: string) => s.trim()).filter(Boolean) : [])}
                    onChange={(arr) => u("best_dishes", arr)}
                    placeholder="Type a dish, press Enter…"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {/* Hiring Address — single editable block */}
              <div className="sm:col-span-2 space-y-2 rounded-md border p-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <Label className="text-xs font-medium">📍 Hiring Address</Label>
                  {!editId && (previousRequirementAddress || hasSavedClientAddress) && (
                    <div className="flex items-center gap-3 flex-wrap">
                      {previousRequirementAddress && (
                        <label className="flex items-center gap-1.5 text-[11px] cursor-pointer select-none">
                          <Checkbox
                            checked={addressSource === "previous"}
                            onCheckedChange={(c) => togglePreviousAddress(!!c)}
                          />
                          <MapPin className="h-3 w-3" /> Use Previous Address
                        </label>
                      )}
                      {hasSavedClientAddress && (
                        <label className="flex items-center gap-1.5 text-[11px] cursor-pointer select-none">
                          <Checkbox
                            checked={addressSource === "profile"}
                            onCheckedChange={(c) => toggleClientProfileAddress(!!c)}
                          />
                          <MapPin className="h-3 w-3" /> Use Client Profile Address
                        </label>
                      )}
                    </div>
                  )}
                </div>
                {addressSource && !editId && (
                  <p className="text-[10px] text-muted-foreground italic">
                    {addressSource === "previous"
                      ? "Copied from last requirement — edits here won't change previous requirements."
                      : "Copied from client profile — edits here won't change the client profile."}
                  </p>
                )}
                <div className="space-y-2 pt-1">
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input className="h-9 text-xs" placeholder="Flat / Room" value={form.hiring_address_flat || ""} onChange={(e) => { u("hiring_address_flat", e.target.value); setAddressSource(null); }} />
                    <Input className="h-9 text-xs" placeholder="Building / Street" value={form.hiring_address_building || ""} onChange={(e) => { u("hiring_address_building", e.target.value); setAddressSource(null); }} />
                    <Input className="h-9 text-xs" placeholder="Landmark" value={form.hiring_address_landmark || ""} onChange={(e) => { u("hiring_address_landmark", e.target.value); setAddressSource(null); }} />
                  </div>
                  <LocationCascade
                    hideCountry
                    compact
                    value={{
                      country: "India",
                      state: form.hiring_address_state || null,
                      city: form.hiring_address_city || null,
                      area: form.hiring_address_area || null,
                      pincode: form.hiring_address_pincode || null,
                    }}
                    onChange={(next) => {
                      u("hiring_address_state", next.state || "");
                      u("hiring_address_city", next.city || "");
                      u("hiring_address_area", next.area || "");
                      u("hiring_address_pincode", next.pincode || "");
                      setAddressSource(null);
                    }}
                  />
                </div>
              </div>

              {/* Work Type + Working Hours — shared module */}
              <div className="sm:col-span-2">
                <WorkTypeHoursSelector
                  workType={form.work_type || ""}
                  workHours={form.hours_needed || ""}
                  onWorkTypeChange={handleWorkTypeChange}
                  onWorkHoursChange={(v) => u("hours_needed", v)}
                  startTime={form.start_time || ""}
                  endTime={form.end_time || ""}
                  onStartTimeChange={(v) => u("start_time", v)}
                  onEndTimeChange={(v) => u("end_time", v)}
                  showTimePicker={true}
                />
              </div>

              {/* Cook Visit Logic — only Single/Multi visit + meals, placed below Work Type */}
              {isCook && (
                <div className="sm:col-span-2 space-y-3 rounded-md border border-border bg-muted/30 p-3">
                  <Label className="text-xs font-semibold">🍳 Cook Visit & Meals</Label>
                  {form.work_type === "part_time" ? (
                    <div className="space-y-2">
                      <div className="space-y-1.5">
                        <Label className="text-[10px]">Visit Style</Label>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { v: "single_visit", l: "Single Visit / Day" },
                            { v: "multi_visit", l: "Multi Visit / Day" },
                          ].map((opt) => (
                            <Badge
                              key={opt.v}
                              variant={(form.visit_type || "single_visit") === opt.v ? "default" : "outline"}
                              className="cursor-pointer text-[10px] px-2 py-1"
                              onClick={() => u("visit_type", opt.v)}
                            >
                              {opt.l}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      {(form.visit_type || "single_visit") === "single_visit" && (
                        <div className="space-y-1">
                          <Label className="text-[10px]">Meals Required</Label>
                          <div className="flex flex-wrap gap-2">
                            {["Breakfast", "Lunch", "Dinner"].map((m) => {
                              const arr: string[] = form.meals_required || [];
                              const checked = arr.includes(m);
                              return (
                                <Badge
                                  key={m}
                                  variant={checked ? "default" : "outline"}
                                  className="cursor-pointer text-[10px] px-2 py-1"
                                  onClick={() =>
                                    u(
                                      "meals_required",
                                      checked ? arr.filter((x) => x !== m) : [...arr, m]
                                    )
                                  }
                                >
                                  {m}
                                </Badge>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {form.visit_type === "multi_visit" && (
                        <div className="space-y-2">
                          <div className="space-y-1">
                            <Label className="text-[10px]">Number of Visits</Label>
                            <div className="flex flex-wrap gap-2">
                              {["2", "3", "4"].map((n) => (
                                <Badge
                                  key={n}
                                  variant={String(form.visits_per_day || "") === n ? "default" : "outline"}
                                  className="cursor-pointer text-[10px] px-2 py-1"
                                  onClick={() => u("visits_per_day", n)}
                                >
                                  {n}
                                </Badge>
                              ))}
                            </div>
                          </div>
                          {parseInt(form.visits_per_day) > 0 && (
                            <div className="space-y-1.5">
                              <Label className="text-[10px]">Meal Mapping per Visit</Label>
                              <p className="text-[9px] text-muted-foreground italic">Meals selected in earlier visits are disabled in later visits.</p>
                              <div className="space-y-1">
                                {Array.from({ length: parseInt(form.visits_per_day) || 0 }).map((_, idx) => {
                                  const visitKey = `visit_${idx + 1}`;
                                  const mapping: Record<string, string[]> = form.meals_per_visit || {};
                                  const selected: string[] = mapping[visitKey] || [];
                                  const usedEarlier = new Set<string>();
                                  for (let j = 0; j < idx; j++) {
                                    const k = `visit_${j + 1}`;
                                    (mapping[k] || []).forEach((m) => usedEarlier.add(m));
                                  }
                                  return (
                                    <div key={visitKey} className="flex items-center gap-2 flex-wrap">
                                      <span className="text-[10px] text-muted-foreground w-14">Visit {idx + 1}:</span>
                                      {["Breakfast", "Lunch", "Dinner"].map((m) => {
                                        const checked = selected.includes(m);
                                        const disabled = !checked && usedEarlier.has(m);
                                        return (
                                          <Badge
                                            key={m}
                                            variant={checked ? "default" : "outline"}
                                            className={`text-[9px] px-1.5 py-0.5 ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
                                            onClick={() => {
                                              if (disabled) return;
                                              const next = checked ? selected.filter((x) => x !== m) : [...selected, m];
                                              u("meals_per_visit", { ...mapping, [visitKey]: next });
                                            }}
                                          >
                                            {m}
                                          </Badge>
                                        );
                                      })}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <Label className="text-[10px]">Meals Needed (optional)</Label>
                      <div className="flex flex-wrap gap-2">
                        {["Breakfast", "Lunch", "Dinner"].map((m) => {
                          const arr: string[] = form.meals_required || [];
                          const checked = arr.includes(m);
                          return (
                            <Badge
                              key={m}
                              variant={checked ? "default" : "outline"}
                              className="cursor-pointer text-[10px] px-2 py-1"
                              onClick={() =>
                                u(
                                  "meals_required",
                                  checked ? arr.filter((x) => x !== m) : [...arr, m]
                                )
                              }
                            >
                              {m}
                            </Badge>
                          );
                        })}
                      </div>
                      {!form.work_type && (
                        <p className="text-[9px] text-amber-600 dark:text-amber-400 italic">Select a Work Type above to configure cook visit logic.</p>
                      )}
                      {form.work_type && form.work_type !== "part_time" && (
                        <p className="text-[9px] text-muted-foreground italic">Visit scheduling not applicable for {form.work_type === "live_in" ? "live-in" : "full-time"} cooks.</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Need Worker Type — exact match preferred */}
              <div className="space-y-1">
                <Label className="text-xs">Need Worker Type</Label>
                <Select value={form.needs_worker_type || "either"} onValueChange={(v) => u("needs_worker_type", v)}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Any" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="single_female">Single Female</SelectItem>
                    <SelectItem value="single_male">Single Male</SelectItem>
                    <SelectItem value="couple">Couple (combined package salary)</SelectItem>
                    <SelectItem value="either">Any</SelectItem>
                  </SelectContent>
                </Select>
                {form.needs_worker_type === "couple" && (
                  <p className="text-[10px] italic text-muted-foreground">Budget min/max = combined package for both workers.</p>
                )}
              </div>

              {/* Budget — uses shared SalaryRangeSelector with admin-managed presets + min<=max validation */}
              <div className="sm:col-span-2">
                <SalaryRangeSelector
                  workType={form.work_type || "full_time"}
                  min={budgetMinNum || null}
                  max={budgetMaxNum || null}
                  onChange={(min, max) => {
                    u("budget_min", min != null ? String(min) : "");
                    u("budget_max", max != null ? String(max) : "");
                  }}
                />
              </div>


              <div className="space-y-1">
                <Label className="text-xs">Family Members</Label>
                <SearchableSelect
                  value={form.family_members || ""}
                  onChange={(v) => u("family_members", v)}
                  options={["1", "2", "3", "4", "5", "6", "7", "8", "9", "10+"]}
                  placeholder="Select"
                  searchPlaceholder="Search..."
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">House Type</Label>
                <Select value={form.house_type || ""} onValueChange={(v) => { u("house_type", v); u("bhk_type", ""); }}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select house type" /></SelectTrigger>
                  <SelectContent>
                    {HOUSE_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {form.house_type && (
                <div className="space-y-1">
                  <Label className="text-xs">BHK</Label>
                  <Select value={form.bhk_type || ""} onValueChange={(v) => u("bhk_type", v)}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select BHK" /></SelectTrigger>
                    <SelectContent>
                      {BHK_OPTIONS.map((b) => (
                        <SelectItem key={b} value={b}>{b}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1 sm:col-span-2 rounded-md border border-border/60 bg-muted/20 p-3">
                <Label className="text-xs font-medium">📅 Requirement Start Need</Label>
                <p className="text-[10px] text-muted-foreground -mt-0.5">When does the client need service to begin?</p>
                <div className="grid gap-2 sm:grid-cols-3 mt-2">
                  <SearchableSelect
                    value={form.hiring_timeline || ""}
                    onChange={(v) => {
                      u("hiring_timeline", v);
                      if (v === "immediate") {
                        u("start_offset_value", "");
                        u("need_by_date", new Date().toISOString().slice(0, 10));
                      } else if (v === "flexible") {
                        u("start_offset_value", "");
                        u("need_by_date", "");
                      } else {
                        u("start_offset_value", "");
                        u("need_by_date", "");
                      }
                    }}
                    options={[
                      { value: "immediate", label: "Immediately" },
                      { value: "in_days", label: "In X Days" },
                      { value: "in_weeks", label: "In X Weeks" },
                      { value: "in_months", label: "In X Months" },
                      { value: "specific_date", label: "Specific Date" },
                      { value: "flexible", label: "Flexible" },
                    ]}
                    placeholder="Select start need"
                    searchPlaceholder="Search..."
                  />
                  {(form.hiring_timeline === "in_days" ||
                    form.hiring_timeline === "in_weeks" ||
                    form.hiring_timeline === "in_months") && (
                    <Input
                      type="number"
                      min="1"
                      className="h-9 text-xs"
                      placeholder={
                        form.hiring_timeline === "in_days"
                          ? "Number of days"
                          : form.hiring_timeline === "in_weeks"
                          ? "Number of weeks"
                          : "Number of months"
                      }
                      value={form.start_offset_value || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        u("start_offset_value", val);
                        const n = parseInt(val);
                        if (n > 0) {
                          const d = new Date();
                          if (form.hiring_timeline === "in_days") d.setDate(d.getDate() + n);
                          else if (form.hiring_timeline === "in_weeks") d.setDate(d.getDate() + n * 7);
                          else if (form.hiring_timeline === "in_months") d.setMonth(d.getMonth() + n);
                          u("need_by_date", d.toISOString().slice(0, 10));
                        } else {
                          u("need_by_date", "");
                        }
                      }}
                    />
                  )}
                  {form.hiring_timeline === "specific_date" && (
                    <Input
                      type="date"
                      className="h-9 text-xs"
                      value={form.need_by_date || ""}
                      onChange={(e) => u("need_by_date", e.target.value)}
                    />
                  )}
                </div>
                {form.need_by_date && form.hiring_timeline && form.hiring_timeline !== "flexible" && (
                  <p className="text-[10px] text-muted-foreground mt-1.5 italic">
                    🎯 Target start date: {new Date(form.need_by_date).toLocaleDateString()}
                  </p>
                )}
              </div>

              {/* Need Duration — value + unit */}
              <div className="space-y-1 sm:col-span-2 rounded-md border border-border/60 bg-muted/20 p-3">
                <Label className="text-xs font-medium">⏳ Need Duration</Label>
                <p className="text-[10px] text-muted-foreground -mt-0.5">How long is the service needed?</p>
                <div className="grid gap-2 sm:grid-cols-2 mt-2">
                  <Input
                    type="number"
                    min="1"
                    className="h-9 text-xs"
                    placeholder="e.g. 3"
                    value={form.duration_value || ""}
                    onChange={(e) => u("duration_value", e.target.value)}
                    disabled={form.duration_unit === "flexible"}
                  />
                  <SearchableSelect
                    value={form.duration_unit || ""}
                    onChange={(v) => {
                      u("duration_unit", v);
                      if (v === "flexible") u("duration_value", "");
                    }}
                    options={[
                      { value: "day", label: "Day(s)" },
                      { value: "week", label: "Week(s)" },
                      { value: "month", label: "Month(s)" },
                      { value: "year", label: "Year(s)" },
                      { value: "flexible", label: "Flexible" },
                    ]}
                    placeholder="Unit"
                    searchPlaceholder="Search unit..."
                  />
                </div>
                {/* Smart suggestion only — never auto-saves */}
                {(() => {
                  const v = parseInt(form.duration_value) || 0;
                  const unit = form.duration_unit;
                  const totalDays =
                    unit === "day" ? v :
                    unit === "week" ? v * 7 :
                    unit === "month" ? v * 30 :
                    unit === "year" ? v * 365 : 0;
                  if (v > 0 && totalDays > 0 && totalDays <= 30) {
                    return (
                      <p className="text-[10px] text-amber-600 dark:text-amber-400 italic pt-1">
                        💡 Short duration — consider marking client as "Not Legit" in Lead Qualification.
                      </p>
                    );
                  }
                  return null;
                })()}
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Requirement Status</Label>
                <SearchableSelectWithAdd
                  value={form.pipeline_stage || "Fresh"}
                  onChange={(v) => u("pipeline_stage", v)}
                  options={pipelineStages.map((s: any) => s.name)}
                  placeholder="Select stage"
                  searchPlaceholder="Search or type new stage..."
                  addNew={{
                    fieldName: "pipeline_stage",
                    table: "pipeline_stages",
                    extraInsert: { category: "active", sort_order: (pipelineStages?.length || 0) + 1 },
                    onAdded: async () => {
                      const { data: ps } = await supabase.from("pipeline_stages").select("*").order("sort_order");
                      if (ps) setPipelineStages(ps);
                    },
                    createdBy: "Caller",
                  }}
                />
                {(() => {
                  const stage = pipelineStages.find((s: any) => s.name === form.pipeline_stage);
                  const cat = (stage?.category || "").toLowerCase();
                  const stageName = (form.pipeline_stage || "").toLowerCase();
                  const isLost = cat === "lost" || stageName === "lost";
                  const isHold = cat === "hold" || cat === "on_hold" || stageName.includes("hold");
                  if (!isLost && !isHold) return null;
                  return (
                    <div className="space-y-1 pt-1">
                      <Label className="text-[10px] text-muted-foreground">
                        {isLost ? "Lost Reason *" : "Hold Reason *"}
                      </Label>
                      <SearchableSelectWithAdd
                        value={form.pipeline_reason || ""}
                        onChange={(v) => u("pipeline_reason", v)}
                        options={(reasonOpts[isLost ? "lost" : "hold"] || []).map((r: any) => r.name)}
                        placeholder={isLost ? "Select lost reason" : "Select hold reason"}
                        searchPlaceholder={isLost ? "Search or add lost reason..." : "Search or add hold reason..."}
                        addNew={{
                          fieldName: isLost ? "lost_reason" : "hold_reason",
                          table: isLost ? "lost_reasons" : "hold_reasons",
                          onAdded: async () => { await loadReasons(); },
                          createdBy: "Caller",
                        }}
                      />
                    </div>
                  );
                })()}
              </div>

              {/* Lead Heat — per requirement (urgency) */}
              <div className="space-y-1">
                <Label className="text-xs">🔥 Lead Heat</Label>
                <Select value={form.lead_heat || ""} onValueChange={(v) => u("lead_heat", v)}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Not set" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hot">🔥 Hot</SelectItem>
                    <SelectItem value="warm">🌤 Warm</SelectItem>
                    <SelectItem value="just_asking">💬 Just Asking</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Baby Age */}
              {isBabyCare && (
                <div className="space-y-1">
                  <Label className="text-xs">👶 Baby Age</Label>
                  <Select value={form.baby_age || ""} onValueChange={(v) => u("baby_age", v)}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select age" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="newborn">Newborn (0-3 months)</SelectItem>
                      <SelectItem value="infant">Infant (3-12 months)</SelectItem>
                      <SelectItem value="toddler">Toddler (1-3 years)</SelectItem>
                      <SelectItem value="preschool">Preschool (3-5 years)</SelectItem>
                      <SelectItem value="school_age">School Age (5-10 years)</SelectItem>
                      <SelectItem value="preteen">Preteen (10-13 years)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Pet Module — per-type counts */}
              <div className="space-y-2 sm:col-span-2 rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">🐾 Do you have pets?</Label>
                  <Switch checked={form.has_pets || false} onCheckedChange={(v) => u("has_pets", v)} />
                </div>
                {form.has_pets && (
                  <div className="space-y-2 pt-1">
                    <div className="space-y-1">
                      <Label className="text-xs">Select Pet Types</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {PET_OPTIONS.map((pet) => (
                          <Badge
                            key={pet}
                            variant={(form.pet_types || []).includes(pet) ? "default" : "outline"}
                            className="cursor-pointer text-[10px]"
                            onClick={() => togglePetType(pet)}
                          >
                            {pet}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    {/* Per-pet-type count inputs */}
                    {(form.pet_types || []).length > 0 && (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {(form.pet_types || []).map((pet: string) => (
                          <div key={pet} className="space-y-1">
                            <Label className="text-[10px] text-muted-foreground">How many {pet}s?</Label>
                            <Input
                              type="number"
                              className="h-8 text-xs w-full"
                              min="1"
                              max="20"
                              value={(form.pet_counts || {})[pet] || 1}
                              onChange={(e) => updatePetCount(pet, parseInt(e.target.value) || 1)}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Maid Preferences — collapsible toggle */}
              <div className="space-y-2 sm:col-span-2 rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">✨ Do you have specific maid preferences?</Label>
                  <Switch checked={form.has_preferences || false} onCheckedChange={(v) => u("has_preferences", v)} />
                </div>
                {form.has_preferences && (
                  <div className="pt-2">
                    <MaidPreferencesForm form={form} onChange={u} />
                  </div>
                )}
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Notes</Label>
                <Textarea className="text-xs" rows={2} value={form.notes || ""} onChange={(e) => u("notes", e.target.value)} placeholder="Any specific details..." />
              </div>
            </div>
            {(budgetInvalid || ageInvalid) && (
              <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {budgetInvalid && <p>⚠️ Min budget cannot be greater than max budget.</p>}
                {ageInvalid && <p>⚠️ Min age cannot be greater than max age.</p>}
              </div>
            )}
            <div className="flex gap-2">
              <Button size="sm" onClick={save} disabled={budgetInvalid || ageInvalid}>
                <Check className="mr-1 h-3 w-3" /> {editId ? "Update" : "Save"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => { setShowForm(false); setEditId(null); setForm({ ...EMPTY_FORM }); }}>
                <X className="mr-1 h-3 w-3" /> Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Accordion List */}
      {requirements.length === 0 && !showForm && (
        <p className="text-xs text-muted-foreground text-center py-4">No requirements yet. Add one to get started.</p>
      )}
      {requirements.length > 0 && (
        <Accordion type="multiple" className="space-y-2">
          {requirements.map((req) => {
            const petCounts = (req as any).pet_counts || {};
            const petSummary = Object.entries(petCounts).map(([type, count]) => `${count} ${type}`).join(", ");
            const reqAllSkills = (req as any).skills || {};
            const savedPrefs = reqAllSkills._preferences || null;
            const workerTypeLabel: Record<string, string> = {
              single_female: "Single Female",
              single_male: "Single Male",
              couple: "Couple",
              either: "Any",
            };
            const needsWT = (req as any).needs_worker_type || "either";

            return (
              <AccordionItem key={req.id} value={req.id} className="border rounded-lg overflow-hidden">
                <div className="flex items-center px-3 py-2">
                  <AccordionTrigger className="flex-1 py-0 hover:no-underline">
                    <div className="flex items-center gap-2 text-left flex-wrap">
                      <span className="text-sm font-medium">{iconMap[req.service_type]} {labelMap[req.service_type] || req.service_type}</span>
                      <Badge className={`text-[10px] ${statusColor(req.status)}`}>{req.status}</Badge>
                      {req.location && <span className="text-[10px] text-muted-foreground flex items-center gap-0.5"><MapPin className="h-3 w-3" />{req.location}</span>}
                      <span className="text-[10px] text-muted-foreground">₹{req.budget_min / 1000}-{req.budget_max / 1000}K</span>
                      {needsWT !== "either" && <Badge variant="outline" className="text-[9px]">👤 {workerTypeLabel[needsWT]}</Badge>}
                      {savedPrefs?.enabled && <Badge variant="outline" className="text-[9px]">✨ Preferences</Badge>}
                      {(req as any).lead_heat && (
                        <Badge variant="outline" className="text-[9px]">
                          {(req as any).lead_heat === "hot" ? "🔥 Hot" : (req as any).lead_heat === "warm" ? "🌤 Warm" : "💬 Just Asking"}
                        </Badge>
                      )}
                    </div>
                  </AccordionTrigger>
                  <div className="flex gap-1 shrink-0 ml-2 items-center" onClick={(e) => e.stopPropagation()}>
                    <PipelineStageBadge
                      currentStage={(req as any).pipeline_stage || "Fresh"}
                      stages={pipelineStages}
                      onChangeStage={async (stage, reason) => {
                        const payload: any = { pipeline_stage: stage };
                        if (reason) payload.pipeline_reason = reason;
                        await supabase.from("client_requirements").update(payload).eq("id", req.id);
                        fetchReqs();
                        toast({ title: `Stage → ${stage}` });
                        // Trigger contract popup when moved into a closed-category stage
                        const stageObj = pipelineStages.find((s: any) => s.name === stage);
                        if (stageObj?.category === "closed") {
                          setContractPrompt({
                            requirementId: req.id,
                            assignedMaidId: (req as any).assigned_maid_id || null,
                          });
                        }
                      }}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[10px] gap-1"
                      onClick={() => navigate(`/match-engine?requirementId=${req.id}`)}
                    >
                      <Sparkles className="h-3 w-3" /> Auto Match
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => startEdit(req)}>
                      <Edit className="h-3 w-3" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => setDeleteTarget({ id: req.id, name: `${labelMap[req.service_type] || req.service_type} - ${req.location || "No location"}` })}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <AccordionContent className="px-3 pb-3">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
                    <div>
                      <p className="text-[10px] text-muted-foreground">Work Type</p>
                      <p className="font-medium">{(req.work_type || "full_time").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Working Hours</p>
                      <p className="font-medium">{req.hours_needed === "24" ? "24 Hrs (Live-in)" : `${req.hours_needed} Hrs`}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Budget</p>
                      <p className="font-medium">₹{req.budget_min.toLocaleString()} - ₹{req.budget_max.toLocaleString()}</p>
                    </div>
                    {req.location && (
                      <div>
                        <p className="text-[10px] text-muted-foreground">Location</p>
                        <p className="font-medium">{req.location}</p>
                      </div>
                    )}
                    {req.house_type && (
                      <div>
                        <p className="text-[10px] text-muted-foreground">House Type</p>
                        <p className="font-medium">{req.house_type}</p>
                      </div>
                    )}
                    {req.family_members && (
                      <div>
                        <p className="text-[10px] text-muted-foreground">Family Members</p>
                        <p className="font-medium">{req.family_members}</p>
                      </div>
                    )}
                    {req.hiring_timeline && (
                      <div>
                        <p className="text-[10px] text-muted-foreground">📅 Start Need</p>
                        <p className="font-medium">
                          {({
                            immediate: "Immediately",
                            in_days: "In Days",
                            in_weeks: "In Weeks",
                            in_months: "In Months",
                            specific_date: "Specific Date",
                            flexible: "Flexible",
                          } as Record<string, string>)[req.hiring_timeline] ||
                            req.hiring_timeline.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                        </p>
                      </div>
                    )}
                    {((req as any).duration_value || (req as any).duration_unit) && (
                      <div>
                        <p className="text-[10px] text-muted-foreground">⏳ Need Duration</p>
                        <p className="font-medium">
                          {(req as any).duration_unit === "flexible"
                            ? "Flexible"
                            : `${(req as any).duration_value || ""} ${(req as any).duration_unit || ""}`.trim()}
                        </p>
                      </div>
                    )}
                    {(req as any).need_by_date && (
                      <div>
                        <p className="text-[10px] text-muted-foreground">📅 Need By</p>
                        <p className="font-medium">{new Date((req as any).need_by_date).toLocaleDateString()}</p>
                      </div>
                    )}
                    {((req as any).start_time || (req as any).end_time) && (
                      <div>
                        <p className="text-[10px] text-muted-foreground">🕒 Daily Timing</p>
                        <p className="font-medium">{(req as any).start_time || "?"} – {(req as any).end_time || "?"}</p>
                      </div>
                    )}
                    {req.has_pets && petSummary && (
                      <div>
                        <p className="text-[10px] text-muted-foreground">🐾 Pets</p>
                        <p className="font-medium">{petSummary}</p>
                      </div>
                    )}
                    {req.baby_age && (
                      <div>
                        <p className="text-[10px] text-muted-foreground">👶 Baby Age</p>
                        <p className="font-medium">{req.baby_age.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-[10px] text-muted-foreground">Need Worker Type</p>
                      <p className="font-medium">{workerTypeLabel[needsWT]}</p>
                    </div>
                  </div>

                  {/* Skills checklist */}
                  {(() => {
                    const reqSkills = (req as any).skills || {};
                    const svcSkills = getSkillsForService(req.service_type as any);
                    const clientSkills: string[] = reqSkills[req.service_type] || [];
                    if (svcSkills.length === 0 && clientSkills.length === 0) return null;
                    return (
                      <div className="mt-2 pt-2 border-t">
                        <p className="text-[10px] text-muted-foreground font-semibold mb-1">Skills Needed</p>
                        <div className="grid grid-cols-2 gap-1">
                          {svcSkills.map((skill) => {
                            const has = clientSkills.includes(skill);
                            return (
                              <div key={skill} className={`flex items-center gap-1.5 text-[11px] ${has ? "text-foreground" : "text-muted-foreground/40"}`}>
                                {has ? <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" /> : <Circle className="h-3 w-3 shrink-0" />}
                                {skill}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Cook details display */}
                  {(() => {
                    const cookD = (req as any).cook_details;
                    if (!cookD || req.service_type !== "cook") return null;
                    return (
                      <div className="mt-2 pt-2 border-t">
                        <p className="text-[10px] text-muted-foreground font-semibold mb-1">🍳 Cook Details</p>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          {cookD.diet_type_list?.length > 0 && (
                            <div>
                              <p className="text-[10px] text-muted-foreground">Diet Type</p>
                              <p className="font-medium">{cookD.diet_type_list.map((d: string) => d.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())).join(", ")}</p>
                            </div>
                          )}
                          {cookD.cuisines?.length > 0 && (
                            <div>
                              <p className="text-[10px] text-muted-foreground">Cuisines</p>
                              <p className="font-medium">{cookD.cuisines.join(", ")}</p>
                            </div>
                          )}
                          {cookD.selected_dishes?.length > 0 && (
                            <div className="col-span-2">
                              <p className="text-[10px] text-muted-foreground">Dishes</p>
                              <div className="flex flex-wrap gap-1 mt-0.5">
                                {cookD.selected_dishes.map((d: string) => (
                                  <Badge key={d} variant="outline" className="text-[9px]">{d}</Badge>
                                ))}
                              </div>
                            </div>
                          )}
                          {(Array.isArray(cookD.best_dishes) ? cookD.best_dishes.length > 0 : !!cookD.best_dishes) && (
                            <div className="col-span-2">
                              <p className="text-[10px] text-muted-foreground">Best / Signature Dishes</p>
                              <p className="font-medium">{Array.isArray(cookD.best_dishes) ? cookD.best_dishes.join(", ") : cookD.best_dishes}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Maid Preferences Summary */}
                  {savedPrefs?.enabled && (
                    <div className="mt-2 pt-2 border-t">
                      <p className="text-[10px] text-muted-foreground font-semibold mb-1">✨ Maid Preferences</p>
                      <div className="flex flex-wrap gap-1.5">
                        {(savedPrefs.age_min || savedPrefs.age_max) && (
                          <Badge variant="outline" className="text-[10px]">Age: {savedPrefs.age_min || "?"}–{savedPrefs.age_max || "?"}</Badge>
                        )}
                        {savedPrefs.religion && <Badge variant="outline" className="text-[10px]">Religion: {savedPrefs.religion}</Badge>}
                        {savedPrefs.community && <Badge variant="outline" className="text-[10px]">Community: {savedPrefs.community}</Badge>}
                        {savedPrefs.experience && savedPrefs.experience !== "any" && (
                          <Badge variant="outline" className="text-[10px]">
                            Exp: {savedPrefs.experience}{savedPrefs.experience_years ? ` (${savedPrefs.experience_years}+ yrs)` : ""}
                          </Badge>
                        )}
                        {(savedPrefs.locations || []).map((loc: string) => (
                          <Badge key={loc} variant="outline" className="text-[10px]">📍 {loc}</Badge>
                        ))}
                      </div>
                      {savedPrefs.notes && (
                        <p className="text-[11px] mt-1.5 italic text-muted-foreground">"{savedPrefs.notes}"</p>
                      )}
                    </div>
                  )}

                  {req.notes && (
                    <div className="mt-2 pt-2 border-t">
                      <p className="text-[10px] text-muted-foreground">Notes</p>
                      <p className="text-xs">{req.notes}</p>
                    </div>
                  )}

                  {/* Suggested Maids - Auto Match */}
                  <SuggestedMaids
                    requirementId={req.id}
                    clientId={clientId}
                    requirement={{
                      service_type: req.service_type,
                      location: req.location,
                      budget_min: req.budget_min,
                      budget_max: req.budget_max,
                      hours_needed: req.hours_needed,
                      work_type: req.work_type,
                      skills: req.skills as Record<string, string[]>,
                    }}
                  />

                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <DeleteConfirmDialog
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => { remove(deleteTarget.id); setDeleteTarget(null); }}
          entityName={deleteTarget.name}
          entityType="requirement"
        />
      )}

      {/* Contract trigger: popup when pipeline moves to a closed-category stage */}
      <AlertDialog open={!!contractPrompt} onOpenChange={(o) => !o && setContractPrompt(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>📄 Create Contract Now?</AlertDialogTitle>
            <AlertDialogDescription>
              This requirement just moved to a <span className="font-semibold text-foreground">closed</span> stage.
              {contractPrompt?.assignedMaidId
                ? " Would you like to create the contract now using the assigned maid?"
                : " No maid is assigned to this requirement yet — assign one (via Auto Match) before creating a contract."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Later</AlertDialogCancel>
            <AlertDialogAction
              disabled={!contractPrompt?.assignedMaidId}
              onClick={() => {
                if (!contractPrompt?.assignedMaidId) return;
                setContractDialog({
                  requirementId: contractPrompt.requirementId,
                  maidId: contractPrompt.assignedMaidId,
                });
                setContractPrompt(null);
              }}
            >
              <FileText className="mr-1 h-3 w-3" /> Create Contract
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {contractDialog && (
        <CreateContractDialog
          open={!!contractDialog}
          onClose={() => setContractDialog(null)}
          clientId={clientId}
          maidId={contractDialog.maidId}
          requirementId={contractDialog.requirementId}
          onCreated={() => { setContractDialog(null); fetchReqs(); }}
        />
      )}
    </div>
  );
}
