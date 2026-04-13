import { supabase } from "@/integrations/supabase/client";

export type ActionType =
  | "maid_added"
  | "maid_edited"
  | "client_added"
  | "client_edited"
  | "match_searched"
  | "profile_viewed"
  | "profile_shared"
  | "data_exported"
  | "chat_action"
  | "record_deleted"
  | "record_restored"
  | "record_permanently_deleted"
  | "bulk_deleted"
  | "replacement_request_created"
  | "replacement_maid_assigned";

export async function logActivity(
  actionType: ActionType,
  description: string,
  relatedEntityType?: "maid" | "client",
  relatedEntityId?: string,
  metadata?: Record<string, any>
) {
  try {
    await supabase.from("activity_logs").insert({
      user_name: "Admin",
      action_type: actionType,
      description,
      related_entity_type: relatedEntityType || null,
      related_entity_id: relatedEntityId || null,
      metadata: metadata || {},
    });
  } catch {
    // Silently fail - logging should never break the app
  }
}
