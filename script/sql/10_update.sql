ALTER TABLE public.orders
DROP CONSTRAINT IF EXISTS orders_status_check;

ALTER TABLE public.orders
ADD CONSTRAINT orders_status_check
CHECK (
  status IN (
    'pending',
    'processing',
    'confirmed',
    'preparing',
    'shipped',
    'delivered',
    'cancelled',
    'canceled_request'
  )
);

-- 1. Berikan izin dasar ke role authenticated dan service_role
GRANT ALL ON TABLE public.products TO authenticated;
GRANT ALL ON TABLE public.products TO service_role;
GRANT ALL ON TABLE public.products TO anon;

-- 2. Pastikan RLS (Row Level Security) mengizinkan Admin mengubah data
-- (Sesuaikan bagian "is_admin_safe()" dengan fungsi pengecekan admin milikmu)
DROP POLICY IF EXISTS "admin_all_products" ON public.products;

CREATE POLICY "admin_all_products"
ON public.products FOR ALL
TO authenticated
USING (
  (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
)
WITH CHECK (
  (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
);

-- 1. Pastikan hak akses dasar (GRANT) sudah diberikan ke tabel orders
GRANT ALL ON TABLE public.orders TO authenticated;
GRANT ALL ON TABLE public.orders TO service_role;

-- 2. Hapus policy lama jika ada untuk menghindari duplikasi
DROP POLICY IF EXISTS "admin_all_orders" ON public.orders;
DROP POLICY IF EXISTS "admin_update_orders" ON public.orders;

-- 3. Buat policy RLS baru yang mengizinkan Admin melakukan segala operasi (termasuk UPDATE)
CREATE POLICY "admin_all_orders"
ON public.orders FOR ALL
TO authenticated
USING (
  (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
)
WITH CHECK (
  (SELECT role FROM public.users WHERE id = auth.uid()) = 'admin'
);