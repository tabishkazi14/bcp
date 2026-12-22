<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Dashboard figures are never hard-coded: every chart and KPI is derived from `BIA_RECORDS` (src/lib/bia-data.ts) through the pure functions in src/lib/bia-metrics.ts. Why: swapping in real BIA data must change one place only.
- Year-on-year comparisons match records on `processId`, never on name. Why: processes get renamed between review cycles.
- Filters, financial year and active tab live in the URL search params of `/`. Why: views must be shareable and survive reloads.
- Every page except `/auth`, `/reset-password` and `/setup` lives under `src/routes/_authenticated/` (client-rendered, gated by the layout's `beforeLoad`, which also loads the user's access). Why: the app has no public surface.
- All writes go through `SECURITY DEFINER` database functions called with `rpc()` from src/lib/db.ts; tables grant signed-in users SELECT only, scoped by RLS. Why: role, department, stage and self-approval rules must hold for direct API calls, not just in the UI.
- src/lib/access.ts mirrors those rules only to decide what screens offer; change the database function first, then the mirror. The classification rule exists twice (`classify()` in bia-data.ts, `_classify()` in the database): change both together.
- Server functions use the service-role client only for creating sign-in accounts for an existing administrator (src/lib/admin.functions.ts), after checking the caller's role with the caller's own client. Why: everything else must stay under RLS.

