import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router";
import { toast } from "sonner";

import { AuthLayout } from "@/components/auth-layout";
import { CityInput } from "@/components/city-input";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSigninMutation, useSignupMutation } from "@/lib/api/auth";
import { toSession } from "@/lib/api/mappers";
import { applyApiFieldErrors, zodResolver } from "@/lib/form-utils";
import { signupSchema, workspaceHome } from "@/lib/mcs-model";
import { useMCS } from "@/lib/mcs-store";

type SignupValues = { name: string; email: string; password: string; phone: string; city: string };

export default function SignupPage() {
  const { auth, ready, signIn } = useMCS();
  const navigate = useNavigate();
  const signupMutation = useSignupMutation();
  const signinMutation = useSigninMutation();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver<SignupValues>(signupSchema),
    defaultValues: { name: "", email: "", password: "", phone: "", city: "" },
  });

  if (ready && auth) {
    return <Navigate to={workspaceHome(auth.role)} replace />;
  }

  const onSubmit = async (values: SignupValues) => {
    const email = values.email.trim().toLowerCase();
    try {
      await signupMutation.mutateAsync({
        name: values.name.trim(),
        email,
        password: values.password,
        phone: values.phone.trim(),
        location: values.city.trim(),
      });
    } catch (error) {
      const applied = applyApiFieldErrors(error, setError, {
        name: "name",
        email: "email",
        phone: "phone",
        location: "city",
        password: "password",
      });
      if (!applied) toast.error(error instanceof Error ? error.message : "Could not create the account");
      return;
    }
    try {
      const response = await signinMutation.mutateAsync({ email, password: values.password });
      signIn(toSession(response.user));
      toast.success(`Welcome, ${values.name.trim()}`);
      void navigate("/user/dashboard");
    } catch {
      toast.success("Account created. Please sign in.");
      void navigate("/login");
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Sign up to raise and track motor insurance claims."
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
          <Field label="Mobile number" htmlFor="phone" error={errors.phone?.message}>
            <Input
              id="phone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              autoComplete="tel-national"
              placeholder="9876543210"
              {...register("phone")}
            />
          </Field>
          <Field label="City" htmlFor="city" error={errors.city?.message}>
            <CityInput id="city" placeholder="Hyderabad" {...register("city")} />
          </Field>
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}
