import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, Pencil, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { formatDateTime } from "@/components/app/status-badge";
import { Panel } from "@/components/bia/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/access";
import { createUserAccount } from "@/lib/admin.functions";
import { errorText, rpc, type AdminUser, type Department, type ProcessRow } from "@/lib/db";

interface Props {
  users: AdminUser[];
  departments: Department[];
  processes: ProcessRow[];
  currentUserId: string;
}

export function UsersTab({ users, departments, processes, currentUserId }: Props) {
  const [editing, setEditing] = useState<AdminUser | "new" | null>(null);
  const [query, setQuery] = useState("");
  const deptName = (id: string | null) => departments.find((d) => d.id === id)?.name ?? "–";
  const term = query.trim().toLowerCase();
  const shown = term
    ? users.filter((u) =>
        [u.fullName, u.email, u.employeeId ?? "", deptName(u.departmentId)].some((v) => v.toLowerCase().includes(term)),
      )
    : users;

  const sendReset = async (u: AdminUser) => {
    const res = await supabase.auth.resetPasswordForEmail(u.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (res.error) {
      toast.error("The reset email could not be sent. Try again in a minute.");
      return;
    }
    await rpc("log_event", { _action: "password_reset_requested", _detail: u.email }).catch(() => undefined);
    toast.success(`Password reset email sent to ${u.email}.`);
  };

  return (
    <Panel
      title="User management"
      description="Create accounts, assign roles and map users to departments and processes."
      action={
        <Button onClick={() => setEditing("new")}>
          <UserPlus />
          Add user
        </Button>
      }
    >
      <Input
        aria-label="Search users"
        placeholder="Search by name, email, Employee ID or department"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="mb-4 max-w-md bg-card"
      />
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee ID</TableHead>
              <TableHead>Full name</TableHead>
              <TableHead>Corporate email</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Roles</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last login</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="whitespace-nowrap">{u.employeeId ?? "–"}</TableCell>
                <TableCell className="font-medium whitespace-nowrap">{u.fullName || "–"}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell className="whitespace-nowrap">{deptName(u.departmentId)}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {u.roles.length === 0 ? <span className="text-muted-foreground">No role</span> : null}
                    {u.roles.map((r) => (
                      <Badge key={r} variant="secondary">
                        {ROLE_LABEL[r]}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={u.status === "active" ? "default" : "outline"}>
                    {u.status === "active" ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(u.lastLoginAt)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <Button variant="ghost" size="sm" onClick={() => void sendReset(u)}>
                    <KeyRound />
                    Reset password
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setEditing(u)}>
                    <Pencil />
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {editing ? (
        <UserDialog
          key={editing === "new" ? "new" : editing.id}
          user={editing === "new" ? null : editing}
          departments={departments}
          processes={processes}
          isSelf={editing !== "new" && editing.id === currentUserId}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </Panel>
  );
}

function toggle(list: string[], id: string, on: boolean): string[] {
  return on ? [...new Set([...list, id])] : list.filter((x) => x !== id);
}

function UserDialog({
  user,
  departments,
  processes,
  isSelf,
  onClose,
}: {
  user: AdminUser | null;
  departments: Department[];
  processes: ProcessRow[];
  isSelf: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const createAccount = useServerFn(createUserAccount);
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [employeeId, setEmployeeId] = useState(user?.employeeId ?? "");
  const [departmentId, setDepartmentId] = useState(user?.departmentId ?? "none");
  const [designation, setDesignation] = useState(user?.designation ?? "");
  const [manager, setManager] = useState(user?.reportingManager ?? "");
  const [active, setActive] = useState(user ? user.status === "active" : true);
  const [roles, setRoles] = useState<Role[]>(user?.roles ?? []);
  const [processIds, setProcessIds] = useState(user?.processIds ?? []);
  const [headIds, setHeadIds] = useState(user?.headDepartmentIds ?? []);
  const [orgWide, setOrgWide] = useState(user?.coordinatorOrgWide ?? true);
  const [coordIds, setCoordIds] = useState(user?.coordinatorDepartmentIds ?? []);
  const [processFilter, setProcessFilter] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      let userId = user?.id ?? null;
      let invited = false;
      if (!userId) {
        const res = await createAccount({
          data: { email: email.trim(), fullName: fullName.trim(), ...(password ? { password } : {}) },
        });
        if (res.error !== null) throw new Error(res.error);
        userId = res.userId;
        invited = res.invited;
      }
      await rpc("admin_save_user", {
        _user_id: userId,
        _full_name: fullName,
        _employee_id: employeeId,
        _department_id: departmentId === "none" ? null : departmentId,
        _designation: designation,
        _reporting_manager: manager,
        _status: active ? "active" : "inactive",
        _roles: roles,
        _process_ids: processIds,
        _head_department_ids: headIds,
        _coord_org_wide: orgWide,
        _coord_department_ids: coordIds,
        _is_new: !user,
      });
      return invited;
    },
    onSuccess: async (invited) => {
      toast.success(
        user ? "User updated." : invited ? "User created. An invitation email has been sent." : "User created.",
      );
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      if (isSelf) {
        await queryClient.invalidateQueries({ queryKey: ["access"] });
        void router.invalidate();
      }
      onClose();
    },
    onError: async (e) => {
      toast.error(errorText(e));
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
  });

  const term = processFilter.trim().toLowerCase();
  const visibleProcesses = processes.filter(
    (p) => !term || `${p.code} ${p.name} ${p.department}`.toLowerCase().includes(term),
  );

  return (
    <Dialog open onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{user ? "Edit user" : "Add user"}</DialogTitle>
          <DialogDescription>
            {user
              ? "Changes to roles and mappings take effect immediately and are recorded in the audit trail."
              : "Leave the temporary password empty to send an invitation email with a link to set a password."}
          </DialogDescription>
        </DialogHeader>
        <form
          id="user-form"
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="u-name">Full name</Label>
              <Input id="u-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-emp">Employee ID</Label>
              <Input id="u-emp" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-email">Corporate Email ID</Label>
              <Input
                id="u-email"
                type="email"
                required
                disabled={!!user}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {user ? null : (
              <div className="space-y-1.5">
                <Label htmlFor="u-password">Temporary password (optional)</Label>
                <Input
                  id="u-password"
                  type="text"
                  autoComplete="off"
                  minLength={10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 10 characters"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="u-dept">Department</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
                <SelectTrigger id="u-dept">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No department</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-designation">Designation</Label>
              <Input id="u-designation" value={designation} onChange={(e) => setDesignation(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-manager">Reporting Manager</Label>
              <Input id="u-manager" value={manager} onChange={(e) => setManager(e.target.value)} />
            </div>
            <div className="flex items-center gap-3 self-end pb-1.5">
              <Switch id="u-active" checked={active} onCheckedChange={setActive} disabled={isSelf} />
              <Label htmlFor="u-active">Account active</Label>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Roles</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {ROLES.map((r) => (
                <label key={r} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={roles.includes(r)}
                    disabled={isSelf && r === "system_admin"}
                    onCheckedChange={(v) => setRoles((prev) => toggle(prev, r, v === true) as Role[])}
                  />
                  {ROLE_LABEL[r]}
                </label>
              ))}
            </div>
          </fieldset>

          {roles.includes("process_owner") ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Assigned business processes ({processIds.length})</legend>
              <Input
                aria-label="Filter processes"
                placeholder="Filter by process ID, name or department"
                value={processFilter}
                onChange={(e) => setProcessFilter(e.target.value)}
              />
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-md border p-3">
                {visibleProcesses.map((p) => (
                  <label key={p.id} className="flex items-start gap-2 text-sm">
                    <Checkbox
                      className="mt-0.5"
                      checked={processIds.includes(p.id)}
                      onCheckedChange={(v) => setProcessIds((prev) => toggle(prev, p.id, v === true))}
                    />
                    <span>
                      {p.code} · {p.name} <span className="text-muted-foreground">({p.department})</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          {roles.includes("department_head") ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Department Head of</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {departments.map((d) => (
                  <label key={d.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={headIds.includes(d.id)}
                      onCheckedChange={(v) => setHeadIds((prev) => toggle(prev, d.id, v === true))}
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          {roles.includes("bcms_coordinator") ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">BCMS Coordinator scope</legend>
              <div className="flex items-center gap-3">
                <Switch id="u-org" checked={orgWide} onCheckedChange={setOrgWide} />
                <Label htmlFor="u-org">Organisation-wide</Label>
              </div>
              {orgWide ? null : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {departments.map((d) => (
                    <label key={d.id} className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={coordIds.includes(d.id)}
                        onCheckedChange={(v) => setCoordIds((prev) => toggle(prev, d.id, v === true))}
                      />
                      {d.name}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          ) : null}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" disabled={save.isPending}>
            {save.isPending ? "Saving…" : user ? "Save changes" : "Create user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
