import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { downloadImportTemplate, parseClaimsWorkbook, type ImportRow } from "@/lib/claim-import";
import { formatINR } from "@/lib/mcs-model";
import { useMCS } from "@/lib/mcs-store";

export function ImportClaimsDialog() {
  const { importClaims } = useMCS();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [parsing, setParsing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const valid = rows.filter((r) => r.values);
  const invalid = rows.filter((r) => !r.values);

  const reset = () => {
    setRows([]);
    setFileName("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setParsing(true);
    setFileName(file.name);
    try {
      const parsed = await parseClaimsWorkbook(file);
      if (!parsed.length) toast.error("No rows found", { description: "The first sheet appears to be empty." });
      setRows(parsed);
    } catch {
      toast.error("Could not read that file", { description: "Upload a valid .xlsx, .xls or .csv file." });
      reset();
    } finally {
      setParsing(false);
    }
  };

  const confirm = () => {
    const ids = importClaims(valid.flatMap((r) => (r.values ? [{ values: r.values }] : [])));
    toast.success(`Imported ${ids.length} claim${ids.length === 1 ? "" : "s"}`);
    reset();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline"><FileSpreadsheet />Import Excel</Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import claims from Excel</DialogTitle>
          <DialogDescription>Upload a spreadsheet, review the preview, then confirm. Rows with errors are skipped.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} aria-label="Choose spreadsheet" />
          <Button type="button" variant="secondary" onClick={() => inputRef.current?.click()} disabled={parsing}><Upload />{parsing ? "Reading…" : "Choose file"}</Button>
          <Button type="button" variant="ghost" onClick={() => void downloadImportTemplate()}><Download />Download template</Button>
          {fileName && <span className="truncate text-xs text-muted-foreground">{fileName}</span>}
        </div>
        {rows.length > 0 && (
          <div className="space-y-3">
            <p className="text-sm"><span className="font-medium">{valid.length}</span> valid · <span className="font-medium text-destructive">{invalid.length}</span> with errors</p>
            <div className="max-h-64 overflow-auto rounded-md border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-muted"><tr><th className="px-3 py-2">Row</th><th className="px-3 py-2">Vehicle</th><th className="px-3 py-2">Owner</th><th className="px-3 py-2 text-right">Amount</th><th className="px-3 py-2">Result</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.row} className="border-t border-border align-top">
                      <td className="px-3 py-2">{r.row}</td>
                      <td className="px-3 py-2">{r.values?.vehicleNo ?? "—"}</td>
                      <td className="px-3 py-2">{r.values?.ownerName ?? "—"}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{r.values ? formatINR(r.values.claimAmount) : "—"}</td>
                      <td className="px-3 py-2">{r.values ? <span className="text-primary">Ready</span> : <span className="text-destructive">{r.errors.join("; ")}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={confirm} disabled={!valid.length}>Import {valid.length || ""} claim{valid.length === 1 ? "" : "s"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
