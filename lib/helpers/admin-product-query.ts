import { createClient } from "@/lib/supabase/server";

const ADMIN_PRODUCT_SELECT = `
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
` as const;

export async function getAdminProductById(id: string) {
  const supabase = await createClient();

  const { data: product } = await supabase
    .from("products")
    .select(ADMIN_PRODUCT_SELECT)
    .eq("id", id)
    .single();

  return product;
}
