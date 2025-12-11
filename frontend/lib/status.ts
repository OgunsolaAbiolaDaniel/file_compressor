export type StatusTone = "idle" | "loading" | "success" | "error";

export type Status = {
  message: string;
  tone: StatusTone;
};

const toneClasses: Record<StatusTone, string> = {
  idle: "border-slate-200 bg-slate-50 text-slate-500",
  loading: "border-amber-200 bg-amber-50 text-amber-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  error: "border-rose-200 bg-rose-50 text-rose-700",
};

export const createStatus = (message: string): Status => ({
  message,
  tone: "idle",
});

export const statusBoxClass = (tone: StatusTone): string =>
  `rounded-2xl border px-3 py-2 text-sm font-semibold ${toneClasses[tone]}`;
