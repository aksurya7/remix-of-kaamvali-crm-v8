import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/activityLogger";

/**
 * GLOBAL CONTRACT SERVICE — single source of truth.
 * Every trigger (Requirement closed, Client Profile button, SharePipeline,
 * Manual admin create, Renewal) MUST go through this file.
 *
 * Responsibilities:
 *  - Block duplicate active contracts (DB partial unique index also enforces).
 *  - Insert contract row.
 *  - Side-effects (requirement → matched/Hired, maid times_hired, client enrolled,
 *    revenue auto-create on fee_received) are handled by the
 *    `sync_contract_side_effects` Postgres trigger.
 *  - Provide helpers for cancel / complete / replace + reopen requirement prompt.
 */

export type ContractStatus = "draft" | "active" | "completed" | "cancelled" | "replaced";

export interface CreateContractInput {
  client_id: string;
  maid_id: string;
  requirement_id?: string | null;
  share_id?: string | null;
  renewal_of?: string | null;
  status?: ContractStatus;
  contract_duration_months?: number | null;
  custom_duration?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  trial_days?: number;
  trial_completed?: boolean;
  fee_type?: string;
  total_fee?: number;
  fee_received?: boolean;
  advance_taken?: boolean;
  advance_amount?: number;
  advance_reason?: string | null;
  replacements_allowed?: number;
  custom_terms?: string | null;
  notes?: string | null;
  payment_mode?: string | null;
  transaction_id?: string | null;
  template_type?: string;
}

export interface CreateContractResult {
  ok: boolean;
  contractId?: string;
  error?: string;
  duplicate?: boolean;
}

export async function hasActiveContractForRequirement(requirementId: string): Promise<boolean> {
  const { data } = await supabase
    .from("contracts")
    .select("id")
    .eq("requirement_id", requirementId)
    .eq("status", "active")
    .limit(1);
  return !!(data && data.length > 0);
}

export async function createContract(input: CreateContractInput): Promise<CreateContractResult> {
  // UI-side guard (DB also enforces via unique index)
  if (input.requirement_id) {
    const dup = await hasActiveContractForRequirement(input.requirement_id);
    if (dup) {
      return { ok: false, duplicate: true, error: "An active contract already exists for this requirement." };
    }
  }

  const payload = {
    client_id: input.client_id,
    maid_id: input.maid_id,
    requirement_id: input.requirement_id || null,
    share_id: input.share_id || null,
    renewal_of: input.renewal_of || null,
    status: input.status || "active",
    contract_duration_months: input.contract_duration_months ?? null,
    custom_duration: input.custom_duration ?? null,
    start_date: input.start_date || new Date().toISOString().split("T")[0],
    end_date: input.end_date || null,
    trial_days: input.trial_days ?? 0,
    trial_completed: input.trial_completed ?? false,
    fee_type: input.fee_type || "salary_based",
    total_fee: input.total_fee ?? 0,
    fee_received: input.fee_received ?? false,
    advance_taken: input.advance_taken ?? false,
    advance_amount: input.advance_taken ? (input.advance_amount ?? 0) : 0,
    advance_reason: input.advance_taken ? (input.advance_reason || null) : null,
    replacements_allowed: input.replacements_allowed ?? 3,
    custom_terms: input.custom_terms || null,
    notes: input.notes || null,
    payment_mode: input.payment_mode || null,
    transaction_id: input.transaction_id || null,
    template_type: input.template_type || "custom",
  };

  const { data, error } = await supabase
    .from("contracts")
    .insert(payload as any)
    .select("id")
    .single();

  if (error) {
    const isDup = /contracts_one_active_per_requirement/i.test(error.message);
    return { ok: false, duplicate: isDup, error: isDup
      ? "An active contract already exists for this requirement."
      : error.message };
  }

  await logActivity("client_edited", "Contract created", "client", input.client_id, {
    contract_id: data.id,
    maid_id: input.maid_id,
    requirement_id: input.requirement_id,
  });

  return { ok: true, contractId: data.id };
}

/** Update contract status with proper side-effects on requirement reopening. */
export async function updateContractStatus(
  contractId: string,
  newStatus: ContractStatus,
  opts: { cancel_reason?: string; reopenRequirement?: boolean } = {}
): Promise<{ ok: boolean; error?: string }> {
  const updates: any = { status: newStatus };
  if (newStatus === "cancelled") {
    updates.cancelled_at = new Date().toISOString();
    if (opts.cancel_reason) updates.cancel_reason = opts.cancel_reason;
  }

  // Get contract first for requirement sync
  const { data: contract } = await supabase
    .from("contracts")
    .select("id, requirement_id, client_id")
    .eq("id", contractId)
    .single();

  const { error } = await supabase.from("contracts").update(updates).eq("id", contractId);
  if (error) return { ok: false, error: error.message };

  // Reopen requirement if asked
  if (contract?.requirement_id && (newStatus === "cancelled" || newStatus === "replaced") && opts.reopenRequirement) {
    await supabase
      .from("client_requirements")
      .update({ status: "open", assigned_maid_id: null, pipeline_stage: "Searching", updated_at: new Date().toISOString() })
      .eq("id", contract.requirement_id);
  }

  await logActivity("client_edited", `Contract ${newStatus}`, "client", contract?.client_id, {
    contract_id: contractId,
    new_status: newStatus,
  });
  return { ok: true };
}
