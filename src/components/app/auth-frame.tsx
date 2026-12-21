import { ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

/** Shared layout for the sign-in, password reset and first-time setup pages. */
export function AuthFrame({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="flex flex-col justify-between gap-10 bg-header px-6 py-8 text-header-foreground sm:px-10 lg:py-12">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-header-muted uppercase">
          <ShieldCheck className="size-5 text-header-foreground" />
          Business Continuity Management
        </p>
        <div>
          <h1 className="font-display text-3xl leading-tight font-semibold sm:text-4xl">
            Business Impact Analysis
          </h1>
          <p className="mt-3 max-w-md text-sm text-header-muted">
            Annual BIA assessments, BCMS review and Department Head approval in one controlled workspace.
          </p>
        </div>
        <p className="text-xs text-header-muted">Authorised users only. All activity is recorded in the audit trail.</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <h2 className="font-display text-2xl font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function FormMessage({ tone, children }: { tone: "error" | "info"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          : "rounded-md border bg-accent px-3 py-2 text-sm text-accent-foreground"
      }
    >
      {children}
    </p>
  );
}
