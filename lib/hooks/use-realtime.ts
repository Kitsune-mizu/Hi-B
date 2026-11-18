"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface UseRealtimeOptions {
  enabled?: boolean;
}

export function useRealtimeOrders(options?: UseRealtimeOptions) {
  const { enabled = true } = options || {};

  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const supabaseRef = useRef(createClient());
  const isSubscribedRef = useRef(false);

  useEffect(() => {
    if (!enabled || isSubscribedRef.current) return;

    let mounted = true;

    const subscribeToOrders = async () => {
      try {
        setIsLoading(true);

        const supabase = supabaseRef.current;

        // Fetch initial data
        const { data, error: fetchError } = await supabase
          .from("orders")
          .select(`
            id,
            total_price,
            status,
            created_at,
            user_id,
            payment_method,
            order_number,
            cancel_reason,
            shipping_method,
            carrier,
            tracking_number,
            shipping_address,
            invoice_url,
            notes
          `)
          .order("created_at", { ascending: false })
          .limit(100);

        if (fetchError) throw fetchError;

        if (!mounted) return;

        setOrders(data || []);

        // Cleanup previous
        if (channelRef.current) {
          await supabase.removeChannel(channelRef.current);
          channelRef.current = null;
        }

        // Subscribe
        const channel = supabase
          .channel("orders-realtime")
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "orders",
            },
            (payload: any) => {
              if (!mounted) return;

              if (payload.eventType === "INSERT") {
                setOrders((prev) => [payload.new, ...prev]);
              }

              if (payload.eventType === "UPDATE") {
                setOrders((prev) =>
                  prev.map((order) =>
                    order.id === payload.new.id
                      ? payload.new
                      : order,
                  ),
                );
              }

              if (payload.eventType === "DELETE") {
                setOrders((prev) =>
                  prev.filter(
                    (order) => order.id !== payload.old.id,
                  ),
                );
              }
            },
          )
          .subscribe((status) => {
            if (!mounted) return;

            console.log(`[Realtime][Orders] ${status}`);

            if (status === "SUBSCRIBED") {
              console.log("[Realtime][Orders] Connected");
            }

            // jangan dianggap fatal
            if (status === "CHANNEL_ERROR") {
              console.warn(
                "[Realtime][Orders] Temporary reconnect",
              );
            }

            if (status === "TIMED_OUT") {
              console.warn("[Realtime][Orders] Timed out");
            }

            // normal saat navigation/unmount
            if (status === "CLOSED") {
              return;
            }
          });

        channelRef.current = channel;

        isSubscribedRef.current = true;
        setError(null);
      } catch (err) {
        const errorMsg =
          err instanceof Error
            ? err.message
            : JSON.stringify(err);

        setError(errorMsg);

        console.error(
          "[Realtime][Orders] Exception:",
          errorMsg,
        );
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    subscribeToOrders();

    return () => {
      mounted = false;
      isSubscribedRef.current = false;

      if (channelRef.current) {
        supabaseRef.current.removeChannel(
          channelRef.current,
        );

        channelRef.current = null;
      }
    };
  }, [enabled]);

  return { orders, isLoading, error };
}

