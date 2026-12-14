import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium border",
  {
    variants: {
      variant: {
        default: "bg-blue-500/15 text-blue-300 light:text-blue-700 border-blue-500/30",
        secondary: "surface-muted text-[var(--text-secondary)]",
        success: "bg-emerald-500/15 text-emerald-300 light:text-emerald-700 border-emerald-500/30",
        warning: "bg-amber-500/15 text-amber-300 light:text-amber-800 border-amber-500/30",
        danger: "bg-rose-500/15 text-rose-300 light:text-rose-700 border-rose-500/30",
        violet: "bg-cyan-500/15 text-cyan-300 light:text-cyan-800 border-cyan-500/30",
        amber: "bg-amber-500/15 text-amber-300 light:text-amber-800 border-amber-500/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
