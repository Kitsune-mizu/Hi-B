import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";import type { Product } from "./types";

/**
 * Merge Tailwind CSS classes with proper override handling
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format currency with proper symbol and precision
 */
export function formatCurrency(amount: number, currency: string = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Check if item is out of stock
 */
export function isOutOfStock(product: Product): boolean {
  return product.stock <= 0;
}
