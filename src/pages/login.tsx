import { useState, type MouseEvent } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useLocation, useNavigate } from "react-router";
import { z } from "zod";
import { ArrowLeftRight, ArrowRight, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

import { CityInput } from "@/components/city-input";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { applyApiFieldErrors, zodResolver } from "@/lib/form-utils";
import { loginSchema, workspaceHome } from "@/lib/mcs-model";
import { useMCS } from "@/lib/mcs-store";
import { useSigninMutation, useSignupMutation } from "@/lib/api/auth";
import { toSession } from "@/lib/api/mappers";
import type { ApiUser } from "@/lib/api/types";

type AuthMode = "login" | "signup";
type LoginValues = { email: string; password: string };

const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Enter your full name")
      .max(100, "Name is too long")
      .regex(/^[A-Za-z .'-]+$/, "Letters, spaces and . ' - only"),
    email: z.string().trim().email("Enter a valid email address").max(150, "Email is too long"),
    phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
    location: z.string().trim().min(1, "Enter your city").max(150, "Location is too long"),
    password: z.string().min(8, "Password must be at least 8 characters").max(64, "Password is too long"),
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type SignupValues = z.infer<typeof signupSchema>;

export default function LoginPage() {
  const { auth, ready, signIn } = useMCS();
  const navigate = useNavigate();
  const signinMutation = useSigninMutation();
  const signupMutation = useSignupMutation();
  const { pathname } = useLocation();

  const [mode, setMode] = useState<AuthMode>(
    pathname === "/signup" ? "signup" : "login",
  );
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver<LoginValues>(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const signupForm = useForm<SignupValues>({
    resolver: zodResolver<SignupValues>(signupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      location: "",
      password: "",
      confirmPassword: "",
    },
  });

  if (ready && auth) {
    return (
      <Navigate
        to={workspaceHome(auth.role)}
        replace
      />
    );
  }

  const switchMode = (next: AuthMode) => {
    setMode(next);
    loginForm.clearErrors();
    signupForm.clearErrors();
  };

  // Update CSS variables directly without triggering React re-renders
  const handlePanelMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty(
      "--spot-x",
      `${((e.clientX - rect.left) / rect.width) * 100}%`,
    );
    e.currentTarget.style.setProperty(
      "--spot-y",
      `${((e.clientY - rect.top) / rect.height) * 100}%`,
    );
  };

  const enterWorkspace = (user: ApiUser) => {
    signIn(toSession(user));
    void navigate(workspaceHome(toSession(user).role));
  };

  const onLoginSubmit = async (values: LoginValues) => {
    try {
      const response = await signinMutation.mutateAsync({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      toast.success("Signed in");
      enterWorkspace(response.user);
    } catch (error) {
      if (!applyApiFieldErrors(error, loginForm.setError, { email: "email", password: "password" })) {
        toast.error(error instanceof Error ? error.message : "Sign in failed");
      }
    }
  };

  const onSignupSubmit = async (values: SignupValues) => {
    const email = values.email.trim().toLowerCase();
    try {
      await signupMutation.mutateAsync({
        name: values.fullName.trim(),
        email,
        password: values.password,
        phone: values.phone.trim(),
        location: values.location.trim(),
      });
    } catch (error) {
      const applied = applyApiFieldErrors(error, signupForm.setError, {
        name: "fullName",
        email: "email",
        phone: "phone",
        location: "location",
        password: "password",
      });
      if (!applied) toast.error(error instanceof Error ? error.message : "Could not create the account");
      return;
    }
    try {
      const response = await signinMutation.mutateAsync({ email, password: values.password });
      toast.success("Account created", { description: `Welcome to MCS, ${values.fullName.trim()}` });
      enterWorkspace(response.user);
    } catch {
      toast.success("Account created. Please sign in.");
      loginForm.setValue("email", email);
      switchMode("login");
    }
  };

  const isSignup = mode === "signup";

  return (
    <div className="relative grid h-screen w-full grid-cols-1 overflow-hidden bg-background text-foreground lg:grid-cols-2">
      {/* LEFT HALF: Sign Up Form */}
      <section
        aria-hidden={!isSignup}
        className={cn(
          "col-start-1 row-start-1 flex h-full transform-gpu flex-col justify-between px-6 py-6 sm:px-10 lg:col-start-1",
          "transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          isSignup
            ? "pointer-events-auto z-10 translate-x-0 scale-100 opacity-100 delay-75"
            : "pointer-events-none z-0 -translate-x-4 scale-[0.98] opacity-0",
        )}
      >
        <div className="flex items-center">
          <div className="flex items-center gap-2">
            {/* <img src="/logo.webp" alt="" className="size-7 rounded-md object-cover" />
            <span className="text-sm font-semibold tracking-tight">MCS</span> */}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => switchMode("login")}
            className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Sign in
            <ArrowLeftRight className="size-3" />
          </Button>
        </div>

        <div className="mx-auto w-full max-w-[350px]">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Create account
            </h2>
            <p className="text-[13px] text-muted-foreground">
              Get started with your motor claims workspace.
            </p>
          </div>

          <form
            onSubmit={signupForm.handleSubmit(onSignupSubmit)}
            className="mt-4 space-y-3"
            noValidate
          >

            <Field
              label="Full name"
              htmlFor="signup-name"
              error={signupForm.formState.errors.fullName?.message}
            >
              <Input
                id="signup-name"
                type="text"
                autoComplete="name"
                placeholder="Meera Kulkarni"
                className="h-9 text-[13px]"
                {...signupForm.register("fullName")}
              />
            </Field>

            <Field
              label="Email"
              htmlFor="signup-email"
              error={signupForm.formState.errors.email?.message}
            >
              <Input
                id="signup-email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                className="h-9 text-[13px]"
                {...signupForm.register("email")}
              />
            </Field>

            <div className="grid grid-cols-2 gap-2.5">
              <Field
                label="Mobile number"
                htmlFor="signup-phone"
                error={signupForm.formState.errors.phone?.message}
              >
                <Input
                  id="signup-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  autoComplete="tel-national"
                  placeholder="9876543210"
                  className="h-9 text-[13px]"
                  {...signupForm.register("phone")}
                />
              </Field>
              <Field
                label="City"
                htmlFor="signup-location"
                error={signupForm.formState.errors.location?.message}
              >
                <CityInput
                  id="signup-location"
                  type="text"
                  placeholder="Hyderabad"
                  className="h-9 text-[13px]"
                  {...signupForm.register("location")}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Field
                label="Password"
                htmlFor="signup-password"
                error={signupForm.formState.errors.password?.message}
              >
                <div className="relative">
                  <Input
                    id="signup-password"
                    type={showSignupPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Min 8 chars"
                    className="h-9 pr-8 text-[13px]"
                    {...signupForm.register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPassword((v) => !v)}
                    aria-label={
                      showSignupPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showSignupPassword ? (
                      <EyeOff className="size-3.5" />
                    ) : (
                      <Eye className="size-3.5" />
                    )}
                  </button>
                </div>
              </Field>

              <Field
                label="Confirm"
                htmlFor="signup-confirm"
                error={signupForm.formState.errors.confirmPassword?.message}
              >
                <Input
                  id="signup-confirm"
                  type={showSignupPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Repeat"
                  className="h-9 text-[13px]"
                  {...signupForm.register("confirmPassword")}
                />
              </Field>
            </div>

            <Button
              type="submit"
              className="group h-9 w-full gap-1.5 rounded-lg bg-primary text-[13px] font-medium text-primary-foreground hover:bg-primary/90"
              disabled={signupForm.formState.isSubmitting}
            >
              <span>
                {signupForm.formState.isSubmitting
                  ? "Creating account..."
                  : "Create account"}
              </span>
              <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="font-medium text-primary hover:underline"
            >
              Sign in
            </button>
          </p>
        </div>

        <p className="text-center text-[11px] text-muted-foreground lg:text-left">
          © {new Date().getFullYear()} MCS
        </p>
      </section>

      {/* RIGHT HALF: Sign In Form */}
      <section
        aria-hidden={isSignup}
        className={cn(
          "col-start-1 row-start-1 flex h-full transform-gpu flex-col justify-between px-6 py-6 sm:px-10 lg:col-start-2",
          "transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          !isSignup
            ? "pointer-events-auto z-10 translate-x-0 scale-100 opacity-100 delay-75"
            : "pointer-events-none z-0 translate-x-4 scale-[0.98] opacity-0",
        )}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 lg:invisible">
            <img src="/logo.webp" alt="" className="size-7 rounded-md object-cover" />
            <span className="text-sm font-semibold tracking-tight">MCS</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => switchMode("signup")}
            className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Create account
            <ArrowLeftRight className="size-3" />
          </Button>
        </div>

        <div className="mx-auto w-full max-w-[350px]">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Sign in
            </h2>
            <p className="text-[13px] text-muted-foreground">
              Enter your details to open your workspace.
            </p>
          </div>

          <form
            onSubmit={loginForm.handleSubmit(onLoginSubmit)}
            className="mt-5 space-y-3.5"
            noValidate
          >

            <Field
              label="Email"
              htmlFor="login-email"
              error={loginForm.formState.errors.email?.message}
            >
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                className="h-9 text-[13px]"
                {...loginForm.register("email")}
              />
            </Field>

            <Field
              label="Password"
              htmlFor="login-password"
              error={loginForm.formState.errors.password?.message}
            >
              <div className="relative">
                <Input
                  id="login-password"
                  type={showLoginPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="h-9 pr-9 text-[13px]"
                  {...loginForm.register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((v) => !v)}
                  aria-label={
                    showLoginPassword ? "Hide password" : "Show password"
                  }
                  className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showLoginPassword ? (
                    <EyeOff className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                </button>
              </div>
            </Field>

            <Button
              type="submit"
              className="group h-9 w-full gap-1.5 rounded-lg bg-primary text-[13px] font-medium text-primary-foreground hover:bg-primary/90"
              disabled={loginForm.formState.isSubmitting}
            >
              <span>
                {loginForm.formState.isSubmitting ? "Signing in..." : "Continue"}
              </span>
              <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            New to MCS?{" "}
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className="font-medium text-primary hover:underline"
            >
              Create an account
            </button>
          </p>
        </div>

        <p className="text-center text-[11px] text-muted-foreground lg:text-right">
          © {new Date().getFullYear()} MCS
        </p>
      </section>

      {/* FLOATING SLIDING CURTAIN PANEL (Desktop Only) */}
      <div
        className={cn(
          "pointer-events-none fixed inset-y-0 left-0 z-20 hidden w-1/2 transform-gpu p-3 lg:block",
          "transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform",
          isSignup ? "translate-x-full" : "translate-x-0",
        )}
      >
        <aside
          onMouseMove={handlePanelMouseMove}
          className="pointer-events-auto relative flex h-full flex-col justify-between overflow-hidden rounded-2xl bg-primary p-10 text-primary-foreground shadow-xl"
        >
          {/* Zero-Rerender Cursor Spotlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(420px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(255,255,255,0.12), transparent 65%)",
            }}
          />

          {/* Kinetic Architectural SVG */}
          <svg
            viewBox="0 0 600 600"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={cn(
              "pointer-events-none absolute -bottom-24 -right-24 h-[540px] w-[540px] transform-gpu text-primary-foreground opacity-[0.11] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              isSignup ? "rotate-90 scale-105" : "rotate-0 scale-100",
            )}
            aria-hidden="true"
          >
            <circle cx="300" cy="300" r="240" stroke="currentColor" strokeWidth="1" />
            <circle
              cx="300"
              cy="300"
              r="185"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="6 8"
            />
            <circle cx="300" cy="300" r="115" stroke="currentColor" strokeWidth="1" />
            <line x1="60" y1="300" x2="540" y2="300" stroke="currentColor" strokeWidth="1" />
            <line x1="300" y1="60" x2="300" y2="540" stroke="currentColor" strokeWidth="1" />
            <path
              d="M130 430C195 345 260 310 355 280C415 260 465 215 490 155"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="4 6"
            />
          </svg>

          {/* Top Bar inside Curtain */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img src="/logo.webp" alt="" className="size-7 rounded-md object-cover" />
              <span className="text-sm font-semibold tracking-tight">MCS</span>
            </div>

            <button
              type="button"
              onClick={() => switchMode(isSignup ? "login" : "signup")}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-white/25 active:scale-95"
            >
              <span>{isSignup ? "Have an account?" : "New here?"}</span>
              <ArrowLeftRight className="size-3" />
            </button>
          </div>

          {/* Bottom Editorial Statement */}
          <div className="relative z-10 max-w-md">
            <div className="relative min-h-[150px]">
              <div
                className={cn(
                  "transform-gpu space-y-3.5 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  !isSignup
                    ? "translate-y-0 opacity-100 delay-75"
                    : "pointer-events-none absolute inset-0 -translate-y-3 opacity-0",
                )}
              >
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary-foreground/65">
                  Motor Claims Suite
                </p>
                <h1 className="text-3xl font-medium leading-[1.16] tracking-tight xl:text-[34px]">
                  Structured motor claims, from incident to settlement.
                </h1>
                <p className="text-[13px] leading-relaxed text-primary-foreground/75">
                  File verified vehicle claims, attach policy documents, and route
                  multi-level approvals without back-and-forth.
                </p>
              </div>

              <div
                className={cn(
                  "transform-gpu space-y-3.5 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  isSignup
                    ? "translate-y-0 opacity-100 delay-75"
                    : "pointer-events-none absolute inset-0 translate-y-3 opacity-0",
                )}
              >
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary-foreground/65">
                  Get Started
                </p>
                <h1 className="text-3xl font-medium leading-[1.16] tracking-tight xl:text-[34px]">
                  Set up your claims workspace in seconds.
                </h1>
                <p className="text-[13px] leading-relaxed text-primary-foreground/75">
                  Create your account to file verified vehicle claims or review
                  multi-level approval queues with full audit history.
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}