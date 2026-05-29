import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, Mail, Phone, MapPin, Calendar, ShoppingBag, User } from "lucide-react";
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
      city,
      state,
      province,
      district,
      subdistrict,
      street,
      postal_code,
      country,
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
    pending: "bg-amber-100 text-amber-700 hover:bg-amber-100 border-amber-200",
    processing: "bg-blue-100 text-blue-700 hover:bg-blue-100 border-blue-200",
    confirmed: "bg-indigo-100 text-indigo-700 hover:bg-indigo-100 border-indigo-200",
    preparing: "bg-purple-100 text-purple-700 hover:bg-purple-100 border-purple-200",
    shipped: "bg-cyan-100 text-cyan-700 hover:bg-cyan-100 border-cyan-200",
    delivered: "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-emerald-200",
    cancelled: "bg-rose-100 text-rose-700 hover:bg-rose-100 border-rose-200",
    canceled_request: "bg-orange-100 text-orange-700 hover:bg-orange-100 border-orange-200",
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto select-none">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/admin/customers">
          {/* PEMBARUAN: Menyelaraskan back button dengan style bulat halaman produk */}
          <Button 
            variant="outline" 
            size="icon" 
            className="rounded-full shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="font-heading text-2xl font-bold flex items-center uppercase tracking-tight text-slate-900 leading-none">
            <span className="text-red-600 mr-2 select-none normal-case">|</span>
            {customer.name ? `${customer.name.toUpperCase()} PROFILE` : "CUSTOMER PROFILE"} 
            <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> 
            <span className="normal-case font-bold text-slate-500 text-xl">顧客詳細</span>
          </h1>
          <p className="text-[10px] font-mono font-medium text-slate-400 mt-1.5 pl-4">USER ID: {customer.id.toUpperCase()}</p>
        </div>
      </div>

      {/* Customer Info Cards Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Information */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <User className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> PERSONAL INFORMATION <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">個人基本情報</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-slate-50 border border-slate-100 rounded-xl shrink-0">
                <Mail className="h-4 w-4 text-slate-400" />
              </div>
              <div>
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Email Address</p>
                <p className="text-xs font-semibold text-slate-800">{customer.email || "—"}</p>
              </div>
            </div>
            {customer.phone && (
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-50 border border-slate-100 rounded-xl shrink-0">
                  <Phone className="h-4 w-4 text-slate-400" />
                </div>
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Phone Number</p>
                  <p className="text-xs font-bold font-mono text-slate-800">{customer.phone}</p>
                </div>
              </div>
            )}
            {customer.address && (
              <div className="flex items-start gap-3">
                <div className="p-2 bg-slate-50 border border-slate-100 rounded-xl shrink-0 mt-0.5">
                  <MapPin className="h-4 w-4 text-slate-400" />
                </div>
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Shipping Address</p>
                  <p className="text-xs font-semibold text-slate-600 leading-relaxed normal-case">{customer.address}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Account Details */}
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <ShoppingBag className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> ACCOUNT DETAILS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">アカウントステータス</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <div className="flex items-center justify-between border-b border-slate-50 pb-2.5">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">System Role</span>
              <Badge 
                variant={customer.role === "admin" ? "default" : "secondary"}
                className={`text-[9px] font-black uppercase tracking-wider rounded shadow-none border-0 ${
                  customer.role === "admin" ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {customer.role}
              </Badge>
            </div>
            <div className="flex items-center justify-between border-b border-slate-50 pb-2.5">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Member Since</span>
              <div className="flex items-center gap-1.5 text-slate-700 text-xs font-bold uppercase tracking-wide">
                <Calendar className="h-4 w-4 text-slate-400" />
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
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Orders placed</span>
              <span className="text-2xl font-black text-slate-900 font-mono">
                {orders?.length || 0}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Orders History Table */}
      {orders && orders.length > 0 && (
        <Card className="shadow-sm border-slate-200/60 rounded-2xl overflow-hidden bg-white">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-3">
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              ORDER HISTORY <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">注文履歴履歴</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/60 border-b border-slate-100">
                  <TableRow className="hover:bg-transparent border-none">
                    <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Order ID</TableHead>
                    <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Date</TableHead>
                    <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Total Amount</TableHead>
                    <TableHead className="font-bold text-[10px] uppercase tracking-wider text-slate-400 h-11">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order: any) => (
                    <TableRow key={order.id} className="border-b border-slate-50 hover:bg-slate-50/40 transition-colors">
                      <TableCell className="font-mono text-xs font-bold text-slate-800 py-3.5">
                        #{order.id.slice(0, 8).toUpperCase()}...
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                        {new Date(order.created_at).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="font-bold font-mono text-xs text-slate-800">
                        {formatPrice(order.total_price || order.total_amount || 0)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`text-[9px] font-black uppercase tracking-wider rounded px-1.5 py-0.5 border shadow-none select-none ${statusColors[order.status] || "bg-slate-100"}`}
                        >
                          {order.status.replace("_", " ")}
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