# Supabase - Hibi

Folder ini berisi konfigurasi Supabase, seed development, dan riwayat migration.

## Isi folder

- `config.toml` - konfigurasi Supabase CLI untuk development lokal.
- `migrations/` - rangkaian migration SQL bertimestamp yang menjadi riwayat perubahan schema.
- `seed.sql` - fixture produk untuk database lokal/disposable. Bukan data Production.

## Aturan migration Production

1. Migration yang sudah diterapkan ke Production adalah riwayat deployment. **Jangan menghapus, menggabungkan, mengganti nama, atau mengedit migration yang sudah applied.**
2. Perubahan schema selanjutnya harus dibuat sebagai migration baru:
   `npx supabase migration new nama_perubahan`
3. Periksa rencana sebelum deployment:
   `npx supabase migration list --remote`
   `npx supabase db push --dry-run --remote`
4. Terapkan hanya migration baru yang sudah ditinjau:
   `npx supabase db push --remote`
5. Pastikan selesai:
   `npx supabase migration list --remote`
   `npx supabase db push --dry-run --remote`

Migration historis dapat berisi definisi tabel yang kemudian dihapus oleh migration baru. Itu disengaja: rangkaian migration harus dapat membangun database dari nol dan berakhir pada schema terbaru. Jangan mengedit migration lama untuk menghilangkan jejak sejarahnya.

## Migration terakhir yang diterapkan

`20261128002422_remove_unused_database_tables.sql` menghapus tabel yang tidak dipakai oleh runtime aplikasi: `categories`, `coupons`, `coupon_usage`, `shipping_methods`, `user_sessions`, `verification_logs`, dan `audit_logs`. Migration ini tidak memakai `CASCADE`.

## Seed development

`seed.sql` dikonfigurasi melalui `[db.seed]` di `config.toml` dan hanya boleh digunakan pada database lokal/disposable. Isinya fixture produk; jangan jalankan terhadap Production.