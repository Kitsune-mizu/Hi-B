import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Edit } from "lucide-react";
import { formatPrice } from "@/lib/format";

export default async function AdminProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("products")
    .select(`
      id,
      name,
      slug,
      brand,
      category,
      price,
      discount_price,
      stock,
      image_url,
      image_urls,
      description,
      tags,
      tax_rate,
      payment_methods,
      created_at,
      updated_at
    `)
    .eq("id", id)
    .single();

  if (!product) {
    redirect("/admin/products");
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" asChild size="icon">
            <Link href="/admin/products">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-heading font-bold">{product.name}</h1>
            <p className="text-muted-foreground">Product ID: {product.id}</p>
          </div>
        </div>
        <Button asChild>
          <Link href={`/admin/products/${product.id}/edit`}>
            <Edit className="h-4 w-4 mr-2" />
            Edit Product
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Product Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {product.image_url && (
              <div>
                <p className="text-sm font-medium mb-2">Product Image</p>
                <div className="relative w-full h-96 overflow-hidden rounded-lg">
                  <Image
                    src={product.image_url}
                    alt={product.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 66vw"
                    className="object-cover"
                  />
                </div>
              </div>
            )}

            {product.description && (
              <div>
                <p className="text-sm font-medium mb-2">Description</p>
                <p className="text-muted-foreground">{product.description}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium mb-1">
                  {product.discount_price && product.discount_price < product.price
                    ? "Discount Price"
                    : "Price"}
                </p>
                <p className="text-2xl font-bold">
                  {product.discount_price && product.discount_price < product.price
                    ? formatPrice(product.discount_price)
                    : formatPrice(product.price)}
                </p>
              </div>
              {product.discount_price && product.discount_price < product.price && (
                <div>
                  <p className="text-sm font-medium mb-1">Regular Price</p>
                  <p className="text-lg text-muted-foreground line-through">
                    {formatPrice(product.price)}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              {product.category && (
                <div>
                  <p className="text-sm font-medium mb-1">Category</p>
                  <p>{product.category}</p>
                </div>
              )}
              {product.brand && (
                <div>
                  <p className="text-sm font-medium mb-1">Brand</p>
                  <p>{product.brand}</p>
                </div>
              )}
            </div>

            {Array.isArray(product.tags) && product.tags.length > 0 && (
              <div>
                <p className="text-sm font-medium mb-2">Tags</p>
                <div className="flex flex-wrap gap-1.5">
                  {product.tags.map((tag: string) => (
                    <Badge key={tag} variant="outline" className="rounded-none font-mono text-xs uppercase">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Inventory</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Stock</p>
                <p className="text-2xl font-bold">{product.stock}</p>
              </div>
              <Badge
                variant={product.stock > 0 ? "default" : "destructive"}
                className="w-full justify-center py-1"
              >
                {product.stock > 0 ? "In Stock" : "Out of Stock"}
              </Badge>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">Slug</p>
                <p className="break-all">{product.slug}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Created</p>
                <p>{new Date(product.created_at).toLocaleDateString()}</p>
              </div>
              {product.updated_at && (
                <div>
                  <p className="text-muted-foreground">Updated</p>
                  <p>{new Date(product.updated_at).toLocaleDateString()}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
