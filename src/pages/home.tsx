import { Link, useNavigate } from "react-router";
import { ClipboardCheck, FilePlus2, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { workspaceHome } from "@/lib/mcs-model";
import { useMCS } from "@/lib/mcs-store";
import { useEffect } from "react";

const features = [
  { icon: FilePlus2, title: "Raise claims fast", text: "Capture vehicle, owner, incident and document details in one validated form." },
  { icon: ShieldCheck, title: "Tiered approvals", text: "Claims route through one, two or three approval levels based on claim amount." },
  { icon: ClipboardCheck, title: "Full audit trail", text: "Every approval and rejection is recorded with approver remarks and timestamps." },
];

export default function HomePage() {
  const { auth } = useMCS();
  const navigate = useNavigate();

  useEffect(() => {
    navigate("/login", { replace: true });
  }, []);

  const workspace = auth ? workspaceHome(auth.role) : "/user/dashboard";
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex h-[68px] max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <img src="/logo.webp" alt="" className="size-9 rounded-md object-cover" />
          <span className="text-sm font-semibold">MCS</span>
        </div>
        <div className="flex items-center gap-2">
          {auth ? (
            <Button asChild><Link to={workspace}>Open workspace</Link></Button>
          ) : (
            <>
              <Button asChild variant="ghost"><Link to="/login">Sign in</Link></Button>
              <Button asChild><Link to="/signup">Get started</Link></Button>
            </>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-20">
        <section className="page-enter max-w-3xl">
          <p className="text-xs font-semibold uppercase text-primary">Motor Claim System</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight sm:text-5xl">Motor claims and approvals, in one workspace.</h1>
          <p className="mt-5 max-w-2xl text-base text-muted-foreground">
            Manage motor insurance claims, supporting documents and multi-level approvals for Indian insurers.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to={auth ? workspace : "/signup"}>{auth ? "Open workspace" : "Create account"}</Link></Button>
            {!auth && <Button asChild size="lg" variant="outline"><Link to="/login">Sign in</Link></Button>}
          </div>
        </section>
        <section className="mt-16 grid gap-4 md:grid-cols-3">
          {features.map(({ icon: Icon, title, text }, index) => (
            <div key={title} className="page-enter rounded-md border border-border bg-card p-5 shadow-sm" style={{ animationDelay: `${index * 70}ms` }}>
              <span className="grid size-9 place-items-center rounded-md bg-accent text-accent-foreground"><Icon className="size-[18px]" /></span>
              <h2 className="mt-4 text-sm font-semibold">{title}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
