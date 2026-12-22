"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import {
  Building2,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  createDepartmentAction,
  deleteDepartmentAction,
  updateDepartmentAction,
  updateUserAdminAction,
} from "@/actions/admin.action";
import type { Department, Role, User } from "@/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface AdminWorkspaceProps {
  currentUser: User;
  departments: Department[];
  users: User[];
}

type DeptSort =
  | "name_asc"
  | "name_desc"
  | "tickets_desc"
  | "tickets_asc"
  | "staff_desc"
  | "staff_asc";

type UserRoleFilter = "ALL" | Role;
type UserStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";
type UserSort =
  | "role_hierarchy"
  | "joined_desc"
  | "joined_asc"
  | "name_asc"
  | "name_desc";

const ROLE_ORDER: Record<Role, number> = {
  ADMIN: 0,
  SUPERVISOR: 1,
  AGENT: 2,
  USER: 3,
};

export function AdminWorkspace({
  currentUser,
  departments,
  users,
}: AdminWorkspaceProps) {
  const isAdmin = currentUser.role === "ADMIN";
  const isSupervisor = currentUser.role === "SUPERVISOR";

  // Department dialog + filter/sort state
  const [deptDialogOpen, setDeptDialogOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptName, setDeptName] = useState("");
  const [deptDescription, setDeptDescription] = useState("");
  const [isSavingDept, setIsSavingDept] = useState(false);
  const [deletingDeptId, setDeletingDeptId] = useState<string | null>(null);
  const [deptSearch, setDeptSearch] = useState("");
  const [deptSort, setDeptSort] = useState<DeptSort>("name_asc");

  // User management filter/sort state
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>("ALL");
  const [userSort, setUserSort] = useState<UserSort>("role_hierarchy");
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  function openCreateDepartment() {
    setEditingDept(null);
    setDeptName("");
    setDeptDescription("");
    setDeptDialogOpen(true);
  }

  function openEditDepartment(dept: Department) {
    setEditingDept(dept);
    setDeptName(dept.name);
    setDeptDescription(dept.description ?? "");
    setDeptDialogOpen(true);
  }

  async function handleSaveDepartment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!deptName.trim()) return;

    setIsSavingDept(true);
    const trimmedDesc = deptDescription.trim();

    const res = editingDept
      ? await updateDepartmentAction(editingDept.id, {
          name: deptName.trim(),
          description: trimmedDesc ? trimmedDesc : null,
        })
      : await createDepartmentAction({
          name: deptName.trim(),
          ...(trimmedDesc ? { description: trimmedDesc } : {}),
        });

    setIsSavingDept(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }

    toast.success(editingDept ? "Department updated" : "Department created");
    setDeptDialogOpen(false);
  }

  async function handleDeleteDepartment(id: string) {
    setDeletingDeptId(id);
    const res = await deleteDepartmentAction(id);
    setDeletingDeptId(null);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success("Department deleted");
  }

  async function handleUserUpdate(
    userId: string,
    patch: { role?: Role; isActive?: boolean; departmentId?: string | null }
  ) {
    setUpdatingUserId(userId);
    const res = await updateUserAdminAction(userId, patch);
    setUpdatingUserId(null);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success("User updated");
  }

  const filteredDepartments = useMemo(() => {
    const q = deptSearch.trim().toLowerCase();
    const filtered = departments.filter((d) => {
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        (d.description ?? "").toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      switch (deptSort) {
        case "name_asc":
          return a.name.localeCompare(b.name);
        case "name_desc":
          return b.name.localeCompare(a.name);
        case "tickets_desc":
          return (b._count?.tickets ?? 0) - (a._count?.tickets ?? 0);
        case "tickets_asc":
          return (a._count?.tickets ?? 0) - (b._count?.tickets ?? 0);
        case "staff_desc":
          return (b._count?.users ?? 0) - (a._count?.users ?? 0);
        case "staff_asc":
          return (a._count?.users ?? 0) - (b._count?.users ?? 0);
      }
    });
  }, [departments, deptSearch, deptSort]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const filtered = users.filter((u) => {
      const active = u.isActive !== false;
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (statusFilter === "ACTIVE" && !active) return false;
      if (statusFilter === "INACTIVE" && active) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      switch (userSort) {
        case "role_hierarchy": {
          const diff = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
          return diff !== 0 ? diff : a.name.localeCompare(b.name);
        }
        case "joined_desc":
          return (
            new Date(b.createdAt ?? 0).getTime() -
            new Date(a.createdAt ?? 0).getTime()
          );
        case "joined_asc":
          return (
            new Date(a.createdAt ?? 0).getTime() -
            new Date(b.createdAt ?? 0).getTime()
          );
        case "name_asc":
          return a.name.localeCompare(b.name);
        case "name_desc":
          return b.name.localeCompare(a.name);
      }
    });
  }, [users, userSearch, roleFilter, statusFilter, userSort]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            Admin Panel
          </h1>
          <p className="text-xs text-muted-foreground">
            {isAdmin
              ? "Manage departments, staff roles, department assignments, and user account status."
              : "Manage departments and assign/manage Customer & Agent (Assignee) accounts."}
          </p>
        </div>
        <Badge variant="secondary" className="gap-1 text-[11px]">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
          {currentUser.role}
        </Badge>
      </div>

      <Tabs defaultValue="departments" className="space-y-4">
        <TabsList className="h-9">
          <TabsTrigger value="departments" className="gap-1.5 text-xs">
            <Building2 className="h-3.5 w-3.5" />
            Departments ({departments.length})
          </TabsTrigger>
          <TabsTrigger value="users" className="gap-1.5 text-xs">
            <Users className="h-3.5 w-3.5" />
            Users &amp; Roles ({users.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Departments CRUD (SUPERVISOR & ADMIN) */}
        <TabsContent value="departments" className="space-y-4">
          <Card className="overflow-hidden border-border p-0 gap-0">
            <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-3">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-foreground">
                Departments ({filteredDepartments.length})
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-48 sm:w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={deptSearch}
                    onChange={(e) => setDeptSearch(e.target.value)}
                    placeholder="Search departments..."
                    className="h-8 pl-8 text-xs bg-background"
                  />
                </div>
                <Select
                  value={deptSort}
                  onValueChange={(v) => setDeptSort(v as DeptSort)}
                >
                  <SelectTrigger className="h-8 w-40 text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="name_asc">Name (A → Z)</SelectItem>
                    <SelectItem value="name_desc">Name (Z → A)</SelectItem>
                    <SelectItem value="tickets_desc">Most Tickets</SelectItem>
                    <SelectItem value="tickets_asc">Fewest Tickets</SelectItem>
                    <SelectItem value="staff_desc">Most Staff</SelectItem>
                    <SelectItem value="staff_asc">Fewest Staff</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  onClick={openCreateDepartment}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Department
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {filteredDepartments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <Building2 className="mb-2 h-6 w-6 text-muted-foreground/60" />
                  <p className="text-xs text-muted-foreground">
                    No matching departments found.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Name</TableHead>
                        <TableHead className="text-xs">Description</TableHead>
                        <TableHead className="text-xs text-right">Staff</TableHead>
                        <TableHead className="text-xs text-right">Tickets</TableHead>
                        <TableHead className="text-xs text-right w-28">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredDepartments.map((dept) => (
                        <TableRow key={dept.id}>
                          <TableCell className="text-xs font-medium text-foreground">
                            {dept.name}
                          </TableCell>
                          <TableCell className="max-w-md truncate text-xs text-muted-foreground">
                            {dept.description || "—"}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                            {dept._count?.users ?? 0}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                            {dept._count?.tickets ?? 0}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => openEditDepartment(dept)}
                                aria-label={`Edit ${dept.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>

                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={deletingDeptId === dept.id}
                                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                    aria-label={`Delete ${dept.name}`}
                                  >
                                    {deletingDeptId === dept.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Trash2 className="h-3.5 w-3.5" />
                                    )}
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>
                                      Delete {dept.name}?
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Tickets and staff currently linked to this department will become unassigned.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleDeleteDepartment(dept.id)}
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Users & Roles Management (ADMIN full control; SUPERVISOR restricted to USER/AGENT) */}
        <TabsContent value="users" className="space-y-4">
          <Card className="overflow-hidden border-border p-0 gap-0">
            <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-3">
              <CardTitle className="text-xs font-semibold uppercase tracking-wide text-foreground">
                Users &amp; Staff Roles ({filteredUsers.length})
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-48 sm:w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="h-8 pl-8 text-xs bg-background"
                  />
                </div>

                <Select
                  value={roleFilter}
                  onValueChange={(v) => setRoleFilter(v as UserRoleFilter)}
                >
                  <SelectTrigger className="h-8 w-36 text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="ALL">All Roles</SelectItem>
                    <SelectItem value="ADMIN">Admins Only</SelectItem>
                    <SelectItem value="SUPERVISOR">Supervisors Only</SelectItem>
                    <SelectItem value="AGENT">Agents Only</SelectItem>
                    <SelectItem value="USER">Users Only</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={statusFilter}
                  onValueChange={(v) => setStatusFilter(v as UserStatusFilter)}
                >
                  <SelectTrigger className="h-8 w-32 text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Deactivated</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={userSort}
                  onValueChange={(v) => setUserSort(v as UserSort)}
                >
                  <SelectTrigger className="h-8 w-44 text-xs bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="role_hierarchy">
                      Role (Admin → User)
                    </SelectItem>
                    <SelectItem value="joined_desc">Newest Joined</SelectItem>
                    <SelectItem value="joined_asc">Oldest Joined</SelectItem>
                    <SelectItem value="name_asc">Name (A → Z)</SelectItem>
                    <SelectItem value="name_desc">Name (Z → A)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {filteredUsers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <Users className="mb-2 h-6 w-6 text-muted-foreground/60" />
                  <p className="text-xs text-muted-foreground">
                    No matching users found.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">User</TableHead>
                        <TableHead className="text-xs">Role</TableHead>
                        <TableHead className="text-xs">Department</TableHead>
                        <TableHead className="text-xs">Joined</TableHead>
                        <TableHead className="text-xs">Status</TableHead>
                        <TableHead className="text-xs text-right">Account</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((u) => {
                        const isSelf = u.id === currentUser.id;
                        const isProtectedTarget =
                          isSupervisor &&
                          (u.role === "ADMIN" || u.role === "SUPERVISOR");
                        const rowLocked = isSelf || isProtectedTarget;
                        const isBusy = updatingUserId === u.id;
                        const active = u.isActive !== false;

                        return (
                          <TableRow key={u.id}>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="text-xs font-medium text-foreground">
                                  {u.name}
                                  {isSelf && (
                                    <span className="ml-1.5 text-[10px] text-muted-foreground">
                                      (You)
                                    </span>
                                  )}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {u.email}
                                </span>
                              </div>
                            </TableCell>

                            <TableCell>
                              <Select
                                value={u.role}
                                disabled={isBusy || rowLocked}
                                onValueChange={(v) =>
                                  handleUserUpdate(u.id, { role: v as Role })
                                }
                              >
                                <SelectTrigger className="h-8 w-36 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent position="popper">
                                  <SelectItem value="USER">User</SelectItem>
                                  <SelectItem value="AGENT">
                                    Agent (Assignee)
                                  </SelectItem>
                                  <SelectItem
                                    value="SUPERVISOR"
                                    disabled={isSupervisor}
                                  >
                                    Supervisor
                                  </SelectItem>
                                  <SelectItem
                                    value="ADMIN"
                                    disabled={isSupervisor}
                                  >
                                    Admin
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </TableCell>

                            <TableCell>
                              <Select
                                value={u.departmentId ?? "NONE"}
                                disabled={isBusy || isProtectedTarget}
                                onValueChange={(v) =>
                                  handleUserUpdate(u.id, {
                                    departmentId: v === "NONE" ? null : v,
                                  })
                                }
                              >
                                <SelectTrigger className="h-8 w-44 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent position="popper">
                                  <SelectItem value="NONE">Unassigned</SelectItem>
                                  {departments.map((d) => (
                                    <SelectItem key={d.id} value={d.id}>
                                      {d.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>

                            <TableCell className="text-xs tabular-nums text-muted-foreground">
                              {u.createdAt
                                ? format(new Date(u.createdAt), "dd MMM yyyy")
                                : "—"}
                            </TableCell>

                            <TableCell>
                              <Badge
                                variant={active ? "secondary" : "destructive"}
                                className="rounded-[3px] text-[10px]"
                              >
                                {active ? "Active" : "Deactivated"}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant={active ? "outline" : "default"}
                                disabled={isBusy || rowLocked}
                                onClick={() =>
                                  handleUserUpdate(u.id, { isActive: !active })
                                }
                                className="h-7 gap-1.5 text-[11px]"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : active ? (
                                  <UserX className="h-3 w-3" />
                                ) : (
                                  <UserCheck className="h-3 w-3" />
                                )}
                                {active ? "Deactivate" : "Activate"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create / Edit Department Dialog */}
      <Dialog open={deptDialogOpen} onOpenChange={setDeptDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold">
              {editingDept ? "Edit Department" : "Create Department"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveDepartment} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dept-name" className="text-xs">
                Department Name
              </Label>
              <Input
                id="dept-name"
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                placeholder="e.g. Billing & Payments"
                required
                minLength={2}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dept-desc" className="text-xs">
                Description (optional)
              </Label>
              <Textarea
                id="dept-desc"
                value={deptDescription}
                onChange={(e) => setDeptDescription(e.target.value)}
                placeholder="What issues does this team handle?"
                rows={3}
                className="text-xs resize-none"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeptDialogOpen(false)}
                className="h-8 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSavingDept || !deptName.trim()}
                className="h-8 gap-1.5 text-xs"
              >
                {isSavingDept && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editingDept ? "Save Changes" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
