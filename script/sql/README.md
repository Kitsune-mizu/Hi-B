# Hikaru Bouken – Database Setup

Kumpulan SQL untuk sistem e-commerce berbasis **Supabase (PostgreSQL)**.  
Setiap file bersifat **idempotent** (aman dijalankan berulang kali).

---

## Urutan Eksekusi

| # | File | Tujuan |
|---|------|--------|
| 1 | `01_extensions_schemas.sql` | Ekstensi & skema (`private`, `private_admin`) |
| 2 | `02_tables_core.sql` | Semua tabel utama |
| 3 | `03_indexes.sql` | Index untuk performa query |
| 4 | `04_functions.sql` | Helper function, trigger, publikasi realtime, permission |
| 5 | `05_rls_policies.sql` | Row Level Security semua tabel |
| 6 | `06_cron_automation.sql` | pg_cron – hapus user belum verifikasi otomatis |
| 7 | `07_seed_data.sql` | **Testing only** – produk sampel & akun uji coba |
| 8 | `08_admin_setup.sql` | **Production** – provisioning akun admin & user resmi |

> Jalankan nomor 1–6 untuk setup core sistem.  
> Nomor 7 hanya untuk lingkungan dev/staging.  
> Nomor 8 untuk membuat akun admin produksi.

## Forward Migration: Atomic Checkout

`16_atomic_order_checkout.sql` is a forward migration for the `script/sql/` lineage
only. It requires the public core tables, `private` validators/admin helper, and `auth.uid()`;
`products.discount_price` (migration 11) and `orders.notes` (migration 15) must exist.
The SQL preflight aborts on missing prerequisites, unknown order/order-item policies, or
untrusted owners for relevant `SECURITY DEFINER` functions. It must be run as a migration
role with `SUPERUSER` or `BYPASSRLS`. The script wraps its DDL in `BEGIN`/`COMMIT`, but
the repository does not configure a migration runner. Verify whole-script transactional
behavior and forced-failure rollback in a disposable staging database before use; do not
assume a SQL editor or external runner executes the file atomically.
The preflight also aborts if the legacy six-argument checkout RPC remains, so an
operator must inspect and retire that overload explicitly rather than leaving a callable
non-idempotent checkout path.

The migration adds checkout idempotency and stock-restoration markers, serializes
authenticated cart mutations against checkout, deletes only the cart rows included in
the order, and restores stock once when an admin approves a cancellation. Old orders
without `stock_deducted_at` are deliberately not restocked. Existing signup triggers,
admin roles, and user rows are not changed by migration 16.

Before applying, verify the target database migration history, enumerate custom policies
and function owners, inspect existing admin roles, and test the complete checkout/admin
workflow on a disposable copy. `script/sql2/` is a separate SQL lineage and is not
supported by this migration; do not combine or apply the two folders together.
Do not run this migration against an active database without explicit approval.

The checkout calculation preserves the current default tax (8%), the existing standard
and express shipping rates, and free shipping at a subtotal of 100 or more.

---

## Cara Membuat Akun Admin (Produksi)

### Langkah 1 – Buat user di Supabase Dashboard
1. Buka **Authentication → Users → Add user**
2. Isi email (contoh: `admin@hikaru.jp`) dan password yang kuat
3. Centang **"Auto Confirm User"** agar langsung aktif

### Langkah 2 – Edit & jalankan `08_admin_setup.sql`
```sql
-- Cari bagian ini di file 08_admin_setup.sql dan sesuaikan:
v_email text := 'admin@hikaru.jp';   -- email yang didaftarkan di step 1
v_name  text := 'Nama Admin';
```
Jalankan via **Supabase SQL Editor**.

Script akan otomatis:
- ✅ Memverifikasi email akun tersebut
- ✅ Membuat/update profil di `public.users` dengan `role = 'admin'`
- ✅ Membuat baris `notification_settings`
- ✅ Mencatat di `admin_audit_log`

---

## Cara Membuat Akun Uji Coba (Testing / Dev)

### Langkah 1 – Buat user di Supabase Dashboard
Buat dua akun:
- `admin-test@hikaru.jp` → centang Auto Confirm
- `customer-test@hikaru.jp` → centang Auto Confirm

### Langkah 2 – Jalankan `07_seed_data.sql`
Script akan mencari kedua akun tersebut di `auth.users` dan:
- Menjadikan `admin-test` sebagai admin
- Menjadikan `customer-test` sebagai customer biasa
- Memasukkan 10 produk sampel, 1 review, dan 1 item cart

> **Catatan:** `07_seed_data.sql` memiliki guard yang mencegah dijalankan  
> jika sudah ada akun admin produksi terdeteksi.

---

## Cara Promote Customer ke Admin

Edit dan uncomment blok ini di `08_admin_setup.sql`:

```sql
do $$
declare
  v_email text := 'existing.user@hikaru.jp';
  ...
begin
  update public.users
  set role = 'admin', updated_at = now()
  where email = v_email;
  ...
end $$;
```

---

## Cron Job – Auto-delete Unverified Users

File `06_cron_automation.sql` menjadwalkan job setiap menit:

| Waktu sejak registrasi | Aksi |
|------------------------|------|
| 4–5 menit, belum verifikasi | Warning dicatat di `verification_logs` |
| > 5 menit, belum verifikasi | User dihapus dari `auth.users` |

Akun dengan `role = 'admin'` **tidak pernah dihapus** oleh cron ini.

---

## Keamanan

- Semua fungsi helper ada di skema `private` (tidak terekspos via PostgREST)
- `service_role` bypass RLS untuk operasi backend
- User biasa hanya bisa akses data miliknya sendiri
- Admin tidak bisa menurunkan admin terakhir
- User tidak bisa self-promote role via update profil (dicek di RLS)