export function useRealtimeOrderDetail(
  orderId: string,
  enabled = true,
) {
  const [order, setOrder] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const supabaseRef = useRef(createClient());
  const isSubscribedRef = useRef(false);

  useEffect(() => {
    if (
      !enabled ||
      !orderId ||
      isSubscribedRef.current
    ) {
      return;
    }

    let mounted = true;

    const subscribeToOrder = async () => {
      try {
        setIsLoading(true);

        const supabase = supabaseRef.current;

        // Fetch initial data
        const { data, error: fetchError } = await supabase
          .from("orders")
          .select(`
            *,
            order_items(
              id,
              quantity,
              price,
              products(name, slug, image_url)
            )
          `)
          .eq("id", orderId)
          .single();

        if (fetchError) throw fetchError;

        if (!mounted) return;

        setOrder(data);

        // Cleanup previous
        if (channelRef.current) {
          await supabase.removeChannel(channelRef.current);
          channelRef.current = null;
        }

        // Subscribe
        const channel = supabase
          .channel(`order-${orderId}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "orders",
              filter: `id=eq.${orderId}`,
            },
            (payload: any) => {
              if (!mounted) return;

              setOrder(payload.new);
            },
          )
          .subscribe((status) => {
            if (!mounted) return;

            console.log(
              `[Realtime][Order ${orderId}] ${status}`,
            );

            if (status === "SUBSCRIBED") {
              console.log(
                `[Realtime][Order ${orderId}] Connected`,
              );
            }

            if (status === "CHANNEL_ERROR") {
              console.warn(
                `[Realtime][Order ${orderId}] Temporary reconnect`,
              );
            }

            if (status === "TIMED_OUT") {
              console.warn(
                `[Realtime][Order ${orderId}] Timed out`,
              );
            }

            if (status === "CLOSED") {
              return;
            }
          });

        channelRef.current = channel;

        isSubscribedRef.current = true;
        setError(null);
      } catch (err) {
        const errorMsg =
          err instanceof Error
            ? err.message
            : JSON.stringify(err);

        setError(errorMsg);

        console.error(
          `[Realtime][Order ${orderId}] Exception:`,
          errorMsg,
        );
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    subscribeToOrder();

    return () => {
      mounted = false;
      isSubscribedRef.current = false;

      if (channelRef.current) {
        supabaseRef.current.removeChannel(
          channelRef.current,
        );

        channelRef.current = null;
      }
    };
  }, [orderId, enabled]);

  return { order, isLoading, error };
}

export function useRealtimeNotifications(
  userId: string | null,
  enabled = true,
) {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const supabaseRef = useRef(createClient());
  const isSubscribedRef = useRef(false);

  useEffect(() => {
    if (
      !enabled ||
      !userId ||
      isSubscribedRef.current
    ) {
      return;
    }

    let mounted = true;

    const subscribeToNotifications = async () => {
      try {
        const supabase = supabaseRef.current;

        // Fetch initial data
        const { data, error: fetchError } =
          await supabase
            .from("notifications")
            .select("*")
            .eq("user_id", userId)
            .order("created_at", {
              ascending: false,
            })
            .limit(50);

        if (fetchError) throw fetchError;

        if (!mounted) return;

        setNotifications(data || []);
        setUnreadCount(
          (data || []).filter(
            (notification: any) =>
              !notification.read_status,
          ).length,
        );

        // Cleanup previous
        if (channelRef.current) {
          await supabase.removeChannel(
            channelRef.current,
          );

          channelRef.current = null;
        }

        // Subscribe
        const channel = supabase
          .channel(`notifications-${userId}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "notifications",
              filter: `user_id=eq.${userId}`,
            },
            (payload: any) => {
              if (!mounted) return;

              setNotifications((prev) => [
                payload.new,
                ...prev,
              ]);

              if (!payload.new.read_status) {
                setUnreadCount((prev) => prev + 1);
              }
            },
          )
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "notifications",
              filter: `user_id=eq.${userId}`,
            },
            (payload: any) => {
              if (!mounted) return;

              setNotifications((prev) => {
                const exists = prev.some(
                  (notif) => notif.id === payload.new.id,
                );

                if (exists) {
                  return prev.map((notif) =>
                    notif.id === payload.new.id
                      ? payload.new
                      : notif,
                  );
                }

                return [payload.new, ...prev];
              });

              if (
                payload.old.read_status !==
                payload.new.read_status
              ) {
                setUnreadCount((prev) =>
                  payload.new.read_status
                    ? Math.max(0, prev - 1)
                    : prev + 1,
                );
              }
            },
          )
          .on(
            "postgres_changes",
            {
              event: "DELETE",
              schema: "public",
              table: "notifications",
              filter: `user_id=eq.${userId}`,
            },
            (payload: any) => {
              if (!mounted) return;

              setNotifications((prev) =>
                prev.filter(
                  (notif) =>
                    notif.id !== payload.old.id,
                ),
              );

              if (!payload.old.read_status) {
                setUnreadCount((prev) =>
                  Math.max(0, prev - 1),
                );
              }
            },
          )
          .subscribe((status) => {
            if (!mounted) return;

            console.log(
              `[Realtime][Notifications ${userId}] ${status}`,
            );

            if (status === "SUBSCRIBED") {
              console.log(
                `[Realtime][Notifications ${userId}] Connected`,
              );
            }

            // ini normal saat navigation/reconnect
            if (status === "CHANNEL_ERROR") {
              console.warn(
                `[Realtime][Notifications ${userId}] Temporary reconnect`,
              );
            }

            if (status === "TIMED_OUT") {
              console.warn(
                `[Realtime][Notifications ${userId}] Timed out`,
              );
            }

            // normal saat unmount/navigation
            if (status === "CLOSED") {
              return;
            }
          });

        channelRef.current = channel;

        isSubscribedRef.current = true;
      } catch (err) {
        const errorDetail =
          err instanceof Error
            ? {
                message: err.message,
                stack: err.stack,
              }
            : {
                message: "Unknown realtime error",
                value: err,
              };

        console.error(
          "[Realtime][Notifications] Exception:",
          errorDetail,
        );
      }
    };

    subscribeToNotifications();

    return () => {
      mounted = false;
      isSubscribedRef.current = false;

      if (channelRef.current) {
        supabaseRef.current.removeChannel(
          channelRef.current,
        );

        channelRef.current = null;
      }
    };
  }, [userId, enabled]);

  return { notifications, unreadCount };
}