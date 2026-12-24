import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, LogOut, ShieldCheck, UserRound } from "lucide-react";
import type { ReactNode } from "react";

import { WorkflowBadge, formatDateTime } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ROLE_LABEL, can, hasBusinessRole, hasRole, type Access } from "@/lib/access";
import { notificationsQuery, rpc } from "@/lib/db";
import { signOutEverywhere } from "@/lib/session";

const navClass =
  "rounded-md px-3 py-1.5 text-sm font-medium text-header-muted transition-colors hover:text-header-foreground data-[status=active]:bg-header-foreground/15 data-[status=active]:text-header-foreground";

export function AppShell({ access, children }: { access: Access; children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const name = access.profile?.fullName || access.profile?.email || "Signed in";

  const signOut = async () => {
    await signOutEverywhere(queryClient, "logout");
    void navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b border-header-foreground/15 bg-header text-header-foreground print:hidden">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
          <span className="flex items-center gap-2 font-display text-lg font-semibold">
            <ShieldCheck className="size-5" />
            BIA
          </span>
          <nav aria-label="Main" className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            {hasBusinessRole(access) ? (
              <Link to="/workspace" className={navClass}>
                My workspace
              </Link>
            ) : null}
            {can(access, "history") ? (
              <Link to="/" activeOptions={{ exact: true }} className={navClass}>
                Annual review
              </Link>
            ) : null}
            {hasRole(access, "system_admin") ? (
              <Link to="/admin" className={navClass}>
                Admin console
              </Link>
            ) : null}
          </nav>
          <div className="flex shrink-0 items-center gap-1">
            <NotificationCentre />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="max-w-56 text-header-foreground hover:bg-header-foreground/15 hover:text-header-foreground">
                  <UserRound />
                  <span className="truncate">{name}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>
                  <span className="block truncate">{name}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">
                    {access.profile?.email}
                  </span>
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">
                    {access.roles.map((r) => ROLE_LABEL[r]).join(" · ")}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}

function NotificationCentre() {
  const queryClient = useQueryClient();
  const { data = [] } = useQuery(notificationsQuery);
  const unread = data.filter((n) => !n.readAt).length;

  const markAll = async () => {
    await rpc("mark_notifications_read").catch(() => undefined);
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };
  const markOne = (id: string) => {
    if (id.startsWith("overdue-")) return;
    void rpc("mark_notifications_read", { _ids: [id] })
      .catch(() => undefined)
      .then(() => queryClient.invalidateQueries({ queryKey: ["notifications"] }));
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className="relative text-header-foreground hover:bg-header-foreground/15 hover:text-header-foreground"
        >
          <Bell />
          {unread ? (
            <span className="absolute -top-0.5 -right-0.5 rounded-full bg-destructive px-1.5 text-[10px] leading-4 font-semibold text-destructive-foreground tabular-nums">
              {unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(26rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="font-display text-base font-semibold">Notifications</h2>
          {unread ? (
            <button type="button" onClick={() => void markAll()} className="text-xs font-medium text-primary hover:underline">
              Mark all as read
            </button>
          ) : null}
        </div>
        <ul className="max-h-[60vh] divide-y overflow-y-auto">
          {data.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-muted-foreground">No notifications yet.</li>
          ) : null}
          {data.map((n) => (
            <li key={n.id} className={n.readAt ? "px-4 py-3" : "bg-accent/50 px-4 py-3"}>
              <p className="text-sm font-medium">{n.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {n.biaCode} · {n.processName} · {n.department}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Submitted by {n.submittedBy ?? "–"} · {formatDateTime(n.createdAt)}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {n.status ? <WorkflowBadge status={n.status} /> : null}
                {n.requiredAction ? <span className="text-xs">Action: {n.requiredAction}</span> : null}
              </div>
              {n.assessmentId ? (
                <Link
                  to="/assessments/$id"
                  params={{ id: n.assessmentId }}
                  onClick={() => (n.readAt ? undefined : markOne(n.id))}
                  className="mt-2 inline-block text-xs font-medium text-primary hover:underline"
                >
                  Open the BIA assessment
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
