import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, Trash2, CheckCircle, Ban, Shield, Users } from "lucide-react";

interface ManagedUser {
  id: string;
  full_name: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
  last_sign_in: string | null;
}

export default function UserManagement() {
  const { toast } = useToast();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Create user form
  const [showCreate, setShowCreate] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("caller");
  const [creating, setCreating] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  useEffect(() => {
    fetchUsers();
  }, []);

  const invokeAdmin = async (body: any) => {
    const { data: { session } } = await supabase.auth.getSession();
    const headers: Record<string, string> = {};
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    } else {
      // Dev bypass: no real session (DEV_BYPASS_AUTH = true)
      headers["x-dev-bypass"] = "true";
    }
    const res = await supabase.functions.invoke("admin-users", { body, headers });
    return res;
  };

  const fetchUsers = async () => {
    setLoading(true);
    const { data, error } = await invokeAdmin({ action: "list" });
    if (error) {
      toast({ title: "Error", description: "Failed to load users", variant: "destructive" });
    } else {
      setUsers(data.users || []);
    }
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!newEmail || !newPassword || !newName) {
      toast({ title: "Error", description: "All fields are required", variant: "destructive" });
      return;
    }
    setCreating(true);
    const { data, error } = await invokeAdmin({
      action: "create",
      email: newEmail,
      password: newPassword,
      full_name: newName,
      role: newRole,
    });
    setCreating(false);
    if (error || data?.error) {
      toast({ title: "Error", description: data?.error || "Failed to create user", variant: "destructive" });
    } else {
      toast({ title: "User created", description: `${newName} has been added.` });
      setShowCreate(false);
      setNewEmail("");
      setNewPassword("");
      setNewName("");
      setNewRole("caller");
      fetchUsers();
    }
  };

  const handleApprove = async (userId: string) => {
    setActionLoading(userId);
    const { data, error } = await invokeAdmin({ action: "approve", user_id: userId });
    setActionLoading(null);
    if (error || data?.error) {
      toast({ title: "Error", description: data?.error || "Failed", variant: "destructive" });
    } else {
      toast({ title: "User approved" });
      fetchUsers();
    }
  };

  const handleSuspend = async (userId: string) => {
    setActionLoading(userId);
    const { data, error } = await invokeAdmin({ action: "suspend", user_id: userId });
    setActionLoading(null);
    if (error || data?.error) {
      toast({ title: "Error", description: data?.error || "Failed", variant: "destructive" });
    } else {
      toast({ title: "User suspended" });
      fetchUsers();
    }
  };

  const handleUpdateRole = async (userId: string, role: string) => {
    setActionLoading(userId);
    const { data, error } = await invokeAdmin({ action: "update_role", user_id: userId, role });
    setActionLoading(null);
    if (error || data?.error) {
      toast({ title: "Error", description: data?.error || "Failed", variant: "destructive" });
    } else {
      toast({ title: "Role updated" });
      fetchUsers();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleteConfirm !== "DELETE") return;
    setActionLoading(deleteTarget.id);
    const { data, error } = await invokeAdmin({ action: "delete", user_id: deleteTarget.id });
    setActionLoading(null);
    if (error || data?.error) {
      toast({ title: "Error", description: data?.error || "Failed to delete", variant: "destructive" });
    } else {
      toast({ title: "User deleted", description: `${deleteTarget.full_name} has been removed.` });
      setDeleteTarget(null);
      setDeleteConfirm("");
      fetchUsers();
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "approved": return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Approved</Badge>;
      case "pending": return <Badge variant="secondary" className="bg-amber-100 text-amber-800 hover:bg-amber-100">Pending</Badge>;
      case "suspended": return <Badge variant="destructive">Suspended</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const roleBadge = (role: string) => {
    switch (role) {
      case "admin": return <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-100"><Shield className="h-3 w-3 mr-1" />Admin</Badge>;
      case "manager": return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Manager</Badge>;
      default: return <Badge variant="outline">{role}</Badge>;
    }
  };

  const pendingUsers = users.filter(u => u.status === "pending");
  const activeUsers = users.filter(u => u.status !== "pending");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Users className="h-5 w-5" /> User Management
          </h2>
          <p className="text-sm text-muted-foreground">{users.length} total users</p>
        </div>
        <Dialog open={showCreate} onOpenChange={setShowCreate}>
          <DialogTrigger asChild>
            <Button><UserPlus className="h-4 w-4 mr-2" /> Create User</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New User</DialogTitle>
              <DialogDescription>This user will be immediately approved and can log in right away.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Full Name</Label>
                <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="John Doe" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="john@example.com" />
              </div>
              <div className="space-y-2">
                <Label>Password</Label>
                <Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Min 6 characters" />
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={newRole} onValueChange={setNewRole}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="caller">Caller</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button onClick={handleCreate} disabled={creating}>
                {creating ? "Creating…" : "Create User"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Pending approvals */}
      {pendingUsers.length > 0 && (
        <Card className="border-amber-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-amber-800">⏳ Pending Approvals ({pendingUsers.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingUsers.map(u => (
                <div key={u.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="font-medium text-sm">{u.full_name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleApprove(u.id)} disabled={actionLoading === u.id}>
                      <CheckCircle className="h-4 w-4 mr-1" /> Approve
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(u)} disabled={actionLoading === u.id}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* All users table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">All Users</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin h-6 w-6 border-4 border-primary border-t-transparent rounded-full" />
            </div>
          ) : (
            <div className="space-y-2">
              {activeUsers.map(u => (
                <div key={u.id} className="flex items-center justify-between rounded-lg border p-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-sm truncate">{u.full_name}</p>
                      {roleBadge(u.role)}
                      {statusBadge(u.status)}
                    </div>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-2 ml-2">
                    <Select value={u.role} onValueChange={val => handleUpdateRole(u.id, val)}>
                      <SelectTrigger className="w-28 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="caller">Caller</SelectItem>
                        <SelectItem value="manager">Manager</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                    {u.status === "approved" ? (
                      <Button size="sm" variant="outline" onClick={() => handleSuspend(u.id)} disabled={actionLoading === u.id}>
                        <Ban className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => handleApprove(u.id)} disabled={actionLoading === u.id}>
                        <CheckCircle className="h-4 w-4" />
                      </Button>
                    )}
                    <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(u)} disabled={actionLoading === u.id}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete confirmation dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={() => { setDeleteTarget(null); setDeleteConfirm(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">⚠️ Delete User Permanently</DialogTitle>
            <DialogDescription>
              You are about to permanently delete <strong>{deleteTarget?.full_name}</strong> ({deleteTarget?.email}).
              This will remove all their data from the system. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <Label>Type <strong>DELETE</strong> to confirm:</Label>
            <Input
              value={deleteConfirm}
              onChange={e => setDeleteConfirm(e.target.value)}
              placeholder="Type DELETE"
              className="font-mono"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDeleteTarget(null); setDeleteConfirm(""); }}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteConfirm !== "DELETE" || actionLoading === deleteTarget?.id}
            >
              {actionLoading === deleteTarget?.id ? "Deleting…" : "Delete User"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
