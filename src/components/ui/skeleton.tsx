import { cn } from "@/lib/utils"

function Skeleton({
  className,
  shimmer = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { shimmer?: boolean }) {
  return (
    <div
      className={cn(
        shimmer ? "animate-shimmer" : "animate-pulse bg-primary/10",
        "rounded-md",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
