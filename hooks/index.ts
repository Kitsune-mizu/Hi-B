/**
 * Hooks Index
 * Central export point for all custom React hooks used throughout the application
 */

// Authentication and Session
export { useAuth, useAuthUser } from "@/contexts/auth-context";
export { useSessionSync } from "@/hooks/use-session-sync";
export { useEmailVerification } from "@/hooks/use-email-verification";

// Cart Management
export { useCartActions } from "@/hooks/use-cart-actions";

// Wishlist Management
export { useWishlistActions } from "@/hooks/use-wishlist-actions";

// Utilities
export { useToast } from "@/hooks/use-toast";
export { useIsMobile } from "@/hooks/use-mobile";

// New System Hooks
export { useAsyncOperation } from "@/hooks/use-async-operation";
export { useDebounce, useDebouncedCallback } from "@/hooks/use-debounce";
export { useLocalStorage } from "@/hooks/use-local-storage";
