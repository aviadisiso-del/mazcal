import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** מחבר מחרוזות מחלקות ומנקה התנגשויות של Tailwind. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
