import clsx from "clsx";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost";

const BUTTON: Record<Variant, string> = {
  primary: "bg-fg text-bg hover:opacity-85 border border-fg",
  secondary: "bg-bg text-fg border border-line hover:bg-subtle",
  ghost: "text-muted hover:text-fg hover:bg-subtle border border-transparent",
};

export function buttonClass(variant: Variant = "primary", size: "sm" | "md" = "md") {
  return clsx(
    "inline-flex items-center justify-center gap-2 rounded font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none",
    size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
    BUTTON[variant],
  );
}

export function Button({
  variant,
  size,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  return <button className={clsx(buttonClass(variant, size), className)} {...props} />;
}

const FIELD =
  "w-full rounded border border-line bg-bg px-3 text-sm text-fg placeholder:text-muted focus:border-fg focus:outline-none";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={clsx(FIELD, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={clsx(FIELD, "py-2", className)} {...props} />;
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={clsx(FIELD, "h-10", className)} {...props} />;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx("rounded-lg border border-line bg-bg", className)}>{children}</div>;
}

const TONE = {
  neutral: "bg-subtle text-muted border-line",
  success: "text-success border-success/30 bg-success/10",
  warn: "text-warn border-warn/30 bg-warn/10",
  accent: "text-accent border-accent/30 bg-accent/10",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONE; children: ReactNode }) {
  return (
    <span className={clsx("inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium", TONE[tone])}>
      {children}
    </span>
  );
}

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={clsx("mx-auto w-full max-w-5xl px-6", className)}>{children}</div>;
}
