"use client";

import { useCallback, useEffect, useState } from "react";
import { audiowide } from "@/lib/fonts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, RefreshCw, ShieldCheck, RotateCcw } from "lucide-react";

interface CircuitBreakerItem {
  name: string;
  state: "CLOSED" | "OPEN" | "HALF_OPEN";
  failureCount: number;
  failureThreshold: number;
  lastError: string | null;
}

interface DeadLetterItem {
  id: string;
  job_type: string;
  idempotency_key: string;
  attempts: number;
  last_error: string;
  created_at: string;
}

interface PaymentTxItem {
  id: string;
  order_id: string;
  provider_session_id: string | null;
  status: string;
  amount_cents: number;
  currency: string;
  reconciled_at: string | null;
  created_at: string;
}

interface ResiliencePayload {
  stripeConfigured: boolean;
  circuitBreakers: CircuitBreakerItem[];
  queue: {
    available: boolean;
    pendingCount: number;
    deadLetterCount: number;
    unresolvedDlq: DeadLetterItem[];
  };
  transactionsAvailable: boolean;
  transactions: PaymentTxItem[];
}

export function ResilienceReconciliationPanel() {
  const [payload, setPayload] = useState<ResiliencePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/reconcile-payments");
      if (!res.ok) return;
      const data = await res.json();
      setPayload(data);
    } catch {
      // ignore transient poll error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void loadStatus();
    });
  }, [loadStatus]);

  const handleRunReconciliation = async () => {
    setRunning(true);
    try {
      const res = await fetch("/api/admin/reconcile-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reconcile" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reconciliation failed");
      const s = data.summary;
      toast.success(
        `Reconciled ${s.checked} sessions (${s.confirmed} confirmed, ${s.expired} expired, ${s.queuedForRetry} queued)`,
      );
      await loadStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reconcile payments");
    } finally {
      setRunning(false);
    }
  };

  const handleRequeueDlq = async (dlqId: string) => {
    try {
      const res = await fetch("/api/admin/reconcile-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "requeue_dlq", dlqId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to requeue job");
      toast.success("DLQ item re-queued for retry");
      await loadStatus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to requeue");
    }
  };

  return (
    <div className="rounded-[8px] border border-slate-200/90 bg-white/95 p-5 shadow-2xs space-y-5 relative overflow-hidden">
      <span className="absolute top-0 left-0 h-[3px] w-24 bg-[#E10600]" />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-[0.22em] text-slate-400 uppercase">
            INTEGRATION RESILIENCE // 決済整合性 &amp; DLQ
          </p>
          <h3 className="text-sm font-black text-slate-950 uppercase tracking-wider flex items-center gap-2 mt-0.5">
            <ShieldCheck className="h-4 w-4 text-[#E10600]" />
            Payment Reconciliation, Circuit Breaker &amp; DLQ
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadStatus()}
            disabled={loading}
            className="h-8 rounded-full border-slate-200 font-mono text-[10px] font-bold uppercase inline-flex items-center justify-center"
          >
            <RefreshCw className={`h-3 w-3 shrink-0 origin-center ${loading ? "animate-spin" : ""}`} />
            <span className="leading-none">REFRESH</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void handleRunReconciliation()}
            disabled={running}
            className="h-8 rounded-full bg-slate-950 hover:bg-slate-900 text-white font-mono text-[10px] font-bold uppercase tracking-wider inline-flex items-center justify-center"
          >
            {running ? <Loader2 className="h-3 w-3 animate-spin shrink-0 origin-center" /> : null}
            <span className="leading-none">RUN RECONCILIATION</span>
          </Button>
        </div>
      </div>

      {payload && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-[8px] border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Stripe Circuit Breaker (30s Timeout)
            </p>
            <div className="mt-2 flex items-center justify-between">
              <span className={`${audiowide.className} text-sm text-slate-950`}>
                {payload.circuitBreakers.find((b) => b.name === "stripe")?.state || "CLOSED"}
              </span>
              <Badge
                variant="outline"
                className="font-mono text-[10px] uppercase bg-white"
              >
                {payload.stripeConfigured ? "STRIPE KEY SET" : "STANDBY"}
              </Badge>
            </div>
          </div>

          <div className="rounded-[8px] border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Durable Job Queue
            </p>
            <div className="mt-2 flex items-center justify-between">
              <span className={`${audiowide.className} text-sm text-slate-950`}>
                {payload.queue.pendingCount} PENDING
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                {payload.queue.available ? "ACTIVE" : "MIGRATION PENDING"}
              </span>
            </div>
          </div>

          <div className="rounded-[8px] border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Dead Letter Queue (DLQ)
            </p>
            <div className="mt-2 flex items-center justify-between">
              <span
                className={`${audiowide.className} text-sm ${
                  payload.queue.deadLetterCount > 0 ? "text-[#E10600]" : "text-emerald-700"
                }`}
              >
                {payload.queue.deadLetterCount} UNRESOLVED
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                EXPONENTIAL BACKOFF
              </span>
            </div>
          </div>
        </div>
      )}

      {payload?.queue.unresolvedDlq && payload.queue.unresolvedDlq.length > 0 && (
        <div className="space-y-2">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E10600]">
            Unresolved Dead Letter Jobs
          </p>
          <div className="space-y-2">
            {payload.queue.unresolvedDlq.map((dlq) => (
              <div
                key={dlq.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-red-200 bg-red-50/50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-mono font-bold text-slate-900">
                    {dlq.job_type} ({dlq.attempts} attempts)
                  </p>
                  <p className="font-mono text-[11px] text-red-700 truncate max-w-xl">
                    {dlq.last_error}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleRequeueDlq(dlq.id)}
                  className="h-7 rounded-full border-red-300 text-[#E10600] hover:bg-[#E10600] hover:text-white font-mono text-[10px] font-bold uppercase"
                >
                  <RotateCcw className="h-3 w-3 shrink-0 origin-center" />
                  REQUEUE
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {payload?.transactions && payload.transactions.length > 0 && (
        <div className="overflow-x-auto border border-slate-200/80 rounded-[6px]">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200/80 font-mono text-[10px] uppercase text-slate-500">
              <tr>
                <th className="py-2 px-3">Order ID</th>
                <th className="py-2 px-3">Session</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3 text-right">Amount</th>
                <th className="py-2 px-3">Last Reconciled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payload.transactions.slice(0, 8).map((tx) => (
                <tr key={tx.id}>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                    {tx.order_id.slice(0, 8)}...
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-500 truncate max-w-[180px]">
                    {tx.provider_session_id || "—"}
                  </td>
                  <td className="py-2 px-3">
                    <Badge variant="outline" className="font-mono text-[9px] uppercase">
                      {tx.status}
                    </Badge>
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold">
                    ${(tx.amount_cents / 100).toFixed(2)}
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-500">
                    {tx.reconciled_at ? new Date(tx.reconciled_at).toLocaleString() : "Pending"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
