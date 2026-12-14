import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ComponentProps } from "react";

export const cn = (...inputs: Parameters<typeof clsx>) => twMerge(clsx(inputs));
export const buttonVariants = cva("btn", { variants: { variant: { default: "btn-primary", outline: "btn-outline", ghost: "btn-ghost" } }, defaultVariants:{variant:"default"} });
export function Button({className,variant,...props}:ComponentProps<"button">&VariantProps<typeof buttonVariants>) {
  return <button className={cn(buttonVariants({variant}),className)} {...props}/>;
}
