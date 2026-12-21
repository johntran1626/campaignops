import type { ReactNode } from "react";

export function Panel({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`border-line bg-surface rounded-md border ${className}`}>
      <header className="border-line flex min-h-12 items-center justify-between gap-2 border-b px-4 py-2">
        <h2 className="text-fg text-sm font-medium">{title}</h2>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Notice({
  tone,
  title,
  children,
}: {
  tone: "block" | "neutral";
  title: string;
  children?: ReactNode;
}) {
  const border = tone === "block" ? "border-block/40" : "border-line";
  return (
    <div
      role={tone === "block" ? "alert" : "status"}
      className={`rounded-md border ${border} bg-surface p-4`}
    >
      <p className={`text-sm font-medium ${tone === "block" ? "text-block" : "text-fg"}`}>
        {title}
      </p>
      {children ? <div className="text-fg-muted mt-1 text-sm">{children}</div> : null}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`bg-raised rounded-sm ${className}`} />;
}
