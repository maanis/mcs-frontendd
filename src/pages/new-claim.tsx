import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { z } from "zod";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Lock,
  ShieldCheck,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  DEFAULT_LIMITS,
  claimFormSchema,
  formatINR,
  requiredApprovalCount,
  requiredApprovalLabel,
  type ClaimDocument,
  type ClaimFormValues,
} from "@/lib/mcs-model";
import { useRaiseClaimMutation } from "@/lib/api/claims";
import { useApprovalLimitsQuery } from "@/lib/api/limits";
import { ApiError } from "@/lib/api/client";
import { applyApiFieldErrors, zodResolver } from "@/lib/form-utils";

type Category = ClaimDocument["category"];

const MAX_BYTES = 5 * 1024 * 1024;
const MIN_VEHICLE_IMAGES = 2;
const MAX_VEHICLE_IMAGES = 5;
const MIN_CLAIM_AMOUNT = 500;
const MAX_CLAIM_AMOUNT = 5_000_000; // ₹50,00,000
const SUBMIT_COOLDOWN_MS = 3000;

const DOC_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const IMAGE_TYPES = ["image/jpeg", "image/png"];

const LIMITS = {
  vehicleNo: 12,
  rcNo: 20,
  ownerName: 60,
  contact: 10,
  email: 80,
  dlNo: 20,
  policyNo: 25,
  incidentLocation: 120,
  incidentDetailsMin: 20,
  incidentDetailsMax: 500,
} as const;

const todayISO = () => new Date().toISOString().slice(0, 10);
const oneYearAgoISO = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return d.toISOString().slice(0, 10);
};

// Strict client-side schema with anti-spam & format checks
const strictClaimSchema = z.object({
  vehicleNo: z
    .string()
    .trim()
    .toUpperCase()
    .min(6, "Enter a valid vehicle number")
    .max(LIMITS.vehicleNo, `Max ${LIMITS.vehicleNo} characters`)
    .regex(
      /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/,
      "Use standard format (e.g. MH12AB4821)",
    ),
  rcNo: z
    .string()
    .trim()
    .toUpperCase()
    .min(6, "RC number must be at least 6 characters")
    .max(LIMITS.rcNo, `Max ${LIMITS.rcNo} characters`)
    .regex(/^[A-Z0-9-]+$/, "Only letters, numbers, and hyphens allowed"),
  ownerName: z
    .string()
    .trim()
    .min(2, "Enter the owner's full name")
    .max(LIMITS.ownerName, `Max ${LIMITS.ownerName} characters`)
    .regex(/^[A-Za-z.\s]+$/, "Name should only contain letters and spaces"),
  contact: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(LIMITS.email, `Max ${LIMITS.email} characters`)
    .email("Enter a valid email address"),
  dlNo: z
    .string()
    .trim()
    .toUpperCase()
    .min(8, "Driving licence must be at least 8 characters")
    .max(LIMITS.dlNo, `Max ${LIMITS.dlNo} characters`)
    .regex(/^[A-Z0-9\s-]+$/, "Invalid driving licence format"),
  policyNo: z
    .string()
    .trim()
    .toUpperCase()
    .min(6, "Policy number must be at least 6 characters")
    .max(LIMITS.policyNo, `Max ${LIMITS.policyNo} characters`)
    .regex(/^[A-Z0-9/-]+$/, "Only letters, numbers, / and - allowed"),
  incidentDate: z
    .string()
    .min(1, "Select the incident date")
    .refine((val) => val <= todayISO(), "Incident date cannot be in the future")
    .refine(
      (val) => val >= oneYearAgoISO(),
      "Incident must be within the last 12 months",
    ),
  claimAmount: z
    .string()
    .trim()
    .min(1, "Enter the estimated claim amount")
    .refine((val) => !Number.isNaN(Number(val)), "Enter a valid number")
    .refine(
      (val) => Number(val) >= MIN_CLAIM_AMOUNT,
      `Minimum claim amount is ${formatINR(MIN_CLAIM_AMOUNT)}`,
    )
    .refine(
      (val) => Number(val) <= MAX_CLAIM_AMOUNT,
      `Maximum claim amount is ${formatINR(MAX_CLAIM_AMOUNT)}`,
    ),
  incidentLocation: z
    .string()
    .trim()
    .min(5, "Enter area and city (min 5 characters)")
    .max(LIMITS.incidentLocation, `Max ${LIMITS.incidentLocation} characters`),
  incidentDetails: z
    .string()
    .trim()
    .min(
      LIMITS.incidentDetailsMin,
      `Describe the incident in at least ${LIMITS.incidentDetailsMin} characters`,
    )
    .max(
      LIMITS.incidentDetailsMax,
      `Keep details under ${LIMITS.incidentDetailsMax} characters`,
    )
    .refine(
      (val) => val.split(/\s+/).filter(Boolean).length >= 4,
      "Please enter at least 4 words describing the damage",
    ),
});

