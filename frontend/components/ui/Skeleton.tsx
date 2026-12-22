export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`bg-raised rounded-sm ${className}`} />;
}
