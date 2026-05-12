import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
}

export function formatCurrency(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return `₹${formatNumber(n)}`;
}

// Scheme `funds` values are stored in lakh of rupees (MGNREGA `Total_Exp`
// convention). Everything user-facing goes through this helper so the unit is
// applied once, consistently.
export function formatFundsLakh(lakh: number | null | undefined): string {
  if (lakh === null || lakh === undefined || Number.isNaN(lakh)) return "—";
  if (lakh >= 100) return `₹${formatNumber(lakh / 100, 2)} Cr`;
  return `₹${formatNumber(lakh, 2)} L`;
}

export function bandColor(band: string | null | undefined): string {
  switch (band) {
    case "Critical":
      return "#dc2626";
    case "High":
      return "#ea580c";
    case "Moderate":
      return "#ca8a04";
    case "Low":
      return "#16a34a";
    default:
      return "#6b7280";
  }
}
