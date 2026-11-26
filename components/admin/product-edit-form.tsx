"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, ArrowLeft, ShoppingCart, Plus, X, Image as ImageIcon, Tags, DollarSign, Package, Upload } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import type { Product } from "@/lib/types";
import { PRODUCT_BRANDS } from "@/lib/constants";

const categories = [
  "Backpacks",
  "Tents",
  "Sleeping Bags",
  "Footwear",
  "Clothing",
  "Accessories",
  "Climbing",
  "Navigation",
];

const brands = PRODUCT_BRANDS;

interface ProductEditFormProps {
  product?: Product & { discount_price?: number | null };
  mode: "create" | "edit";
  productId?: string;
}

export function ProductEditForm({
  product,
  mode,
  productId,
}: ProductEditFormProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const fileInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [formData, setFormData] = useState({
    name: product?.name || "",
    slug: product?.slug || "",
    description: product?.description || "",
    category: product?.category || "",
    brand: product?.brand || "",
    price: product?.price?.toString() || "",
    discount_price: product?.discount_price?.toString() || "",
    stock: product?.stock?.toString() || "",
    image_urls: product?.image_urls && product.image_urls.length > 0 
      ? product.image_urls 
      : (product?.image_url ? [product.image_url] : [""]),
    tags: product?.tags?.join(", ") || "",
    tax_rate: product?.tax_rate?.toString() || "0",
    payment_methods: product?.payment_methods || ["card", "cod"],
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "name" && {
        slug: value
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-+|-+$/g, ''),
      }),
    }));
  };

  const handleImageUrlChange = (index: number, value: string) => {
    setFormData((prev) => {
      const newImageUrls = [...prev.image_urls];
      newImageUrls[index] = value;
      return { ...prev, image_urls: newImageUrls };
    });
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

      const response = await fetch("/api/admin/products/upload", {
        method: "POST",
        body: payload,
      });

      const data = await response.json();
      if (!response.ok || !data?.url) {
        throw new Error(data?.error || "Gagal mengunggah gambar");
      }

      handleImageUrlChange(index, data.url);
      setCurrentImageIndex(index);
      toast.success("Gambar berhasil diunggah ke Supabase Storage");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengunggah gambar");
    } finally {
      setUploadingIndex(null);
      if (fileInputRefs.current[index]) {
        fileInputRefs.current[index]!.value = "";
      }
    }
  };

  const addImageUrl = () => {
    setFormData((prev) => ({
      ...prev,
      image_urls: [...prev.image_urls, ""],
    }));
  };

  const removeImageUrl = (index: number) => {
    setFormData((prev) => {
      if (prev.image_urls.length <= 1) return prev;
      const newImageUrls = prev.image_urls.filter((_, i) => i !== index);
      return { ...prev, image_urls: newImageUrls };
    });
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handlePaymentMethodToggle = (method: string) => {
    setFormData((prev) => {
      const methods = prev.payment_methods.includes(method as never)
        ? prev.payment_methods.filter((m) => m !== method)
        : [...prev.payment_methods, method as never];
      return { ...prev, payment_methods: methods };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.payment_methods.length === 0) {
        toast.error("Please select at least one payment method.");
        setIsLoading(false);
        return;
      }
      
    setIsLoading(true);

    try {
      const validImageUrls = formData.image_urls.filter(
        (url) => typeof url === "string" && url.trim() !== "",
      );
      
      const payload = {
        name: formData.name,
        slug: formData.slug,
        description: formData.description,
        category: formData.category,
        brand: formData.brand,
        price: parseFloat(formData.price),
        discount_price: formData.discount_price ? parseFloat(formData.discount_price) : null,
        stock: parseInt(formData.stock),
        image_url: validImageUrls.length > 0 ? validImageUrls[0] : null,
        image_urls: validImageUrls.length > 0 ? validImageUrls : null,
        tags: formData.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        tax_rate: parseFloat(formData.tax_rate),
        payment_methods: formData.payment_methods,
      };

      const response = await fetch(
        mode === "create" ? "/api/admin/products" : `/api/admin/products/${productId}`,
        {
          method: mode === "create" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) throw new Error("Failed to save product");

      toast.success(
        mode === "create"
          ? "Product created successfully"
          : "Product updated successfully",
      );

      router.push("/admin/products");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const price = parseFloat(formData.price) || 0;
  const discountPrice = parseFloat(formData.discount_price) || 0;
  const activePrice = discountPrice > 0 ? discountPrice : price;
  
  const tax = activePrice * (parseFloat(formData.tax_rate) / 100);
  const totalPrice = activePrice + tax;

  const matchedCategory = formData.category
    ? categories.find((c) => c.toLowerCase() === formData.category.toLowerCase()) || formData.category
    : undefined;

  const matchedBrand = formData.brand
    ? brands.find((b) => b.toLowerCase() === formData.brand.toLowerCase()) || formData.brand
    : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start max-w-7xl mx-auto">
      {/* LEFT SIDE - FORM */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-6">
        
        {/* Header Section */}
        <div className="flex items-center gap-4 mb-2">
          <Link href="/admin/products">
            <Button variant="outline" size="icon" className="rounded-full shadow-sm">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="font-heading text-2xl font-bold flex items-center uppercase tracking-tight text-slate-900 leading-none">
              <span className="text-red-600 mr-2 select-none normal-case">|</span>
              {mode === "create" ? (
                <>ADD PRODUCT <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500 text-xl">商品追加</span></>
              ) : (
                <>EDIT PRODUCT <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500 text-xl">商品編集</span></>
              )}
            </h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-1.5 pl-4">
              {mode === "create" ? "Catalog Registration Center" : "Product Modification Dashboard"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          
          {/* Card 1: Basic Information */}
          <Card className="shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-3">
              <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
                <Package className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> BASIC INFORMATION <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">基本情報</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name" className="font-semibold">Product Name <span className="text-red-500">*</span></Label>
                <Input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g., Alpine Hiking Backpack"
                  className="bg-slate-50/50"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="slug" className="font-semibold">Slug (Auto-generated)</Label>
                <Input
                  id="slug"
                  name="slug"
                  value={formData.slug}
                  onChange={handleChange}
                  placeholder="alpine-hiking-backpack"
                  disabled
                  className="bg-slate-100 text-slate-500"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="font-semibold">Description <span className="text-red-500">*</span></Label>
                <Textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Write a compelling product description..."
                  rows={5}
                  className="bg-slate-50/50 resize-none"
                  required
                />
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Categorization */}
          <Card className="shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-3">
              <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
                <Tags className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> ORGANIZATION <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">分類設定</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="category" className="font-semibold">Category <span className="text-red-500">*</span></Label>
                  <Select
                    value={matchedCategory}
                    onValueChange={(value) => handleSelectChange("category", value)}
                  >
                    <SelectTrigger className="bg-slate-50/50">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="brand" className="font-semibold">Brand <span className="text-red-500">*</span></Label>
                  <Select
                    value={matchedBrand}
                    onValueChange={(value) => handleSelectChange("brand", value)}
                  >
                    <SelectTrigger className="bg-slate-50/50">
                      <SelectValue placeholder="Select brand" />
                    </SelectTrigger>
                    <SelectContent>
                      {brands.map((brand) => (
                        <SelectItem key={brand} value={brand}>{brand}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="tags" className="font-semibold">Tags</Label>
                  <Input
                    id="tags"
                    name="tags"
                    value={formData.tags}
                    onChange={handleChange}
                    placeholder="e.g., outdoor, hiking, premium (comma separated)"
                    className="bg-slate-50/50"
                  />
                  <p className="text-xs text-muted-foreground mt-1">Helps with search and filtering.</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Pricing & Inventory */}
          <Card className="shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-3">
              <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
                <DollarSign className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> PRICING & INVENTORY <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">価格と在庫</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="price" className="font-semibold">Regular Price (USD) <span className="text-red-500">*</span></Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-500">$</span>
                    <Input
                      id="price"
                      name="price"
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.price}
                      onChange={handleChange}
                      placeholder="0.00"
                      className="pl-7 bg-slate-50/50"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="discount_price" className="font-semibold">Sale/Discount Price (USD)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-500">$</span>
                    <Input
                      id="discount_price"
                      name="discount_price"
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.discount_price}
                      onChange={handleChange}
                      placeholder="0.00"
                      className="pl-7 bg-slate-50/50"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Leave blank if there is no discount.</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="stock" className="font-semibold">Stock Quantity <span className="text-red-500">*</span></Label>
                  <Input
                    id="stock"
                    name="stock"
                    type="number"
                    min="0"
                    value={formData.stock}
                    onChange={handleChange}
                    placeholder="0"
                    className="bg-slate-50/50"
                    required
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Media */}
          <Card className="shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-3">
              <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
                <ImageIcon className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" /> PRODUCT MEDIA <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">メディア管理</span>
              </CardTitle>
              <CardDescription>Upload image files directly (max 5MB) or paste external URLs.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              {formData.image_urls.map((url, index) => (
                <div key={index} className="flex flex-col sm:flex-row gap-4 items-start bg-slate-50 p-4 rounded-lg border border-slate-100">
                  <div className="flex-1 w-full space-y-2.5">
                    <div className="flex gap-2">
                      <Input
                        type="url"
                        value={url}
                        onChange={(e) => handleImageUrlChange(index, e.target.value)}
                        placeholder="https://example.com/image.jpg"
                        className="bg-white"
                      />
                      <input
                        ref={(el) => {
                          fileInputRefs.current[index] = el;
                        }}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => handleImageFileUpload(index, e.target.files?.[0])}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={uploadingIndex === index}
                        onClick={() => fileInputRefs.current[index]?.click()}
                        className="shrink-0 gap-1.5 bg-white"
                      >
                        {uploadingIndex === index ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        <span className="hidden sm:inline">Upload</span>
                      </Button>
                      {formData.image_urls.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeImageUrl(index)}
                          className="shrink-0 text-red-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                  
                  {url ? (
                    <div className="relative w-24 h-24 sm:w-20 sm:h-20 shrink-0 rounded-md overflow-hidden bg-white border shadow-sm">
                      <Image
                        src={url || "/placeholder.png"}
                        alt={`Preview ${index + 1}`}
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 96px, 80px"
                        quality={75}
                        unoptimized
                      />
                    </div>
                  ) : (
                    <div className="w-24 h-24 sm:w-20 sm:h-20 shrink-0 rounded-md bg-slate-100 border border-dashed flex items-center justify-center text-slate-400">
                      <ImageIcon className="h-6 w-6 opacity-50" />
                    </div>
                  )}
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={addImageUrl}
                className="w-full gap-2 border-dashed border-2 hover:bg-slate-50 hover:text-black"
              >
                <Plus className="h-4 w-4" /> Add Another Image Slot
              </Button>
            </CardContent>
          </Card>

          {/* Card 5: Tax & Payment Settings */}
          <Card className="shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="bg-slate-50/50 border-b pb-3">
              <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
                TAX & PAYMENT SETTINGS <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">税金と決済方法</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="space-y-2">
                <Label htmlFor="tax_rate" className="font-semibold">Tax Rate (%)</Label>
                <div className="relative max-w-xs">
                  <Input
                    id="tax_rate"
                    name="tax_rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={formData.tax_rate}
                    onChange={handleChange}
                    placeholder="0.00"
                    className="pr-8 bg-slate-50/50"
                  />
                  <span className="absolute right-3 top-2.5 text-slate-500">%</span>
                </div>
              </div>

              <div className="space-y-3">
                <Label className="font-semibold">Payment Methods Available</Label>
                <div className="grid gap-3 p-4 bg-slate-50 rounded-lg border">
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="payment_card"
                      checked={formData.payment_methods.includes("card" as never)}
                      onCheckedChange={() => handlePaymentMethodToggle("card")}
                    />
                    <Label htmlFor="payment_card" className="font-medium cursor-pointer flex-1">
                      Credit/Debit Card
                      <span className="block text-xs text-muted-foreground font-normal mt-0.5">
                        Accept Visa, Mastercard, Citrus, etc.
                      </span>
                    </Label>
                  </div>
                  <div className="h-px bg-slate-200 w-full" />
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="payment_cod"
                      checked={formData.payment_methods.includes("cod" as never)}
                      onCheckedChange={() => handlePaymentMethodToggle("cod")}
                    />
                    <Label htmlFor="payment_cod" className="font-medium cursor-pointer flex-1">
                      Cash on Delivery (COD)
                      <span className="block text-xs text-muted-foreground font-normal mt-0.5">
                        Allow customers to pay upon receipt.
                      </span>
                    </Label>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-4 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => router.back()}
              className="text-slate-600"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || uploadingIndex !== null} className="gap-2 min-w-[140px]">
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                `${mode === "create" ? "Create" : "Save Changes"}`
              )}
            </Button>
          </div>
        </form>
      </div>

      {/* RIGHT SIDE - LIVE PREVIEW */}
      <div className="lg:col-span-5 xl:col-span-4 sticky top-6 h-fit">
        <Card className="shadow-sm rounded-2xl overflow-hidden">
          <CardHeader className="bg-slate-50/50 border-b pb-4">
            <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
              <ShoppingCart className="h-4 w-4 text-slate-400 mr-1.5" /> PRODUCT PREVIEW <span className="text-red-600 mx-1.5 font-bold normal-case">/</span> <span className="normal-case font-bold text-slate-500">プレビュー</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            
            {/* Product Image Preview */}
            {(() => {
              const validImages = formData.image_urls.filter(
                (url) => typeof url === "string" && url.trim() !== "",
              );

              const safeIndex =
                currentImageIndex >= validImages.length ? 0 : currentImageIndex;

              const currentImage = validImages[safeIndex] || null;

              return currentImage ? (
                <div className="relative aspect-square rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                  <Image
                      src={currentImage || "/placeholder.png"}
                      alt={`${formData.name || "Product"} ${safeIndex + 1}`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 1024px) 100vw, 400px"
                      quality={75}
                      unoptimized
                    />
                  {validImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setCurrentImageIndex((prev) =>
                            prev === 0 ? validImages.length - 1 : prev - 1,
                          )
                        }
                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full transition-colors"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setCurrentImageIndex((prev) =>
                            prev === validImages.length - 1 ? 0 : prev + 1,
                          )
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full transition-colors"
                      >
                        <ArrowLeft className="h-4 w-4 rotate-180" />
                      </button>

                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                        {validImages.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setCurrentImageIndex(idx)}
                            className={`w-2 h-2 rounded-full transition-colors ${
                              idx === safeIndex ? "bg-white" : "bg-white/50"
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="aspect-square rounded-lg bg-slate-50 border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <ImageIcon className="h-8 w-8 opacity-40" />
                  <p className="text-sm font-medium">No image</p>
                </div>
              );
            })()}

            {/* Preview Content */}
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
                {matchedBrand && (
                  <>
                    <span className="text-slate-700">{matchedBrand}</span>
                    <span>•</span>
                  </>
                )}
                {matchedCategory && <span>{matchedCategory}</span>}
              </div>

              <div>
                <h3 className="text-2xl font-bold text-slate-900 line-clamp-2 leading-snug">
                  {formData.name || "Product Name"}
                </h3>
              </div>

              <div className="space-y-1.5">
                {discountPrice > 0 ? (
                  <div className="flex flex-wrap items-baseline gap-2">
                    <p className="text-3xl font-bold text-red-600 break-words">
                      {formatPrice(discountPrice)}
                    </p>
                    <p className="text-lg font-medium text-slate-400 line-through">
                      {formatPrice(price)}
                    </p>
                  </div>
                ) : (
                  <p className="text-3xl font-bold text-slate-900 break-words">
                    {formatPrice(price)}
                  </p>
                )}

                {parseFloat(formData.tax_rate) > 0 && (
                  <div className="text-sm text-slate-500 space-y-0.5">
                    <p>Tax ({formData.tax_rate}%): {formatPrice(tax)}</p>
                    <p className="font-semibold text-slate-700">
                      Total: {formatPrice(totalPrice)}
                    </p>
                  </div>
                )}
              </div>

              <div>
                {parseInt(formData.stock) === 0 ? (
                  <Badge variant="destructive" className="shadow-sm">Out of Stock</Badge>
                ) : parseInt(formData.stock) <= 5 ? (
                  <Badge variant="secondary" className="bg-orange-100 text-orange-700 hover:bg-orange-100 border-0">
                    Only {formData.stock} left in stock
                  </Badge>
                ) : (
                  <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0">
                    In Stock
                  </Badge>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-slate-900">
                  Description
                </h4>
                <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                  {formData.description || "No description added yet"}
                </p>
              </div>

              {formData.tags && (
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Tags
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {formData.tags.split(",").map((tag) => (
                      <Badge
                        key={tag.trim()}
                        variant="outline"
                        className="text-xs text-slate-600 bg-slate-50 font-normal"
                      >
                        {tag.trim()}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-slate-100 pt-5 space-y-3">
                <h4 className="text-sm font-semibold text-slate-900">
                  Details
                </h4>
                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Category:</span>
                    <span className="font-medium text-slate-700">
                      {matchedCategory || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Brand:</span>
                    <span className="font-medium text-slate-700">
                      {matchedBrand || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Stock:</span>
                    <span className="font-medium text-slate-700">
                      {formData.stock || "0"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Slug:</span>
                    <span className="font-medium text-xs text-slate-500 truncate max-w-[150px] text-right">
                      {formData.slug || "-"}
                    </span>
                  </div>
                </div>
              </div>

              <Button className="w-full gap-2 bg-slate-900 text-white hover:bg-slate-800 h-11 mt-2">
                <ShoppingCart className="h-4 w-4" />
                Add to Cart
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
