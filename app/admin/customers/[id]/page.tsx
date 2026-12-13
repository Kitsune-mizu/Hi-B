import { createClient } from "@/lib/supabase/server";
import { requireLinkedAdminPageAccess } from "@/lib/account/admin-account-mode";
import { redirect } from "next/navigation";
import { audiowide } from "@/lib/fonts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HankoStamp } from "@/components/ui/neo-tokyo-accents";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Calendar,
  ShoppingBag,
  User,
  History,
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPrice } from "@/lib/format";


export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireLinkedAdminPageAccess();
  const { id } = await params;
  const supabase = await createClient();

  const { data: customer } = await supabase
    .from("users")
    .select(`
      id,
      name,
      email,
      phone,
      address,
      avatar_url,
      role,
      created_at,
      updated_at
    `)
    .eq("id", id)
    .single();

  if (!customer) {
    redirect("/admin/customers");
  }

  const { data: orders } = await supabase
    .from("orders")
    .select(`
      id,
      order_number,
      total_price,
      status,
      created_at
    `)
    .eq("user_id", id)
    .order("created_at", { ascending: false });

  const statusColors: Record<string, string> = {
    pending: "bg-[#FFE600]/25 text-amber-800 border-amber-400/60",
    processing: "bg-orange-50 text-orange-700 border-orange-300",
    confirmed: "bg-blue-50 text-blue-700 border-blue-300",
    preparing: "bg-purple-50 text-purple-700 border-purple-300",
    shipped: "bg-cyan-50 text-cyan-700 border-cyan-300",
    delivered: "bg-emerald-50 text-emerald-700 border-emerald-300",
    cancelled: "bg-red-50 text-[#E10600] border-red-300",
    canceled_request: "bg-slate-100 text-slate-800 border-slate-400",
  };

  const statusJapanese: Record<string, string> = {
    pending: "\u4fdd\u7559\u4e2d",
    processing: "\u51e6\u7406\u4e2d",
    confirmed: "\u78ba\u8a8d\u6e08",
    preparing: "\u3054\u6e96\u5099\u4e2d",
    shipped: "\u767a\u9001\u6e08\u307f",
    delivered: "\u914d\u9054\u5b8c\u4e86",
    cancelled: "\u30ad\u30e3\u30f3\u30bb\u30eb",
    canceled_request: "\u30ad\u30e3\u30f3\u30bb\u30eb\u8981\u6c42",
  };

  return (
    <div className="space-y-6 p-6 lg:p-8 select-none relative">
      {/* Architectural Corner Framing Ticks */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 h-3 w-3 border-t border-l border-[#E10600]/80"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-3 right-3 h-3 w-3 border-t border-r border-slate-400/70"
      />

      {/* Endfield Profile Header Banner */}
      <section className="relative overflow-hidden rounded-[8px] border border-slate-200/90 bg-white/95 p-6 shadow-2xs">
        <span className="absolute -top-[0.5px] left-0 h-[3px] w-24 bg-[#E10600]" />
        <span className="absolute top-2.5 left-3 font-mono text-[10px] font-bold text-[#E10600]">+</span>
        <span className="absolute bottom-2 right-3 font-mono text-[10px] font-bold text-slate-400">+</span>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <Link href="/admin/customers">
              <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 rounded-[8px] border-slate-300 bg-white text-slate-700 hover:bg-slate-950 hover:text-white hover:border-slate-950 transition-all shadow-none shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>

            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="h-0.5 w-8 bg-[#E10600]" />
                <span className="font-mono text-[10px] font-bold tracking-[0.25em] text-slate-400 uppercase">
                  DOSSIER // OPERATOR FILE
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className={`${audiowide.className} rounded-[4px] bg-[#FFE600] px-2.5 py-1 text-xs tracking-[0.2em] text-black leading-none`}>
                  ID
                </span>
                <h1 className="font-heading text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950 flex items-center leading-none">
                  {customer.name ? `${customer.name.toUpperCase()} PROFILE` : "CUSTOMER PROFILE"}
                  <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
                  <span className="normal-case font-bold text-slate-600 text-xl sm:text-2xl">顧客詳細</span>
                </h1>
              </div>
              <p className="text-[11px] font-mono text-slate-500 uppercase tracking-[0.18em] mt-2">
                UUID // {customer.id.toUpperCase()}
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-4 pr-2">
            <HankoStamp
              topChar="認証"
              bottomChar="顧客"
              subLabel="FILE.04"
              className="-rotate-3 bg-white/95"
            />
          </div>
        </div>
      </section>

      {/* Customer Info Cards Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Information */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}>
                BIO
              </span>
              <User className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              PERSONAL INFORMATION <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">個人基本情報</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 px-5 pb-6">
            <div className="flex items-center gap-3.5">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-[6px] shrink-0">
                <Mail className="h-4 w-4 text-[#E10600]" />
              </div>
              <div>
                <p className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                  EMAIL ADDRESS
                </p>
                <p className="font-mono text-xs font-bold text-slate-900 mt-0.5">
                  {customer.email || "\u2014"}
                </p>
              </div>
            </div>
            {customer.phone && (
              <div className="flex items-center gap-3.5">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-[6px] shrink-0">
                  <Phone className="h-4 w-4 text-[#E10600]" />
                </div>
                <div>
                  <p className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                    PHONE NUMBER
                  </p>
                  <p className="text-xs font-bold font-mono text-slate-900 mt-0.5">
                    {customer.phone}
                  </p>
                </div>
              </div>
            )}
            {customer.address && (
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-[6px] shrink-0 mt-0.5">
                  <MapPin className="h-4 w-4 text-[#E10600]" />
                </div>
                <div>
                  <p className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                    SHIPPING ADDRESS
                  </p>
                  <p className="text-xs font-semibold text-slate-700 leading-relaxed normal-case mt-0.5">
                    {customer.address}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Account Details */}
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}>
                ACC
              </span>
              <ShoppingBag className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ACCOUNT DETAILS <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">アカウントステータス</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 px-5 pb-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                SYSTEM ROLE
              </span>
              <Badge
                variant={customer.role === "admin" ? "default" : "secondary"}
                className={`font-mono text-[9px] font-black uppercase tracking-wider rounded-[4px] px-2 py-0.5 shadow-none border ${
                  customer.role === "admin"
                    ? "bg-slate-950 text-[#FFE600] border-slate-950"
                    : "bg-slate-100 text-slate-800 border-slate-300"
                }`}
              >
                {customer.role}
              </Badge>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                MEMBER SINCE
              </span>
              <div className="flex items-center gap-1.5 text-slate-800 font-mono text-xs font-bold uppercase tracking-wider">
                <Calendar className="h-3.5 w-3.5 text-[#E10600]" />
                <span>
                  {new Date(customer.created_at).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-[0.18em]">
                TOTAL ORDERS PLACED
              </span>
              <span className="text-2xl font-black text-slate-950 font-mono">
                {String(orders?.length || 0).padStart(2, "0")}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Orders History Table */}
      {orders && orders.length > 0 && (
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-20 bg-[#E10600]" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3 pt-4 px-5">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2.5`}>
                LOG
              </span>
              <History className="h-4 w-4 text-[#E10600] mr-2 shrink-0" />
              ORDER HISTORY <span className="text-[#E10600] mx-2 font-bold normal-case">/</span>
              <span className="normal-case font-bold text-slate-500">注文履歴</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/80 border-b border-slate-200/80">
                  <TableRow className="hover:bg-transparent border-none">
                    <TableHead className="font-mono font-bold text-[10px] uppercase tracking-[0.18em] text-slate-500 h-11 pl-5">
                      Order ID
                    </TableHead>
                    <TableHead className="font-mono font-bold text-[10px] uppercase tracking-[0.18em] text-slate-500 h-11">
                      Date
                    </TableHead>
                    <TableHead className="font-mono font-bold text-[10px] uppercase tracking-[0.18em] text-slate-500 h-11">
                      Total Amount
                    </TableHead>
                    <TableHead className="font-mono font-bold text-[10px] uppercase tracking-[0.18em] text-slate-500 h-11 pr-5">
                      Status
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order: any) => (
                    <TableRow
                      key={order.id}
                      className="border-b border-slate-100 hover:bg-slate-50/90 transition-colors group relative"
                    >
                      <TableCell className="font-mono text-xs font-bold text-slate-950 py-3.5 pl-5 relative">
                        <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#E10600] opacity-0 group-hover:opacity-100 transition-opacity" />
                        <div className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 bg-[#E10600]/80 shrink-0" />
                          <span>
                            {order.order_number || `#${order.id.slice(0, 8).toUpperCase()}`}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        {new Date(order.created_at).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="font-black font-mono text-xs text-slate-950">
                        {formatPrice(order.total_price || order.total_amount || 0)}
                      </TableCell>
                      <TableCell className="pr-5">
                        <Badge
                          variant="outline"
                          className={`font-mono text-[9px] font-black uppercase tracking-wider rounded-[4px] px-2 py-0.5 border shadow-none select-none inline-flex items-center ${
                            statusColors[order.status] || "bg-slate-100"
                          }`}
                        >
                          <span>{order.status.replace("_", " ")}</span>
                          {statusJapanese[order.status] && (
                            <span className="ml-1.5 opacity-70 font-sans font-bold normal-case border-l pl-1.5 border-current">
                              {statusJapanese[order.status]}
                            </span>
                          )}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
