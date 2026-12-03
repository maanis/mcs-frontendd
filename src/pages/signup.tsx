import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router";
import { toast } from "sonner";

import { AuthLayout } from "@/components/auth-layout";
import { Field, selectClassName } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@/lib/form-utils";
import { signupSchema, type AppRole } from "@/lib/mcs-model";
import { useMCS } from "@/lib/mcs-store";

type SignupValues = { name: string; email: string; password: string; role: AppRole; city: string };

export default function SignupPage() {
  const { auth, ready, signIn, setWeatherCity } = useMCS();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver<SignupValues>(signupSchema),
    defaultValues: { name: "", email: "", password: "", role: "user", city: "" },
  });

  if (ready && auth) {
    return <Navigate to={auth.role === "approver" ? "/approver/dashboard" : "/user/dashboard"} replace />;
  }

  const onSubmit = (values: SignupValues) => {
    // Per the roadmap, only the mock session (email + role) is persisted. Name/password are
    // discarded; the city is only used for the header weather chip during this visit.
    setWeatherCity(values.city.trim());
    signIn({ email: values.email.trim().toLowerCase(), role: values.role });
    toast.success(`Welcome, ${values.name.trim()}`);
    void navigate(values.role === "approver" ? "/approver/dashboard" : "/user/dashboard");
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up a mock workspace profile to explore MCS."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Full name" htmlFor="name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" {...register("name")} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...register("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters">
          <Input id="password" type="password" autoComplete="new-password" {...register("password")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role" htmlFor="role" error={errors.role?.message}>
            <select id="role" className={selectClassName} {...register("role")}>
              <option value="user">Claims user</option>
              <option value="approver">Approver</option>
            </select>
          </Field>
          <Field label="City" htmlFor="city" error={errors.city?.message}>
            <Input id="city" autoComplete="address-level2" placeholder="Pune" {...register("city")} />
          </Field>
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
