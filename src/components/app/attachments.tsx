import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Paperclip } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";

import { Panel } from "@/components/bia/shared";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { errorText, rpc } from "@/lib/db";

export function Attachments({ assessmentId, editable }: { assessmentId: string; editable: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const client = useQueryClient();
  const key = ["attachments", assessmentId];
  const { data = [], isPending, error } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const result = await supabase.storage.from("bia-attachments").list(assessmentId, { limit: 100, sortBy: { column: "name", order: "asc" } });
      if (result.error) throw result.error;
      return result.data;
    },
  });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 10 * 1024 * 1024) throw new Error("The attachment must be smaller than 10 MB.");
      const safeName = file.name.replace(/[^a-zA-Z0-9._ -]/g, "_");
      const path = `${assessmentId}/${crypto.randomUUID()}--${safeName}`;
      const result = await supabase.storage.from("bia-attachments").upload(path, file, { upsert: false });
      if (result.error) throw result.error;
      await rpc("log_attachment_event", { _id: assessmentId, _name: file.name, _action: "upload" });
    },
    onSuccess: async () => {
      toast.success("Supporting attachment added.");
      await client.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const download = async (name: string) => {
    try {
      const result = await supabase.storage.from("bia-attachments").download(`${assessmentId}/${name}`);
      if (result.error) throw result.error;
      await rpc("log_attachment_event", { _id: assessmentId, _name: name.split("--").slice(1).join("--"), _action: "download" });
      const url = URL.createObjectURL(result.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = name.split("--").slice(1).join("--") || name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (e) { toast.error(errorText(e)); }
  };
  return (
    <Panel title="Supporting attachments" description="Private files, visible only to users assigned to this BIA. Attachments cannot be replaced after submission.">
      {editable ? (
        <div className="mb-4 print:hidden">
          <input ref={input} className="hidden" type="file" aria-label="Upload supporting attachment" accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.docx,.xlsx"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />
          <Button variant="outline" disabled={upload.isPending} onClick={() => input.current?.click()}>
            <Paperclip />{upload.isPending ? "Uploading…" : "Add attachment"}
          </Button>
          <p className="mt-1 text-xs text-muted-foreground">PDF, Word, Excel, images, text or CSV · up to 10 MB each</p>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-sm text-destructive">Attachments could not be loaded.</p> : null}
      {!data.length ? <p className="text-sm text-muted-foreground">{isPending ? "Loading attachments…" : "No supporting attachments yet."}</p> : (
        <ul className="divide-y">
          {data.map((f) => <li key={f.id ?? f.name} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-sm">{f.name.split("--").slice(1).join("--") || f.name}</span>
            <Button size="sm" variant="ghost" className="print:hidden" onClick={() => void download(f.name)}><Download />Download</Button>
          </li>)}
        </ul>
      )}
    </Panel>
  );
}
