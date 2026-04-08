import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { logActivity } from "@/lib/activityLogger";
import { Search, User, Copy, Loader2 } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  maidId: string;
  maidName: string;
  shareUrl: string;
}

export default function ShareWithClientDialog({ open, onClose, maidId, maidName, shareUrl }: Props) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const doSearch = async (q: string) => {
    setSearch(q);
    if (q.length < 2) { setResults([]); return; }
    setSearching(true);
    const { data } = await supabase.from("clients")
      .select("id, client_name, phone, location")
      .is("deleted_at", null)
      .or(`client_name.ilike.%${q}%,phone.ilike.%${q}%`)
      .limit(10);
    setResults(data || []);
    setSearching(false);
  };

  const shareWithClient = async (client: any) => {
    setSaving(true);

    // Check if already shared
    const { data: existing } = await supabase.from("profile_shares")
      .select("id")
      .eq("maid_id", maidId)
      .eq("client_id", client.id)
      .maybeSingle();

    if (existing) {
      toast({ title: "Already shared with this client", variant: "destructive" });
      setSaving(false);
      return;
    }

    const { error } = await supabase.from("profile_shares").insert({
      maid_id: maidId,
      client_id: client.id,
      shared_by: "Admin",
      status: "shared",
    });

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setSaving(false);
      return;
    }

    // Increment times_shared
    await supabase.rpc("", {}).catch(() => {});
    await supabase.from("maids").update({ times_shared: undefined }).eq("id", "never"); // no-op, we'll use raw
    // Simple increment
    const { data: maid } = await supabase.from("maids").select("times_shared").eq("id", maidId).maybeSingle();
    if (maid) {
      await supabase.from("maids").update({ times_shared: (maid.times_shared || 0) + 1 }).eq("id", maidId);
    }

    // Copy link
    await navigator.clipboard.writeText(shareUrl);

    logActivity("profile_shared", `Shared ${maidName} with ${client.client_name}`, "maid", maidId, {
      client_id: client.id,
      client_name: client.client_name,
    });

    toast({ title: `Profile shared with ${client.client_name} & link copied! 🔗` });
    setSaving(false);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share {maidName}'s Profile</DialogTitle>
          <DialogDescription>Select a client to share this profile with. The link will be copied to clipboard.</DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search client by name or phone..."
            value={search}
            onChange={(e) => doSearch(e.target.value)}
            autoFocus
          />
        </div>

        {searching && <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div>}

        <div className="max-h-60 overflow-y-auto space-y-1">
          {results.map((client) => (
            <button
              key={client.id}
              disabled={saving}
              onClick={() => shareWithClient(client)}
              className="w-full text-left px-3 py-2.5 rounded-md hover:bg-muted flex items-center gap-3 transition-colors"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <User className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{client.client_name}</p>
                <p className="text-xs text-muted-foreground">{client.phone} {client.location && `• ${client.location}`}</p>
              </div>
              <Copy className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          ))}
          {search.length >= 2 && results.length === 0 && !searching && (
            <p className="text-xs text-muted-foreground text-center py-4">No clients found</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
