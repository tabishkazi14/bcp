import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Panel } from "@/components/bia/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorText, rpc, type AdminUser, type Department, type ProcessRow } from "@/lib/db";

interface Props {
  users: AdminUser[];
  departments: Department[];
  processes: ProcessRow[];
}

const names = (list: AdminUser[]) => (list.length ? list.map((u) => u.fullName || u.email).join(", ") : "Not assigned");

export function StructureTab({ users, departments, processes }: Props) {
  const [dept, setDept] = useState<Department | "new" | null>(null);
  const [proc, setProc] = useState<ProcessRow | "new" | null>(null);
  const [filter, setFilter] = useState("all");
  const shown = filter === "all" ? processes : processes.filter((p) => p.departmentId === filter);

  return (
    <div className="space-y-6">
      <Panel
        title="Departments"
        description="Department Heads and BCMS Coordinators are assigned from each user's profile."
        action={
          <Button onClick={() => setDept("new")}>
            <Plus />
            Add department
          </Button>
        }
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Department</TableHead>
                <TableHead>Department Head</TableHead>
                <TableHead>BCMS Coordinators</TableHead>
                <TableHead className="text-right">Processes</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {departments.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium whitespace-nowrap">{d.name}</TableCell>
                  <TableCell>{names(users.filter((u) => u.roles.includes("department_head") && u.headDepartmentIds.includes(d.id)))}</TableCell>
                  <TableCell>
                    {names(
                      users.filter(
                        (u) =>
                          u.roles.includes("bcms_coordinator") &&
                          (u.coordinatorOrgWide || u.coordinatorDepartmentIds.includes(d.id)),
                      ),
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {processes.filter((p) => p.departmentId === d.id).length}
                  </TableCell>
                  <TableCell>
                    <Badge variant={d.active ? "default" : "outline"}>{d.active ? "Active" : "Inactive"}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => setDept(d)}>
                      <Pencil />
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Panel>

      <Panel
        title="Business processes"
        description="Process Owners are mapped from each user's profile."
        action={
          <div className="flex flex-wrap gap-2">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger aria-label="Filter by department" className="w-52 bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={() => setProc("new")}>
              <Plus />
              Add process
            </Button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Process ID</TableHead>
                <TableHead>Business process</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Process Owner</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="whitespace-nowrap">{p.code}</TableCell>
                  <TableCell className="min-w-48 font-medium">{p.name}</TableCell>
                  <TableCell className="whitespace-nowrap">{p.department}</TableCell>
                  <TableCell>{names(users.filter((u) => u.roles.includes("process_owner") && u.processIds.includes(p.id)))}</TableCell>
                  <TableCell>
                    <Badge variant={p.active ? "default" : "outline"}>{p.active ? "Active" : "Inactive"}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => setProc(p)}>
                      <Pencil />
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Panel>

      {dept ? <DepartmentDialog key={dept === "new" ? "new" : dept.id} department={dept === "new" ? null : dept} onClose={() => setDept(null)} /> : null}
      {proc ? (
        <ProcessDialog
          key={proc === "new" ? "new" : proc.id}
          process={proc === "new" ? null : proc}
          departments={departments}
          onClose={() => setProc(null)}
        />
      ) : null}
    </div>
  );
}

function useSave(work: () => Promise<unknown>, done: string, onClose: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: work,
    onSuccess: async () => {
      toast.success(done);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["departments"] }),
        queryClient.invalidateQueries({ queryKey: ["processes"] }),
      ]);
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });
}

function DepartmentDialog({ department, onClose }: { department: Department | null; onClose: () => void }) {
  const [name, setName] = useState(department?.name ?? "");
  const [active, setActive] = useState(department?.active ?? true);
  const save = useSave(
    () => rpc("admin_save_department", { _id: department?.id ?? null, _name: name, _active: active }),
    department ? "Department updated." : "Department created.",
    onClose,
  );
  return (
    <Dialog open onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{department ? "Edit department" : "Add department"}</DialogTitle>
          <DialogDescription>Inactive departments stay in historical records.</DialogDescription>
        </DialogHeader>
        <form
          id="dept-form"
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="d-name">Department name</Label>
            <Input id="d-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="flex items-center gap-3">
            <Switch id="d-active" checked={active} onCheckedChange={setActive} />
            <Label htmlFor="d-active">Active</Label>
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="dept-form" disabled={save.isPending}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ProcessDialog({
  process,
  departments,
  onClose,
}: {
  process: ProcessRow | null;
  departments: Department[];
  onClose: () => void;
}) {
  const [code, setCode] = useState(process?.code ?? "");
  const [name, setName] = useState(process?.name ?? "");
  const [departmentId, setDepartmentId] = useState(process?.departmentId ?? "");
  const [active, setActive] = useState(process?.active ?? true);
  const save = useSave(
    () =>
      rpc("admin_save_process", {
        _id: process?.id ?? null,
        _code: code,
        _name: name,
        _department_id: departmentId || null,
        _active: active,
      }),
    process ? "Process updated." : "Process created.",
    onClose,
  );
  return (
    <Dialog open onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{process ? "Edit business process" : "Add business process"}</DialogTitle>
          <DialogDescription>The Process ID is the permanent key used for year-on-year comparison.</DialogDescription>
        </DialogHeader>
        <form
          id="proc-form"
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="p-code">Process ID</Label>
            <Input id="p-code" required value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-name">Business process name</Label>
            <Input id="p-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-dept">Department</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger id="p-dept">
                <SelectValue placeholder="Choose a department" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-3">
            <Switch id="p-active" checked={active} onCheckedChange={setActive} />
            <Label htmlFor="p-active">Active</Label>
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="proc-form" disabled={save.isPending}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
