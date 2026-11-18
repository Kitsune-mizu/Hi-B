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
