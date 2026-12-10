"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SafeImage } from "@/components/ui/safe-image";
import Link from "next/link";
import { audiowide } from "@/lib/fonts";
import { m } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, ArrowLeft, ShoppingCart, Plus, X, Image as ImageIcon, Tags, DollarSign, Package, Upload } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import type { Product } from "@/lib/types";
import { PRODUCT_BRANDS } from "@/lib/constants";
import { productFormSchema, type ProductFormValues } from "@/lib/validations";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
const categories = ["Backpacks", "Tents", "Sleeping Bags", "Footwear", "Clothing", "Accessories", "Climbing", "Navigation"];
const brands = PRODUCT_BRANDS;

interface ProductEditFormProps {
  product?: Product & { discount_price?: number | null };
  mode: "create" | "edit";
  productId?: string;
}

export function ProductEditForm({ product, mode, productId }: ProductEditFormProps) {
  const router = useRouter();
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const fileInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const initialPaymentMethods = (
    product?.payment_methods && product.payment_methods.length > 0
      ? product.payment_methods.filter((m): m is "card" | "cod" => m === "card" || m === "cod")
      : ["card", "cod"]
  ) as Array<"card" | "cod">;

  const { register, handleSubmit, watch, setValue, formState: { isSubmitting, errors } } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: product?.name || "",
      slug: product?.slug || "",
      description: product?.description || "",
      category: product?.category || "",
      brand: product?.brand || "",
      price: product?.price?.toString() || "",
      discount_price: product?.discount_price?.toString() || "",
      stock: product?.stock?.toString() || "",
      image_urls: product?.image_urls && product.image_urls.length > 0 ? product.image_urls : product?.image_url ? [product.image_url] : [""],
      tags: product?.tags?.join(", ") || "",
      tax_rate: product?.tax_rate?.toString() || "0",
      payment_methods: initialPaymentMethods,
    },
  });

  const formData = watch();

  const handleImageUrlChange = (index: number, value: string) => {
    const next = [...formData.image_urls];
    next[index] = value;
    setValue("image_urls", next, { shouldDirty: true });
  };

  const handleImageFileUpload = async (index: number, file: File | undefined) => {
    if (!file) return;
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Format gambar tidak didukung. Gunakan JPG, PNG, WebP, atau AVIF.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran gambar maksimal 5MB.");
      return;
    }
    setUploadingIndex(index);
    try {
      const payload = new FormData();
      payload.append("file", file);
      const response = await fetch("/api/admin/products/upload", { method: "POST", body: payload });
      const data = await response.json();
      if (!response.ok || !data?.url) throw new Error(data?.error || "Gagal mengunggah gambar");
      handleImageUrlChange(index, data.url);
      setCurrentImageIndex(index);
      toast.success("Gambar berhasil diunggah ke Supabase Storage");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengunggah gambar");
    } finally {
      setUploadingIndex(null);
      if (fileInputRefs.current[index]) fileInputRefs.current[index]!.value = "";
    }
  };

  const addImageUrl = () => setValue("image_urls", [...formData.image_urls, ""], { shouldDirty: true });
  const removeImageUrl = (index: number) => {
    if (formData.image_urls.length <= 1) return;
    setValue("image_urls", formData.image_urls.filter((_, i) => i !== index), { shouldDirty: true });
  };

  const handlePaymentMethodToggle = (method: "card" | "cod") => {
    const current = formData.payment_methods || [];
    const next = current.includes(method) ? current.filter((m) => m !== method) : [...current, method];
    setValue("payment_methods", next, { shouldValidate: true, shouldDirty: true });
  };

  const onValidSubmit = async (values: ProductFormValues) => {
    try {
      const validImageUrls = values.image_urls.filter((url) => typeof url === "string" && url.trim() !== "");
      const payload = {
        name: values.name,
        slug: values.slug,
        description: values.description,
        category: values.category,
        brand: values.brand,
        price: parseFloat(values.price),
        discount_price: values.discount_price ? parseFloat(values.discount_price) : null,
        stock: parseInt(values.stock, 10),
        image_url: validImageUrls.length > 0 ? validImageUrls[0] : null,
        image_urls: validImageUrls.length > 0 ? validImageUrls : null,
        tags: values.tags.split(",").map((t) => t.trim()).filter(Boolean),
        tax_rate: values.tax_rate ? parseFloat(values.tax_rate) : 0,
        payment_methods: values.payment_methods,
      };
      const response = await fetch(mode === "create" ? "/api/admin/products" : `/api/admin/products/${productId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("Failed to save product");
      toast.success(mode === "create" ? "Product created successfully" : "Product updated successfully");
      router.push("/admin/products");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    }
  };

  const price = parseFloat(formData.price) || 0;
  const discountPrice = parseFloat(formData.discount_price) || 0;
  const activePrice = discountPrice > 0 ? discountPrice : price;
  const tax = activePrice * ((parseFloat(formData.tax_rate) || 0) / 100);
  const totalPrice = activePrice + tax;
  const matchedCategory = formData.category ? categories.find((c) => c.toLowerCase() === formData.category.toLowerCase()) || formData.category : undefined;
  const matchedBrand = formData.brand ? brands.find((b) => b.toLowerCase() === formData.brand.toLowerCase()) || formData.brand : undefined;

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start max-w-7xl mx-auto"
    >
      {/* LEFT SIDE - FORM */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-6">
        <div className="flex items-center gap-4 p-5 rounded-[8px] bg-white/95 border border-slate-200/90 relative overflow-hidden">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-red-600" />
          <Link href="/admin/products">
            <Button variant="outline" size="icon" className="rounded-full border-slate-300 hover:bg-slate-950 hover:text-white shadow-none">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <span className={`${audiowide.className} rounded-[4px] bg-[#FFE600] text-black text-[10px] px-2 py-0.5`}>
                {mode === "create" ? "NEW" : "MOD"}
              </span>
              <h1 className="font-heading text-xl sm:text-2xl font-black flex items-center uppercase tracking-tight text-slate-950 leading-none">
                {mode === "create" ? (
                  <>ADD PRODUCT <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500 text-lg">商品追加</span></>
                ) : (
                  <>EDIT PRODUCT <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500 text-lg">商品編集</span></>
                )}
              </h1>
            </div>
            <p className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-1.5">
              {mode === "create" ? "SPEC.REG // NEW CATALOG ENTRY" : "SPEC.MOD // UPDATE UNIT PARAMETERS"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onValidSubmit)} className="space-y-6">
          {/* Card 1 */}
          <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
            <span className="absolute top-0 left-0 h-[2.5px] w-12 bg-red-600" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3">
              <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
                <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2`}>01</span>
                <Package className="h-4 w-4 text-red-600 mr-1.5 shrink-0" /> BASIC INFORMATION <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">基本情報</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name" className="font-mono text-xs font-bold uppercase tracking-wider">Product Name <span className="text-red-600">*</span></Label>
                <Input
                  id="name"
                  {...register("name", {
                    onChange: (e) => {
                      const generatedSlug = e.target.value.toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
                      setValue("slug", generatedSlug, { shouldValidate: true });
                    },
                  })}
                  placeholder="e.g., Alpine Hiking Backpack"
                  className="bg-slate-50/50 rounded-[8px] border-slate-200 focus-visible:border-red-600 focus-visible:ring-0"
                />
                {errors.name && <p className="text-xs font-mono text-red-600">{errors.name.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="slug" className="font-mono text-xs font-bold uppercase tracking-wider">Slug (Auto-generated)</Label>
                <Input id="slug" {...register("slug")} placeholder="alpine-hiking-backpack" disabled className="bg-slate-100 text-slate-500 font-mono text-xs rounded-[8px]" />
                {errors.slug && <p className="text-xs font-mono text-red-600">{errors.slug.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="font-mono text-xs font-bold uppercase tracking-wider">Description <span className="text-red-600">*</span></Label>
                <Textarea id="description" {...register("description")} placeholder="Write a compelling product description..." rows={4} className="bg-slate-50/50 resize-none rounded-[8px] border-slate-200 focus-visible:border-red-600 focus-visible:ring-0" />
                {errors.description && <p className="text-xs font-mono text-red-600">{errors.description.message}</p>}
              </div>
            </CardContent>
          </Card>

          {/* Card 2 */}
          <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
            <span className="absolute top-0 left-0 h-[2.5px] w-12 bg-red-600" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3">
              <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
                <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2`}>02</span>
                <Tags className="h-4 w-4 text-red-600 mr-1.5 shrink-0" /> ORGANIZATION <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">分類設定</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label className="font-mono text-xs font-bold uppercase tracking-wider">Category <span className="text-red-600">*</span></Label>
                  <Select value={matchedCategory} onValueChange={(value) => setValue("category", value, { shouldValidate: true })}>
                    <SelectTrigger className="bg-slate-50/50 rounded-[8px] border-slate-200"><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent className="rounded-[8px] border-slate-200 bg-white shadow-xl shadow-slate-900/5 p-1">{categories.map((cat) => (<SelectItem key={cat} value={cat} className="rounded-[6px]">{cat}</SelectItem>))}</SelectContent>
                  </Select>
                  {errors.category && <p className="text-xs font-mono text-red-600">{errors.category.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label className="font-mono text-xs font-bold uppercase tracking-wider">Brand <span className="text-red-600">*</span></Label>
                  <Select value={matchedBrand} onValueChange={(value) => setValue("brand", value, { shouldValidate: true })}>
                    <SelectTrigger className="bg-slate-50/50 rounded-[8px] border-slate-200"><SelectValue placeholder="Select brand" /></SelectTrigger>
                    <SelectContent className="rounded-[8px] border-slate-200 bg-white shadow-xl shadow-slate-900/5 p-1">{brands.map((brand) => (<SelectItem key={brand} value={brand} className="rounded-[6px]">{brand}</SelectItem>))}</SelectContent>
                  </Select>
                  {errors.brand && <p className="text-xs font-mono text-red-600">{errors.brand.message}</p>}
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="tags" className="font-mono text-xs font-bold uppercase tracking-wider">Tags</Label>
                  <Input id="tags" {...register("tags")} placeholder="e.g., outdoor, hiking, premium (comma separated)" className="bg-slate-50/50 rounded-[8px] border-slate-200" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 3 */}
          <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
            <span className="absolute top-0 left-0 h-[2.5px] w-12 bg-red-600" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3">
              <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
                <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2`}>03</span>
                <DollarSign className="h-4 w-4 text-red-600 mr-1.5 shrink-0" /> PRICING &amp; INVENTORY <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">価格と在庫</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="price" className="font-mono text-xs font-bold uppercase tracking-wider">Regular Price (USD) <span className="text-red-600">*</span></Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex w-8 items-center justify-center font-mono text-sm text-slate-500">$</span>
                    <Input id="price" type="number" step="0.01" min="0" {...register("price")} placeholder="0.00" className="pl-8 font-mono bg-slate-50/50 rounded-[8px] border-slate-200" />
                  </div>
                  {errors.price && <p className="text-xs font-mono text-red-600">{errors.price.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="discount_price" className="font-mono text-xs font-bold uppercase tracking-wider">Sale Price (USD)</Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex w-8 items-center justify-center font-mono text-sm text-slate-500">$</span>
                    <Input id="discount_price" type="number" step="0.01" min="0" {...register("discount_price")} placeholder="0.00" className="pl-8 font-mono bg-slate-50/50 rounded-[8px] border-slate-200" />
                  </div>
                  {errors.discount_price && <p className="text-xs font-mono text-red-600">{errors.discount_price.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="stock" className="font-mono text-xs font-bold uppercase tracking-wider">Stock Quantity <span className="text-red-600">*</span></Label>
                  <Input id="stock" type="number" min="0" {...register("stock")} placeholder="0" className="font-mono bg-slate-50/50 rounded-[8px] border-slate-200" />
                  {errors.stock && <p className="text-xs font-mono text-red-600">{errors.stock.message}</p>}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 4 */}
          <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
            <span className="absolute top-0 left-0 h-[2.5px] w-12 bg-red-600" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3">
              <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
                <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2`}>04</span>
                <ImageIcon className="h-4 w-4 text-red-600 mr-1.5 shrink-0" /> PRODUCT MEDIA <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">メディア管理</span>
              </CardTitle>
              <CardDescription className="font-mono text-[11px]">Upload image files directly (max 5MB) or paste external URLs.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              {formData.image_urls.map((url, index) => (
                <div key={index} className="flex flex-col sm:flex-row gap-4 items-start bg-slate-50 p-4 rounded-[8px] border border-slate-200/80">
                  <div className="flex-1 w-full space-y-2.5">
                    <div className="flex gap-2">
                      <Input type="url" value={url} onChange={(e) => handleImageUrlChange(index, e.target.value)} placeholder="https://example.com/image.jpg" className="bg-white rounded-[8px] font-mono text-xs" />
                      <input ref={(el) => { fileInputRefs.current[index] = el; }} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={(e) => handleImageFileUpload(index, e.target.files?.[0])} />
                      <Button type="button" variant="outline" disabled={uploadingIndex === index} onClick={() => fileInputRefs.current[index]?.click()} className="shrink-0 gap-1.5 bg-white rounded-full font-mono text-xs uppercase inline-flex items-center justify-center">
                        {uploadingIndex === index ? <Loader2 className="h-4 w-4 animate-spin shrink-0 origin-center" /> : <Upload className="h-4 w-4 shrink-0" />}
                        <span className="hidden sm:inline">Upload</span>
                      </Button>
                      {formData.image_urls.length > 1 && (
                        <Button type="button" variant="ghost" size="icon" onClick={() => removeImageUrl(index)} className="shrink-0 rounded-full text-red-600 hover:bg-red-50">
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                  {url ? (
                    <div className="relative w-20 h-20 shrink-0 rounded-[8px] overflow-hidden bg-white border border-slate-200">
                      <SafeImage src={url} alt={`Preview ${index + 1}`} fill className="object-cover" sizes="80px" quality={75} unoptimized />
                    </div>
                  ) : (
                    <div className="w-20 h-20 shrink-0 rounded-[8px] bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                      <ImageIcon className="h-6 w-6 opacity-50" />
                    </div>
                  )}
                </div>
              ))}
              <Button type="button" variant="outline" onClick={addImageUrl} className="w-full gap-2 rounded-full border-dashed border-2 border-slate-300 font-mono text-xs uppercase tracking-wider hover:bg-slate-950 hover:text-white">
                <Plus className="h-4 w-4" /> ADD IMAGE SLOT
              </Button>
            </CardContent>
          </Card>

          {/* Card 5 */}
          <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
            <span className="absolute top-0 left-0 h-[2.5px] w-12 bg-red-600" />
            <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3">
              <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
                <span className={`${audiowide.className} rounded-[4px] bg-slate-950 text-[#FFE600] text-[9px] px-1.5 py-0.5 mr-2`}>05</span>
                TAX &amp; PAYMENT SETTINGS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">税金と決済方法</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="tax_rate" className="font-mono text-xs font-bold uppercase tracking-wider">Tax Rate (%)</Label>
                <div className="relative max-w-xs">
                  <Input id="tax_rate" type="number" min="0" max="100" step="0.01" {...register("tax_rate")} placeholder="0.00" className="pr-8 font-mono bg-slate-50/50 rounded-[8px]" />
                  <span className="pointer-events-none absolute inset-y-0 right-0 flex w-8 items-center justify-center font-mono text-sm text-slate-500">%</span>
                </div>
              </div>

              <div className="space-y-3">
                <Label className="font-mono text-xs font-bold uppercase tracking-wider">Payment Methods Available</Label>
                <div className="grid gap-3 p-4 bg-slate-50 rounded-[8px] border border-slate-200">
                  <div className="flex items-center space-x-3">
                    <Checkbox id="payment_card" checked={formData.payment_methods.includes("card")} onCheckedChange={() => handlePaymentMethodToggle("card")} className="rounded-[4px]" />
                    <Label htmlFor="payment_card" className="font-semibold cursor-pointer flex-1">
                      Credit/Debit Card
                      <span className="block text-xs text-slate-500 font-normal mt-0.5">Accept Visa, Mastercard, etc.</span>
                    </Label>
                  </div>
                  <div className="h-px bg-slate-200 w-full" />
                  <div className="flex items-center space-x-3">
                    <Checkbox id="payment_cod" checked={formData.payment_methods.includes("cod")} onCheckedChange={() => handlePaymentMethodToggle("cod")} className="rounded-[4px]" />
                    <Label htmlFor="payment_cod" className="font-semibold cursor-pointer flex-1">
                      Cash on Delivery (COD)
                      <span className="block text-xs text-slate-500 font-normal mt-0.5">Allow customers to pay upon receipt.</span>
                    </Label>
                  </div>
                </div>
                {errors.payment_methods && <p className="text-xs font-mono text-red-600">{errors.payment_methods.message}</p>}
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => router.push("/admin/products")} className="rounded-full border-slate-300 font-mono text-xs uppercase tracking-wider">
              CANCEL
            </Button>
            <Button type="submit" disabled={isSubmitting || uploadingIndex !== null} className="gap-2 min-w-[160px] rounded-full bg-slate-950 hover:bg-red-600 text-white font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center">
              {isSubmitting ? <><Loader2 className="h-4 w-4 animate-spin shrink-0 origin-center" /> SAVING...</> : mode === "create" ? "DEPLOY PRODUCT" : "SAVE CHANGES"}
            </Button>
          </div>
        </form>
      </div>

      {/* RIGHT SIDE - LIVE PREVIEW */}
      <div className="lg:col-span-5 xl:col-span-4 sticky top-20 h-fit">
        <Card className="relative shadow-2xs border-slate-200/90 rounded-[8px] overflow-hidden bg-white/95">
          <span className="absolute top-0 left-0 h-[3px] w-16 bg-red-600" />
          <CardHeader className="bg-slate-50/70 border-b border-slate-200/80 pb-3">
            <CardTitle className="text-xs font-black text-slate-950 tracking-wider flex items-center uppercase">
              <span className={`${audiowide.className} rounded-[4px] bg-[#FFE600] text-black text-[9px] px-1.5 py-0.5 mr-2`}>HUD</span>
              <ShoppingCart className="h-4 w-4 text-red-600 mr-1.5" /> PRODUCT PREVIEW <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">プレビュー</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-5">
            {(() => {
              const validImages = formData.image_urls.filter((url) => typeof url === "string" && url.trim() !== "");
              const safeIndex = currentImageIndex >= validImages.length ? 0 : currentImageIndex;
              const currentImage = validImages[safeIndex] || null;

              return currentImage ? (
                <div className="relative aspect-square rounded-[8px] overflow-hidden bg-slate-100 border border-slate-200">
                  <SafeImage src={currentImage} alt={`${formData.name || "Product"} ${safeIndex + 1}`} fill loading="eager" priority className="object-cover" sizes="400px" quality={75} unoptimized />
                  {validImages.length > 1 && (
                    <>
                      <button type="button" onClick={() => setCurrentImageIndex((prev) => (prev === 0 ? validImages.length - 1 : prev - 1))} className="absolute left-2 top-1/2 -translate-y-1/2 bg-slate-950/75 hover:bg-red-600 text-white p-2 rounded-full transition-colors">
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => setCurrentImageIndex((prev) => (prev === validImages.length - 1 ? 0 : prev + 1))} className="absolute right-2 top-1/2 -translate-y-1/2 bg-slate-950/75 hover:bg-red-600 text-white p-2 rounded-full transition-colors">
                        <ArrowLeft className="h-4 w-4 rotate-180" />
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="aspect-square rounded-[8px] bg-slate-50 border border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <ImageIcon className="h-8 w-8 opacity-40" />
                  <p className="font-mono text-xs uppercase tracking-wider">NO VISUAL FEED</p>
                </div>
              );
            })()}

            <div className="space-y-4">
              <div className="flex items-center gap-2 font-mono text-xs text-slate-500 uppercase tracking-wider">
                {matchedBrand && <><span className="text-slate-900 font-bold">{matchedBrand}</span><span>{"//"}</span></>}
                {matchedCategory && <span>{matchedCategory}</span>}
              </div>

              <h3 className="text-xl font-black text-slate-950 line-clamp-2 leading-snug">{formData.name || "Product Name"}</h3>

              <div>
                {discountPrice > 0 ? (
                  <div className="flex flex-wrap items-baseline gap-2 font-mono">
                    <p className="text-2xl font-black text-red-600">{formatPrice(discountPrice)}</p>
                    <p className="text-sm text-slate-400 line-through">{formatPrice(price)}</p>
                  </div>
                ) : (
                  <p className="text-2xl font-black font-mono text-slate-950">{formatPrice(price)}</p>
                )}
                {(parseFloat(formData.tax_rate) || 0) > 0 && (
                  <p className="font-mono text-xs text-slate-500 mt-1">Total (+{formData.tax_rate}% tax): {formatPrice(totalPrice)}</p>
                )}
              </div>

              <div>
                {parseInt(formData.stock || "0", 10) === 0 ? (
                  <Badge variant="outline" className="rounded-[6px] font-mono text-[10px] uppercase bg-red-50 text-red-600 border-red-200">OUT OF STOCK</Badge>
                ) : parseInt(formData.stock || "0", 10) <= 5 ? (
                  <Badge variant="outline" className="rounded-[6px] font-mono text-[10px] uppercase bg-[#FFE600] text-black border-amber-400">LOW STOCK // {formData.stock} LEFT</Badge>
                ) : (
                  <Badge variant="outline" className="rounded-[6px] font-mono text-[10px] uppercase bg-emerald-50 text-emerald-700 border-emerald-200">IN STOCK</Badge>
                )}
              </div>

              <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{formData.description || "No description added yet"}</p>

              {(() => {
                const parsedTags = (formData.tags || "")
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean);
                if (parsedTags.length === 0) return null;
                return (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {parsedTags.map((tag, idx) => (
                      <Badge
                        key={`${tag}-${idx}`}
                        variant="outline"
                        className="rounded-[6px] font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border-slate-300 text-slate-700 bg-slate-50"
                      >
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                );
              })()}

              <Button type="button" className="w-full gap-2 rounded-full bg-slate-950 text-white hover:bg-slate-800 h-10 font-mono text-xs uppercase tracking-wider">
                <ShoppingCart className="h-4 w-4" /> PREVIEW CTA
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </m.div>
  );
}
