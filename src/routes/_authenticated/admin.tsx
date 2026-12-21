import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";

import { AuditTab, OverviewTab, PermissionsTab } from "@/components/admin/control-tabs";
import { StructureTab } from "@/components/admin/structure-tab";
import { UsersTab } from "@/components/admin/users-tab";
import { AccessDenied, RouteError } from "@/components/app/access-denied";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { hasRole } from "@/lib/access";
import {
  adminUsersQuery,
  assessmentsQuery,
  departmentsQuery,
  errorText,
  permissionsQuery,
  processesQuery,
} from "@/lib/db";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "users", label: "Users" },
  { id: "permissions", label: "Roles and permissions" },
  { id: "structure", label: "Departments and processes" },
  { id: "audit", label: "Audit trail" },
] as const;

const DESCRIPTION = "Manage users, roles, permissions, departments and the audit trail of the BIA application.";

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (s: Record<string, unknown>): { tab?: string } => {
    const tab = s["tab"];
    return typeof tab === "string" ? { tab } : {};
  },
  loader: async ({ context }) => {
    if (!hasRole(context.access, "system_admin")) return;
    await Promise.all([
      context.queryClient.ensureQueryData(adminUsersQuery),
      context.queryClient.ensureQueryData(departmentsQuery),
      context.queryClient.ensureQueryData(processesQuery),
      context.queryClient.ensureQueryData(permissionsQuery),
      context.queryClient.ensureQueryData(assessmentsQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Admin console · BIA Annual Review" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Admin console · BIA Annual Review" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: ({ error }: ErrorComponentProps) => <RouteError message={errorText(error)} />,
  notFoundComponent: () => <RouteError message="That page does not exist." />,
  component: AdminGate,
});

function AdminGate() {
  const { access } = Route.useRouteContext();
  if (!hasRole(access, "system_admin")) {
    return <AccessDenied message="The Admin Console is only available to System Administrators." />;
  }
  return <AdminConsole />;
}

function AdminConsole() {
  const { access } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: users } = useSuspenseQuery(adminUsersQuery);
  const { data: departments } = useSuspenseQuery(departmentsQuery);
  const { data: processes } = useSuspenseQuery(processesQuery);
  const { data: matrix } = useSuspenseQuery(permissionsQuery);
  const { data: assessments } = useSuspenseQuery(assessmentsQuery);
  const tab = TABS.find((t) => t.id === search.tab)?.id ?? "overview";

  return (
    <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6">
      <header>
        <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">System Administrator</p>
        <h1 className="mt-1 font-display text-3xl leading-tight font-semibold">Admin Console</h1>
      </header>
      <Tabs
        value={tab}
        onValueChange={(v) => void navigate({ to: ".", search: v === "overview" ? {} : { tab: v }, replace: true })}
      >
        <div className="overflow-x-auto">
          <TabsList className="h-auto justify-start gap-1 bg-secondary p-1">
            {TABS.map((t) => (
              <TabsTrigger key={t.id} value={t.id} className="px-3 py-1.5">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="overview" className="mt-4">
          <OverviewTab users={users} departments={departments} processes={processes} assessments={assessments} />
        </TabsContent>
        <TabsContent value="users" className="mt-4">
          <UsersTab users={users} departments={departments} processes={processes} currentUserId={access.userId} />
        </TabsContent>
        <TabsContent value="permissions" className="mt-4">
          <PermissionsTab matrix={matrix} />
        </TabsContent>
        <TabsContent value="structure" className="mt-4">
          <StructureTab users={users} departments={departments} processes={processes} />
        </TabsContent>
        <TabsContent value="audit" className="mt-4">
          <AuditTab />
        </TabsContent>
      </Tabs>
    </main>
  );
}
