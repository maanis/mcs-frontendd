import { useState } from "react";
import { useForm } from "react-hook-form";
import { ShieldCheck, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { CityInput } from "@/components/city-input";
import { Field } from "@/components/field";
import { EmptyState } from "@/components/mcs-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useApproversQuery,
  useRegisterApproverMutation,
  useRegisterUserMutation,
  useUsersQuery,
} from "@/lib/api/admin";
import type { ApiUser } from "@/lib/api/types";
import { applyApiFieldErrors, zodResolver } from "@/lib/form-utils";
import { useApprovalLimitsQuery } from "@/lib/api/limits";
import { DEFAULT_LIMITS, levelRangeLabel, signupSchema } from "@/lib/mcs-model";
import { z } from "zod";

/** Same rules as signup, plus the approver level. (city = backend "location") */
const approverSchema = signupSchema.extend({ level: z.enum(["1", "2", "3"], { message: "Choose a level" }) });

type AccountValues = {
  name: string;
  email: string;
  password: string;
  phone: string;
  city: string;
  level: string;
};

const emptyValues: AccountValues = { name: "", email: "", password: "", phone: "", city: "", level: "" };

/** ADMIN: list users / approvers (with levels) and create new ones. */
export default function AdminUsersPage() {
  const [tab, setTab] = useState<"users" | "approvers">("users");
  const [dialog, setDialog] = useState<"user" | "approver" | null>(null);
  const users = useUsersQuery();
  const approvers = useApproversQuery();

  return (
    <AppShell
      title="Users & approvers"
      description="Create accounts and see who can raise and approve claims."
      actions={
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setDialog("user")}>
            <UserPlus />
            Create user
          </Button>
          <Button onClick={() => setDialog("approver")}>
            <ShieldCheck />
            Create approver
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Tabs value={tab} onValueChange={(value) => setTab(value as "users" | "approvers")}>
          <TabsList>
            <TabsTrigger value="users" className="gap-1.5">
              <Users className="size-3.5" />
              Users ({users.data?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="approvers" className="gap-1.5">
              <ShieldCheck className="size-3.5" />
              Approvers ({approvers.data?.length ?? 0})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === "users" ? (
          <AccountTable rows={users.data} loading={users.isLoading} error={users.error} showLevel={false} />
        ) : (
          <AccountTable rows={approvers.data} loading={approvers.isLoading} error={approvers.error} showLevel />
        )}
      </div>

      <CreateDialog kind={dialog} onClose={() => setDialog(null)} />
    </AppShell>
  );
}

function AccountTable({
  rows,
  loading,
  error,
  showLevel,
}: {
  rows: ApiUser[] | undefined;
  loading: boolean;
  error: Error | null;
  showLevel: boolean;
}) {
  if (error) return <p className="text-sm text-destructive">Could not load the list: {error.message}</p>;
  if (loading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!rows || rows.length === 0) {
    return (
      <EmptyState
        title={showLevel ? "No approvers yet" : "No users yet"}
        description={showLevel ? "Create an approver and choose a level (L1, L2 or L3)." : "Create a user to get started."}
      />
    );
  }
  return (
    <div className="overflow-hidden rounded-xl border border-border/80 bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Mobile</TableHead>
            <TableHead>City</TableHead>
            {showLevel && <TableHead>Level</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="font-medium">{row.name}</TableCell>
              <TableCell>{row.email}</TableCell>
              <TableCell>{row.phone}</TableCell>
              <TableCell>{row.location}</TableCell>
              {showLevel && (
                <TableCell>
                  <Badge variant="outline">L{row.approverLevel}</Badge>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** One form for both: "user" hides the level field. */
function CreateDialog({ kind, onClose }: { kind: "user" | "approver" | null; onClose: () => void }) {
  const registerUser = useRegisterUserMutation();
  const registerApprover = useRegisterApproverMutation();
  const isApprover = kind === "approver";
  const limits = useApprovalLimitsQuery().data ?? DEFAULT_LIMITS;

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AccountValues>({
    resolver: zodResolver<AccountValues>(isApprover ? approverSchema : signupSchema),
    defaultValues: emptyValues,
  });

  const close = () => {
    reset(emptyValues);
    onClose();
  };

  const onSubmit = async (values: AccountValues) => {
    const payload = {
      name: values.name.trim(),
      email: values.email.trim().toLowerCase(),
      password: values.password,
      phone: values.phone.trim(),
      location: values.city.trim(),
    };
    try {
      if (isApprover) {
        await registerApprover.mutateAsync({ ...payload, level: Number(values.level) as 1 | 2 | 3 });
        toast.success(`Approver created (Level ${values.level})`, { description: payload.email });
      } else {
        await registerUser.mutateAsync(payload);
        toast.success("User created", { description: payload.email });
      }
      close();
    } catch (error) {
      const applied = applyApiFieldErrors<AccountValues>(error, setError, {
        name: "name",
        email: "email",
        password: "password",
        phone: "phone",
        location: "city",
        level: "level",
      });
      if (!applied) toast.error(error instanceof Error ? error.message : "Could not create the account");
    }
  };

  return (
    <Dialog open={kind !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isApprover ? "Create approver" : "Create user"}</DialogTitle>
          <DialogDescription>
            {isApprover
              ? "The approver will only see claims waiting on the level you choose."
              : "The user can sign in and raise claims."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
          <Field label="Full name" htmlFor="acc-name" error={errors.name?.message}>
            <Input id="acc-name" {...register("name")} />
          </Field>
          <Field label="Email" htmlFor="acc-email" error={errors.email?.message}>
            <Input id="acc-email" type="email" {...register("email")} />
          </Field>
          <Field label="Password" htmlFor="acc-password" error={errors.password?.message} hint="At least 8 characters">
            <Input id="acc-password" type="password" autoComplete="new-password" {...register("password")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mobile number" htmlFor="acc-phone" error={errors.phone?.message}>
              <Input id="acc-phone" inputMode="numeric" maxLength={10} {...register("phone")} />
            </Field>
            <Field label="City" htmlFor="acc-city" error={errors.city?.message}>
              <CityInput id="acc-city" {...register("city")} />
            </Field>
          </div>
          {isApprover && (
            <Field label="Approval level" htmlFor="acc-level" error={errors.level?.message}>
              <Select value={watch("level")} onValueChange={(value) => setValue("level", value, { shouldValidate: true })}>
                <SelectTrigger id="acc-level" className="w-full">
                  <SelectValue placeholder="Choose level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Level 1 ({levelRangeLabel(1, limits)})</SelectItem>
                  <SelectItem value="2">Level 2 ({levelRangeLabel(2, limits)})</SelectItem>
                  <SelectItem value="3">Level 3 ({levelRangeLabel(3, limits)})</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating..." : isApprover ? "Create approver" : "Create user"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