type FormInput = z.infer<typeof strictClaimSchema>;

const uploadSlots: Array<{
  category: Category;
  label: string;
  accept: string;
  allowed: string[];
  multiple: boolean;
  minFiles: number;
  maxFiles: number;
  hint: string;
}> = [
    {
      category: "Driving Licence",
      label: "Driving licence",
      accept: ".pdf,.jpg,.jpeg,.png",
      allowed: DOC_TYPES,
      multiple: false,
      minFiles: 1,
      maxFiles: 1,
      hint: "PDF, JPG or PNG · max 5 MB",
    },
    {
      category: "RC Document",
      label: "RC document",
      accept: ".pdf,.jpg,.jpeg,.png",
      allowed: DOC_TYPES,
      multiple: false,
      minFiles: 1,
      maxFiles: 1,
      hint: "PDF, JPG or PNG · max 5 MB",
    },
    {
      category: "Vehicle Image",
      label: "Vehicle images",
      accept: ".jpg,.jpeg,.png",
      allowed: IMAGE_TYPES,
      multiple: true,
      minFiles: MIN_VEHICLE_IMAGES,
      maxFiles: MAX_VEHICLE_IMAGES,
      hint: `JPG or PNG · at least ${MIN_VEHICLE_IMAGES}, up to ${MAX_VEHICLE_IMAGES} files, 5 MB each`,
    },
  ];

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function UploadSlot({
  slot,
  files,
  error,
  onChange,
}: {
  slot: (typeof uploadSlots)[number];
  files: File[];
  error?: string | undefined;
  onChange: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      })),
    [files],
  );

  useEffect(
    () => () => previews.forEach((p) => p.url && URL.revokeObjectURL(p.url)),
    [previews],
  );

  const atLimit = slot.multiple && files.length >= slot.maxFiles;

  const add = (picked: FileList | null) => {
    if (!picked) return;
    const accepted: File[] = [];
    for (const file of Array.from(picked)) {
      if (!slot.allowed.includes(file.type)) {
        toast.error(`${file.name}: unsupported file type`, {
          description: slot.hint,
        });
      } else if (file.size > MAX_BYTES) {
        toast.error(`${file.name} exceeds the 5 MB limit`);
      } else {
        accepted.push(file);
      }
    }

    if (accepted.length) {
      if (slot.multiple) {
        const remaining = slot.maxFiles - files.length;
        if (remaining <= 0) {
          toast.error(`Maximum ${slot.maxFiles} images allowed`);
        } else {
          if (accepted.length > remaining) {
            toast.warning(`Only ${remaining} more image(s) added (max ${slot.maxFiles})`);
          }
          onChange([...files, ...accepted.slice(0, remaining)]);
        }
      } else {
        onChange(accepted.slice(0, 1));
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{slot.label}</span>
        {files.length >= slot.minFiles ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-3" />
            {slot.multiple ? `${files.length}/${slot.maxFiles}` : "Attached"}
          </span>
        ) : (
          <span className="text-[11px] text-muted-foreground">
            {slot.multiple && files.length > 0
              ? `${files.length}/${slot.minFiles} minimum`
              : slot.multiple
                ? `Required (min ${slot.minFiles})`
                : "Required"}
          </span>
        )}
      </div>

      <button
        type="button"
        disabled={atLimit}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!atLimit) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!atLimit) add(e.dataTransfer.files);
        }}
        className={cn(
          "flex w-full items-center gap-3 rounded-lg border border-dashed px-3 py-2.5 text-left transition-all",
          atLimit
            ? "cursor-not-allowed border-border/60 bg-muted/20 opacity-60"
            : dragging
              ? "border-primary bg-primary/5"
              : error
                ? "border-destructive/60 bg-destructive/5"
                : "border-border bg-muted/20 hover:border-foreground/30 hover:bg-muted/45",
        )}
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-background text-muted-foreground ring-1 ring-border/70">
          {slot.multiple ? (
            <ImageIcon className="size-3.5" />
          ) : (
            <UploadCloud className="size-3.5" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-foreground">
            {atLimit
              ? `Limit reached (${slot.maxFiles} files)`
              : files.length > 0
                ? slot.multiple
                  ? "Add more images"
                  : "Replace file"
                : "Click or drop file"}
          </span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {slot.hint}
          </span>
        </span>
      </button>

      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={slot.accept}
        multiple={slot.multiple}
        onChange={(e) => add(e.target.files)}
        aria-label={`Upload ${slot.label}`}
      />

      {previews.length > 0 && (
        <ul className="space-y-1.5">
          {previews.map(({ file, url }, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center gap-2.5 rounded-lg border border-border/80 bg-background p-1.5 pr-2"
            >
              {url ? (
                <img
                  src={url}
                  alt={file.name}
                  className="size-8 shrink-0 rounded object-cover ring-1 ring-border/60"
                />
              ) : (
                <span className="grid size-8 shrink-0 place-items-center rounded bg-muted text-muted-foreground">
                  <FileText className="size-4" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-foreground">
                  {file.name}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {formatFileSize(file.size)}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => onChange(files.filter((_, i) => i !== index))}
                className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="flex items-center gap-1 text-[11px] text-destructive">
          <AlertCircle className="size-3 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

function SectionBadge({ number, complete }: { number: string; complete: boolean }) {
  return (
    <span
      className={cn(
        "grid size-6 place-items-center rounded-md text-[11px] font-semibold transition-colors",
        complete
          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          : "bg-muted text-muted-foreground",
      )}
    >
      {complete ? <Check className="size-3.5" /> : number}
    </span>
  );
}

export default function NewClaimPage() {
    const raiseClaim = useRaiseClaimMutation();
  const navigate = useNavigate();
  const lastSubmitRef = useRef<number>(0);

  const [uploads, setUploads] = useState<Record<Category, File[]>>({
    "Driving Licence": [],
    "RC Document": [],
    "Vehicle Image": [],
  });
  const [uploadErrors, setUploadErrors] = useState<
    Partial<Record<Category, string>>
  >({});

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput>({
    resolver: zodResolver<FormInput>(strictClaimSchema),
    mode: "onTouched",
    defaultValues: {
      vehicleNo: "",
      rcNo: "",
      ownerName: "",
      contact: "",
      email: "",
      dlNo: "",
      policyNo: "",
      incidentDate: "",
      incidentDetails: "",
      incidentLocation: "",
      claimAmount: "",
    },
  });

  const limits = useApprovalLimitsQuery().data ?? DEFAULT_LIMITS; // admin-editable limits from the server
  const watched = watch();
  const amount = Number(watched.claimAmount) || 0;
  const levels =
    amount >= MIN_CLAIM_AMOUNT && amount <= MAX_CLAIM_AMOUNT
      ? requiredApprovalCount(amount, limits)
      : null;

  const today = todayISO();
  const minDate = oneYearAgoISO();

  const completedSlots = uploadSlots.filter(
    (slot) => uploads[slot.category].length >= slot.minFiles,
  ).length;

  // Section completion indicators
  const section1Keys: Array<keyof FormInput> = [
    "vehicleNo",
    "rcNo",
    "ownerName",
    "contact",
    "email",
    "dlNo",
    "policyNo",
  ];
  const section2Keys: Array<keyof FormInput> = [
    "incidentDate",
    "claimAmount",
    "incidentLocation",
    "incidentDetails",
  ];

  const section1Done = section1Keys.every(
    (k) => Boolean(watched[k]?.trim()) && !errors[k],
  );
  const section2Done = section2Keys.every(
    (k) => Boolean(watched[k]?.trim()) && !errors[k],
  );
  const section3Done = completedSlots === uploadSlots.length;

  const totalSteps = section1Keys.length + section2Keys.length + uploadSlots.length;
  const filledFields = [...section1Keys, ...section2Keys].filter(
    (k) => Boolean(watched[k]?.trim()) && !errors[k],
  ).length;
  const progressPct = Math.round(((filledFields + completedSlots) / totalSteps) * 100);

  const onSubmit = async (raw: FormInput) => {
    // Anti-spam cooldown guard
    const now = Date.now();
    if (now - lastSubmitRef.current < SUBMIT_COOLDOWN_MS) {
      toast.warning("Please wait a moment before submitting again");
      return;
    }

    const missing: Partial<Record<Category, string>> = {};
    for (const slot of uploadSlots) {
      const count = uploads[slot.category].length;
      if (count < slot.minFiles) {
        missing[slot.category] = slot.multiple
          ? `Upload at least ${slot.minFiles} ${slot.label.toLowerCase()}`
          : `Upload ${slot.label.toLowerCase()}`;
      }
    }
    setUploadErrors(missing);
    if (Object.keys(missing).length) {
      toast.error("Please attach all required documents");
      return;
    }

    lastSubmitRef.current = now;
    const values = claimFormSchema.parse(raw) as ClaimFormValues;
    const dl = uploads["Driving Licence"][0];
    const rc = uploads["RC Document"][0];
    if (!dl || !rc) return;

    try {
      const claim = await raiseClaim.mutateAsync({
        values,
        files: { dl, rc, vehicleImages: uploads["Vehicle Image"] },
      });
      toast.success(`Claim ${claim.id} submitted`, {
        description: `Approval route: ${requiredApprovalLabel(claim.requiredApprovalCount)}`,
      });
      void navigate(`/claims/${claim.id}`);
    } catch (error) {
      lastSubmitRef.current = 0; // allow an immediate retry after a failure
      applyApiFieldErrors<FormInput>(error, setError, {
        vehicleNumber: "vehicleNo",
        rcNumber: "rcNo",
        personName: "ownerName",
        contactNumber: "contact",
        email: "email",
        dlNumber: "dlNo",
        policyNumber: "policyNo",
        incidentDate: "incidentDate",
        incidentDetails: "incidentDetails",
        incidentLocation: "incidentLocation",
        claimAmount: "claimAmount",
      });
      if (error instanceof ApiError) {
        const fileErrors: Partial<Record<Category, string>> = {};
        if (error.fieldErrors.dl) fileErrors["Driving Licence"] = error.fieldErrors.dl;
        if (error.fieldErrors.rc) fileErrors["RC Document"] = error.fieldErrors.rc;
        if (error.fieldErrors.vehicleImages) fileErrors["Vehicle Image"] = error.fieldErrors.vehicleImages;
        if (Object.keys(fileErrors).length) setUploadErrors(fileErrors);
        toast.error(error.status === 400 ? "Please fix the highlighted fields" : error.message);
      } else {
        toast.error("Could not submit the claim");
      }
    }
  };

  return (
    <AppShell
      title="Raise claim"
      description="Complete the verified vehicle, incident, and document details below."
    >
      {/* Compact Live Readiness Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-medium text-foreground">Form readiness</span>
          <span className="text-muted-foreground">
            {filledFields}/{section1Keys.length + section2Keys.length} fields ·{" "}
            {completedSlots}/{uploadSlots.length} documents
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-1.5 w-32 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-foreground transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="w-8 text-right text-xs font-semibold tabular-nums text-foreground">
            {progressPct}%
          </span>
        </div>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="grid items-start gap-5 xl:grid-cols-12"
        noValidate
      >
        {/* Left Column */}
        <div className="space-y-5 xl:col-span-8">
          {/* Section 01: Vehicle & Owner */}
          <section className="rounded-xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between border-b border-border/70 pb-3.5">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Vehicle & owner
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Registration, policy, and verified policyholder details.
                </p>
              </div>
              <SectionBadge number="01" complete={section1Done} />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                label="Vehicle number"
                htmlFor="vehicleNo"
                error={errors.vehicleNo?.message}
              >
                <Input
                  id="vehicleNo"
                  placeholder="MH12AB4821"
                  maxLength={LIMITS.vehicleNo}
                  className="h-9 text-[13px] uppercase"
                  {...register("vehicleNo", {
                    onChange: (e) => {
                      const clean = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, "");
                      setValue("vehicleNo", clean, { shouldValidate: true });
                    },
                  })}
                />
              </Field>

              <Field label="RC number" htmlFor="rcNo" error={errors.rcNo?.message}>
                <Input
                  id="rcNo"
                  placeholder="RC-2024-8821"
                  maxLength={LIMITS.rcNo}
                  className="h-9 text-[13px] uppercase"
                  {...register("rcNo", {
                    onChange: (e) => {
                      const clean = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9-]/g, "");
                      setValue("rcNo", clean, { shouldValidate: true });
                    },
                  })}
                />
              </Field>

              <Field
                label="Owner name"
                htmlFor="ownerName"
                error={errors.ownerName?.message}
              >
                <Input
                  id="ownerName"
                  placeholder="Full name as on RC"
                  maxLength={LIMITS.ownerName}
                  className="h-9 text-[13px]"
                  {...register("ownerName")}
                />
              </Field>

              <Field
                label="Contact number"
                htmlFor="contact"
                error={errors.contact?.message}
              >
                <Input
                  id="contact"
                  inputMode="numeric"
                  maxLength={LIMITS.contact}
                  placeholder="10-digit mobile"
                  className="h-9 text-[13px] tabular-nums"
                  {...register("contact", {
                    onChange: (e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                      setValue("contact", digits, { shouldValidate: true });
                    },
                  })}
                />
              </Field>

              <Field label="Email" htmlFor="email" error={errors.email?.message}>
                <Input
                  id="email"
                  type="email"
                  maxLength={LIMITS.email}
                  placeholder="name@example.com"
                  className="h-9 text-[13px]"
                  {...register("email")}
                />
              </Field>

              <Field
                label="Driving licence number"
                htmlFor="dlNo"
                error={errors.dlNo?.message}
              >
                <Input
                  id="dlNo"
                  maxLength={LIMITS.dlNo}
                  placeholder="MH12 20200012345"
                  className="h-9 text-[13px] uppercase"
                  {...register("dlNo", {
                    onChange: (e) => {
                      const clean = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9\s-]/g, "");
                      setValue("dlNo", clean, { shouldValidate: true });
                    },
                  })}
                />
              </Field>

              <Field
                label="Policy number"
                htmlFor="policyNo"
                error={errors.policyNo?.message}
                className="sm:col-span-2"
              >
                <Input
                  id="policyNo"
                  maxLength={LIMITS.policyNo}
                  placeholder="POL-2026-00941"
                  className="h-9 text-[13px] uppercase"
                  {...register("policyNo", {
                    onChange: (e) => {
                      const clean = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9/-]/g, "");
                      setValue("policyNo", clean, { shouldValidate: true });
                    },
                  })}
                />
              </Field>
            </div>
          </section>

          {/* Section 02: Incident Details */}
          <section className="rounded-xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between border-b border-border/70 pb-3.5">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Incident details
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Date (last 12 months), location, estimated cost, and damage summary.
                </p>
              </div>
              <SectionBadge number="02" complete={section2Done} />
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                label="Incident date"
                htmlFor="incidentDate"
                error={errors.incidentDate?.message}
              >
                <Input
                  id="incidentDate"
                  type="date"
                  min={minDate}
                  max={today}
                  className="h-9 text-[13px]"
                  {...register("incidentDate")}
                />
              </Field>

              <Field
                label="Claim amount (₹)"
                htmlFor="claimAmount"
                error={errors.claimAmount?.message}
                hint={
                  levels
                    ? `${formatINR(amount)} · ${requiredApprovalLabel(levels)}`
                    : `Allowed: ${formatINR(MIN_CLAIM_AMOUNT)} – ${formatINR(MAX_CLAIM_AMOUNT)}`
                }
              >
                <Input
                  id="claimAmount"
                  type="number"
                  min={MIN_CLAIM_AMOUNT}
                  max={MAX_CLAIM_AMOUNT}
                  step="any"
                  placeholder="e.g. 32000"
                  className="h-9 text-[13px] tabular-nums"
                  {...register("claimAmount")}
                />
              </Field>

              <Field
                label="Incident location"
                htmlFor="incidentLocation"
                error={errors.incidentLocation?.message}
                className="sm:col-span-2"
              >
                <div className="space-y-1">
                  <Input
                    id="incidentLocation"
                    maxLength={LIMITS.incidentLocation}
                    placeholder="Area, landmark, city"
                    className="h-9 text-[13px]"
                    {...register("incidentLocation")}
                  />
                  <div className="flex justify-end text-[11px] tabular-nums text-muted-foreground">
                    {watched.incidentLocation.length}/{LIMITS.incidentLocation}
                  </div>
                </div>
              </Field>

              <Field
                label="Incident details"
                htmlFor="incidentDetails"
                error={errors.incidentDetails?.message}
                className="sm:col-span-2"
              >
                <div className="space-y-1">
                  <Textarea
                    id="incidentDetails"
                    rows={4}
                    maxLength={LIMITS.incidentDetailsMax}
                    placeholder="Describe what happened and the visible damage (min 20 characters, 4 words)..."
                    className="resize-none text-[13px]"
                    {...register("incidentDetails")}
                  />
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Min {LIMITS.incidentDetailsMin} chars · 4+ words</span>
                    <span
                      className={cn(
                        "tabular-nums",
                        watched.incidentDetails.length >
                        LIMITS.incidentDetailsMax - 40 && "text-amber-600",
                      )}
                    >
                      {watched.incidentDetails.length}/{LIMITS.incidentDetailsMax}
                    </span>
                  </div>
                </div>
              </Field>
            </div>
          </section>
        </div>

        {/* Right Column: Sticky Documents & Live Summary */}
        <aside className="space-y-5 xl:sticky xl:top-16 xl:col-span-4">
          <section className="rounded-xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between border-b border-border/70 pb-3.5">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Documents
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {completedSlots} of {uploadSlots.length} required attached
                </p>
              </div>
              <SectionBadge number="03" complete={section3Done} />
            </div>

            <div className="mt-4 space-y-4">
              {uploadSlots.map((slot) => (
                <UploadSlot
                  key={slot.category}
                  slot={slot}
                  files={uploads[slot.category]}
                  error={uploadErrors[slot.category]}
                  onChange={(files) => {
                    setUploads((prev) => ({ ...prev, [slot.category]: files }));
                    if (files.length > 0 && uploadErrors[slot.category]) {
                      setUploadErrors((prev) => {
                        const next = { ...prev };
                        delete next[slot.category];
                        return next;
                      });
                    }
                  }}
                />
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-border/80 bg-muted/30 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <ShieldCheck className="size-4 text-primary" />
              <span>Submission summary</span>
            </div>

            <dl className="mt-3 space-y-2 border-y border-border/70 py-3 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Estimated claim</dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {amount > 0 ? formatINR(amount) : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Approval route</dt>
                <dd className="font-medium text-foreground">
                  {levels ? requiredApprovalLabel(levels) : "Enter valid amount"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Documents</dt>
                <dd className="font-medium text-foreground">
                  {completedSlots}/{uploadSlots.length} ready
                </dd>
              </div>
            </dl>

            <Button
              type="submit"
              className="mt-3.5 h-9 w-full rounded-lg text-[13px]"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Submitting..." : "Submit claim"}
            </Button>

            <p className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
              <Lock className="size-3" />
              <span>Validated before submission</span>
            </p>
          </section>
        </aside>
      </form>
    </AppShell>
  );
}