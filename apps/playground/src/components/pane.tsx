import { cn } from "cn";
import type { ComponentProps } from "react";

/** The rounded card that holds a text. */
export function Pane({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "min-h-0 min-w-0 overflow-hidden rounded-2xl border bg-card p-3 shadow-lg shadow-black/20 transition-colors focus-within:border-ring/50 md:p-4",
        className,
      )}
      {...props}
    />
  );
}
