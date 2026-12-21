import { Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";

export function AccessDenied({ message }: { message?: string }) {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <ShieldAlert className="mx-auto size-10 text-destructive" />
      <h1 className="mt-4 font-display text-2xl font-semibold">You are not authorised to view this page</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {message ?? "Your role does not include access to this area. Contact your System Administrator if you need it."}
      </p>
      <Link
        to="/workspace"
        className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        Back to my workspace
      </Link>
    </div>
  );
}

export function RouteError({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="font-display text-2xl font-semibold">This page could not be loaded</h1>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <Link
        to="/workspace"
        className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        Back to my workspace
      </Link>
    </div>
  );
}
