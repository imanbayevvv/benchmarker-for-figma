import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Class names: conditional ones joined, conflicting Tailwind classes resolved */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
