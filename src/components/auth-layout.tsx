import type { ReactNode } from "react";
import { Link } from "react-router";

export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="page-enter w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-3" aria-label="MCS home">
          <img src="/logo.webp" alt="" className="size-10 rounded-md object-cover" />
          <span className="text-left">
            <span className="block text-sm font-semibold">MCS</span>
            <span className="block text-[11px] text-muted-foreground">Motor Claim System</span>
          </span>
        </Link>
        <div className="rounded-md border border-border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-5 text-center text-sm text-muted-foreground">{footer}</p>
      </div>
    </div>
  );
}
