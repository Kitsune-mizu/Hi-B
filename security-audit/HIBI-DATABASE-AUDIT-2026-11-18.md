# Hikaru Bouken — Database and SQL Audit

**Tanggal:** 2026-11-18
**Workspace / Git root:** `A:\Hibi`
**Branch / source ref:** `main` / `257e22a`
**Mode:** audit statis read-only; tidak ada koneksi database aktif yang diverifikasi
**Cakupan:** semua SQL di `script/sql/` dan `script/sql2/`, pemetaan referensi Supabase pada aplikasi, RLS, grants, fungsi/trigger, cron/cleanup, konsistensi skrip, dan integritas alur order.

Audit ini tidak membaca file environment, menjalankan SQL, mengubah data/schema/source/dependency, melakukan deployment, atau menguji layanan eksternal. `A:\Hibi` adalah root Git yang tersedia; pemeriksaan workspace sebelumnya tidak menemukan `A:\Hibi\Hi-B`. Worktree sudah memiliki perubahan keamanan dan laporan dari pekerjaan terdahulu; perubahan tersebut dipertahankan. Laporan ini adalah file baru.

## A. Ringkasan eksekutif

Audit statis menemukan **dua kelemahan terkonfirmasi pada integritas order**:

1. Server action menerima total dan harga item dari browser, memvalidasi hanya rentang total, lalu menyimpannya tanpa menghitung ulang harga dari database.
2. RLS dan grants mengizinkan pengguna terautentikasi mengubah atau menghapus seluruh kolom pada order miliknya sendiri; line item milik order juga dapat dibuat dengan harga yang dikirim pengguna.

Ada pula **satu kandidat eskalasi role yang perlu validasi konfigurasi Supabase**: trigger membuat `public.users.role` dari `raw_user_meta_data.role`. Jika endpoint signup Supabase menerima metadata yang dipilih pengguna, pendaftar dapat meminta role `admin`; file konfigurasi Auth deployment tidak tersedia untuk memastikan prasyarat tersebut. Kandidat ini tidak dinyatakan sebagai temuan terkonfirmasi.

Risiko operasional/integrasi utama: stok tidak berhasil dikurangi dari jalur checkout biasa karena policy produk hanya mengizinkan perubahan oleh admin/service role; beberapa tabel/kolom yang diminta aplikasi tidak didefinisikan oleh SQL yang tersedia; README tidak mendokumentasikan seluruh migrasi; seed production guard lemah; dan SQL membangun ulang publikasi Realtime. Status database aktual dan cron yang aktif tetap tidak diketahui.

## B. Target dan batas verifikasi

- Target yang diperiksa adalah repository di `A:\Hibi`, branch `main`, commit `257e22a`.
- Pemeriksaan mencakup 16 file di `script/sql/` (termasuk `11.2_update.sql`) dan 7 file di `script/sql2/`.
- Pemetaan aplikasi dilakukan dengan mencari pemanggilan tabel/RPC Supabase dan membaca alur autentikasi, checkout, pembayaran, cleanup, serta endpoint admin yang terkait dengan temuan.
- `.env.local` dan credential tidak dibuka. Tidak ada koneksi SQL, Supabase local, staging, maupun production yang diverifikasi.
- Karena itu, laporan ini menjelaskan **apa yang dinyatakan oleh sumber**, bukan bukti bahwa seluruh skrip pernah dijalankan atau bahwa objek yang sama ada pada database aktif.

## C. Inventaris SQL

| Direktori | Isi | Interpretasi |
|---|---|---|
| `script/sql/` | `01_extensions_schemas.sql` sampai `15_add_order_notes.sql`, termasuk `11.2_update.sql` | Rangkaian awal dan migrasi lanjutan. README hanya mendokumentasikan langkah 1–8. |
| `script/sql2/` | `01_extensions_schemas.sql` sampai `07_admin_setup.sql` | Rangkaian alternatif/konsolidasi; tidak dijelaskan dalam README `script/sql/`. |

Tidak ditemukan migration ledger atau deklarasi yang menetapkan `sql/` atau `sql2/` sebagai satu-satunya sumber kebenaran. Jangan menjalankan kedua set secara berurutan di database nyata sebelum pemilik proyek menetapkan strategi migrasi dan meninjau efek sampingnya.

## D. Inventaris schema dan tabel

File inti mendefinisikan 18 tabel `public`: `users`, `products`, `categories`, `orders`, `order_items`, `cart`, `wishlist`, `reviews`, `coupons`, `coupon_usage`, `shipping_methods`, `notifications`, `notification_settings`, `auth_logs`, `user_sessions`, `admin_audit_log`, `verification_logs`, dan `payment_methods`. Migrasi 13–14 menambah `login_history` dan `password_history`; keduanya sudah terdapat dalam snapshot `sql2`.

Constraint dasar yang bermanfaat termasuk role `customer/admin`, batas harga/stok/rating, status order, serta uniqueness cart/wishlist/review. Namun skema tidak mengikat `orders.total_price` kepada jumlah item, harga produk aktif, diskon, pajak, atau ongkir. Baris `order_items` juga mengizinkan `order_id` dan `product_id` bernilai null; penghapusan produk dapat menghilangkan relasi produk historis.

`user_profile_entries`, `saved_payment_methods`, dan `audit_logs` tidak didefinisikan dalam SQL yang tersedia. Lihat pemetaan fitur di bagian H.

## E. RLS dan grants

`05_rls_policies.sql` mengaktifkan RLS pada 18 tabel inti; `sql2/05_rls_policies.sql` juga mencakup tabel riwayat login/password. Kebijakan umumnya membatasi profil, cart, wishlist, notifikasi, dan metode pembayaran berdasarkan `auth.uid()`, sedangkan tabel log sensitif dibatasi ke admin/service role. Produk aktif dapat dibaca publik dan operasi produk dibatasi ke admin/service role.

Ringkasan cakupan policy:

| Tabel | Akses pada skrip yang diperiksa |
|---|---|
| `users` | Customer membaca/memperbarui profil sendiri; role harus tetap sama. Admin dan service role memiliki akses lebih luas. |
| `products` | Publik membaca produk aktif; admin/service role mengelola. |
| `categories`, `shipping_methods` | Pembacaan publik; admin/service role mengelola. |
| `orders`, `order_items` | Owner order dan admin memiliki policy `FOR ALL`; service role memiliki policy `FOR ALL`. |
| `cart`, `wishlist`, `notifications`, `notification_settings` | Owner dan admin `FOR ALL`; service role `FOR ALL`. |
| `reviews` | Pembacaan publik; owner/admin/service role `FOR ALL`. |
| `coupons` | Pembacaan publik hanya untuk status aktif; admin/service role `FOR ALL`. |
| `coupon_usage` | Owner/admin/service role `FOR ALL`. |
| `auth_logs` | Admin SELECT; service role `FOR ALL`. |
| `user_sessions` | Owner/admin/service role `FOR ALL`. |
| `admin_audit_log`, `verification_logs` | Admin SELECT; service role `FOR ALL`. |
| `payment_methods` | Owner `FOR ALL`, admin SELECT, service role `FOR ALL`. |
| `login_history`, `password_history` | Pada migrasi 13–14/`sql2`: owner dan service role SELECT/INSERT. |

**Order:** `orders_own` dan `order_items_own` menggunakan `FOR ALL`. Grants di `04_functions.sql` memberi `authenticated` SELECT/INSERT/UPDATE/DELETE pada `orders`, tetapi hanya SELECT/INSERT pada `order_items`. `10_update.sql` juga memberi ALL pada `orders` kepada `authenticated`. Akibatnya, pada setup yang mengikuti skrip tersebut, pelanggan dapat mengubah atau menghapus order sendiri dan membuat line item pada order sendiri; `order_items` UPDATE/DELETE tidak diberikan oleh grants baseline, sehingga tidak diasumsikan tersedia pada database baru.

**Coupons:** `coupon_usage_own` juga `FOR ALL`, sementara grants authenticated hanya SELECT/INSERT. Policy memeriksa `user_id`, tetapi tidak membuktikan bahwa `order_id` terkait dimiliki pengguna. Tidak ditemukan pemakaian `coupon_usage` pada alur aplikasi yang dipetakan; validasi hubungan tersebut tetap perlu jika fitur kupon diaktifkan.

**Products:** `10_update.sql` memberi ALL pada products kepada `anon`, tetapi kebijakan RLS yang tersedia hanya memberikan baca publik untuk produk aktif dan perubahan untuk admin/service role. RLS pada skrip membatasi efek grant tersebut untuk role non-admin; tetap audit grant ini saat menguji konfigurasi database aktual.

## F. Fungsi, trigger, dan objek istimewa

`04_functions.sql` dan variannya memuat sekitar 24 fungsi helper privat: pemeriksaan admin/permission, validasi input, audit/promosi role, pembuatan profil Auth, validasi trigger, pencarian produk, dan fungsi administrasi. Trigger utama membuat profil saat baris `auth.users` dibuat, memperbarui timestamp, dan memvalidasi produk/user/order/review. Banyak fungsi memakai `SECURITY DEFINER` dengan `search_path = public`; grants admin yang terlihat membatasi fungsi perubahan role ke `service_role`.

**Kandidat role:** `private.handle_new_user()` mengambil `role` dari `new.raw_user_meta_data` (baris 334–346 di `script/sql/04_functions.sql`), sedangkan constraint tabel menerima `admin`. Trigger ini terpasang setelah INSERT pada `auth.users` (baris 453–457). Jalur signup aplikasi saat ini menggunakan `auth.admin.createUser()` dengan metadata `{ name }` saja, tetapi konfigurasi yang menentukan apakah signup Auth publik dapat mengirim metadata arbitrer tidak ada di repository. Jika signup publik dapat menetapkan `raw_user_meta_data.role`, kontrol ini dapat menghasilkan profil admin. Selain itu, `app/admin/layout.tsx` mempercayai role metadata untuk melewati pemeriksaan profil di layout; endpoint admin yang diperiksa umumnya memeriksa `public.users.role`, sehingga metadata saja belum membuktikan akses data admin. Verifikasi konfigurasi dan perilaku ini pada proyek staging sebelum menyatakan eksploitabilitas.

`private.search_products()` adalah SQL berparameter dan tidak membentuk dynamic SQL dari input. Fungsi helper `cleanup_duplicate_schedules()` tidak tampak dipanggil oleh aplikasi atau jadwal; komentar menyebut mempertahankan job ID terendah, tetapi logika loop mempertahankan job ID tertinggi. Ini ketidaksesuaian komentar/implementasi pada helper yang tidak terbukti aktif.

## G. Cron dan cleanup akun

Kedua file `06_cron_automation.sql` menjadwalkan `private.cleanup_expired_unverified_users()` setiap menit. Fungsi mencatat warning pada rentang 4–5 menit dan menghapus akun Auth yang belum terverifikasi setelah 5 menit, kecuali profil `public.users` memiliki role admin. Versi `sql2` mencegah duplikasi log dan mencatat jumlah delete terpisah; keduanya menghapus profil sebelum baris `auth.users`. Definisi ini **tidak membuktikan bahwa job benar-benar aktif**.

Skrip membatalkan seluruh job bernama `cleanup-unverified-users` sebelum menjadwalkan ulang. Bila nama tersebut juga dipakai integrasi lain, menjalankan skrip akan menggantinya. Job lima menit dapat menghapus akun sah yang terlambat mengklik email verifikasi; batas waktu harus disetujui pemilik produk.

Repository juga mempunyai `app/api/cron/cleanup-unverified/route.ts`, terpisah dari pg_cron. Route tersebut mendukung GET dan secret query/header; repository tidak menunjukkan pemanggil deployment-nya. Koneksi Supabase aktif, status `cron.job`, konfigurasi secret, perilaku Auth delete pada deployment, dan pemanggil cron eksternal tidak diverifikasi. Jangan mengubah kontrak atau menghapus jadwal eksternal tanpa konfirmasi pemilik.

## H. Pemetaan SQL ↔ aplikasi

| Fitur / pemanggilan aplikasi | Kecocokan dengan SQL | Dampak / catatan |
|---|---|---|
| Signup dan profil (`users`) | Tabel/trigger tersedia | Trigger mempercayai metadata role; signup aplikasi sendiri hanya mengirim nama. |
| Checkout (`orders`, `order_items`, `cart`, `products`) | Tabel tersedia | Harga/total tetap berasal dari input browser; stok gagal diperbarui pada policy produk saat request memakai sesi customer. |
| Riwayat login/password | Tabel tersedia melalui migrasi 13–14 atau `sql2` | README hanya mencantumkan langkah 1–8; setup mengikuti README saja tidak memasang tabel migrasi ini. |
| Metode pembayaran (`payment_methods`) | Tabel tersedia tetapi kolom tidak cocok | SQL memiliki `type`, `card_last_four`, `expiry_month`, `expiry_year`; `app/account/settings/page.tsx` meminta `method_type`, `card_number`, `card_holder`, `card_brand`, `expiry_date`. |
| API metode pembayaran (`saved_payment_methods`) | Tidak ditemukan pada SQL | API route memakai tabel ini; hanya mungkin berfungsi bila ada objek database di luar repository. |
| Alamat checkout (`user_profile_entries`) | Tidak ditemukan pada SQL | Checkout meminta tabel ini; hasil error tidak digunakan untuk menghentikan halaman. Tipe TypeScript bukan bukti tabel runtime. |
| Security event (`audit_logs`) | Tidak ditemukan pada SQL | `logSecurityEvent()` mencoba insert dan menangkap error; event tidak tersimpan pada schema yang disediakan. `admin_audit_log` adalah tabel berbeda dan tidak menjadi pengganti otomatis. |
| `decrement_stock` RPC | Tidak ditemukan pada SQL | Helper `deductStock()` memanggil RPC tersebut, tetapi tidak ditemukan pemanggil helper atau definisi SQL; bukan jalur pengurangan stok yang dipakai oleh `createOrderAction()`. |
| `pg_extension` / `sql` RPC | Tidak ditemukan sebagai fungsi aplikasi | Route pemeriksaan cron memanggil `pg_extension`, mengabaikan error hasil RPC, lalu hanya mengembalikan instruksi SQL manual. Tidak ada status cron runtime yang dibuktikan. |
| `categories`, `coupons`, `coupon_usage`, `shipping_methods`, `user_sessions` | Tidak ditemukan pemanggilan tabel literal pada aplikasi yang dipetakan | Jangan dianggap dapat dihapus: bisa dipakai di luar repository atau deployment. `products.category` dan konstanta shipping aplikasi tampak menjadi sumber yang digunakan pada jalur yang diperiksa. |

Kesenjangan di atas dapat merupakan objek deployment yang dibuat manual, tetapi tidak ada bukti repo untuk mengonfirmasinya. Sebelum migrasi, pemilik harus membandingkan schema runtime dengan semua pemanggilan di aplikasi; jangan membuat tabel spekulatif atau mengubah kolom tanpa memastikan sumber data dan kontrak UI.

## I. Integritas alur order dan stok

`CheckoutForm` mengirim `total` dan harga item hasil hitung client ke `createOrderAction()`. Action memeriksa batas numerik total, tetapi tidak mengambil ulang harga/discount dari `products` untuk menghitung total. Nilai yang diterima kemudian ditulis langsung ke `orders.total_price` dan `order_items.price`; email konfirmasi juga memakai nilai yang sama. Ini menghasilkan order bernilai buatan pengguna.

Setelah order dibuat, action membaca stok produk dan melakukan UPDATE dengan client sesi pengguna. Policy produk yang tersedia hanya memberi UPDATE admin/service role. Error update hanya dicatat dan pemrosesan order tetap dilanjutkan. Dengan grants/policy skrip ini, pelanggan biasa dapat membuat order tanpa pengurangan stok. `validateStock()` di client bukan kontrol server-side dan dapat berlomba dengan checkout lain.

Tidak ada transaksi/RPC yang mengikat pembuatan order, line item, validasi harga/stock, dan pengurangan stock sebagai satu operasi. Urutan kompensasi saat item gagal menghapus order, tetapi tidak membuktikan atomisitas untuk semua langkah.

## J. Performa, indeks, dan data lifecycle

Belum ada row count, statistik pemakaian index, query plan, atau database runtime untuk mengukur performa. Kandidat redundansi yang terlihat secara statis:

- `idx_users_email`, `idx_products_slug`, `idx_categories_slug`, `idx_coupons_code`, dan `idx_user_sessions_token` mengulang kolom yang sudah memiliki unique constraint/index.
- `idx_cart_user_product` dan `idx_wishlist_user_product` sama dengan unique composite constraint masing-masing.
- Beberapa index satu kolom adalah prefix index lain, misalnya `idx_reviews_user_id` terhadap unique `(user_id, product_id)`; kebutuhan nyata harus diperiksa sebelum dihapus.

Jangan menghapus index hanya dari inspeksi statis. Ukur `pg_stat_user_indexes` dan query plan di database staging terlebih dahulu. `user_sessions.session_token` disimpan sebagai teks unik; tidak ditemukan pemakaian tabel ini oleh aplikasi. Jika tabel tersebut menyimpan bearer token aktif di deployment, desain perlu ditinjau agar token tidak tersimpan dalam bentuk yang dapat digunakan.

`verification_logs` dan `auth_logs` menyimpan email/IP/user-agent. RLS membatasi pembacaan dalam skrip, tetapi tidak ada kebijakan retensi/penghapusan log pada SQL yang ditemukan.

`login_history` dan `password_history` mengizinkan authenticated INSERT untuk `user_id` sendiri. Karena tabel hanya menyimpan timestamp dan tidak memvalidasi bahwa insert berasal dari peristiwa login/perubahan password tepercaya, user dapat membuat catatan riwayat sendiri; jangan memperlakukan data ini sebagai audit log yang tidak dapat dipalsukan.

## K. Perbedaan dan risiko urutan migrasi

- README `script/sql/README.md` mendeskripsikan langkah 1–8 dan menyebut 1–6 sebagai setup inti; tidak menyebut `sql2/` maupun migrasi 09–15.
- Snapshot `sql2/02_tables_core.sql` memuat kolom alamat terstruktur, `image_urls`, `discount_price`, `orders.notes`, `login_history`, dan `password_history`; pada `sql/`, beberapa perubahan tersebut berada di migrasi terpisah.
- `sql/11.2_update.sql` dan `sql/11_add_product_images_array.sql` mengulangi penambahan `image_urls`/`discount_price`.
- `sql2/07_admin_setup.sql` menggabungkan provisioning admin produksi (default `admin@hikaru.jp`) dengan seed testing. Berbeda dari README `sql/`, yang memisahkan seed dan setup admin.
- Seed guard pada `sql/07_seed_data.sql` dan `sql2/07_admin_setup.sql` menganggap email berakhiran `hikaru.jp` bukan admin production (`email not like '%hikaru.jp'`). Admin production dengan domain tersebut tidak memicu guard, sehingga seed sample dapat lanjut.
- `04_functions.sql` di kedua set menghapus lalu membuat ulang publication `supabase_realtime` dan hanya menambahkan lima tabel. Bila publication aktif berisi tabel lain, langkah ini membuang keanggotaan tersebut.
- `09_update_shipping_structure.sql` mengubah data order yang tidak valid menjadi `standard` dan mengisi carrier default; migrasi ini memodifikasi data jika dijalankan, sehingga perlu preview/backup di staging.

Perbedaan tersebut tidak membuktikan bahwa data production saat ini salah; ia menunjukkan dokumentasi dan sumber migrasi belum cukup untuk merekonstruksi schema deployment dengan pasti.

## L. Temuan terkonfirmasi

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `app/actions/orders.ts` | 22-23, 32, 58-60, 88-116 | Checkout menyimpan `totalPrice` dan `item.price` dari pemanggil tanpa mengambil ulang harga produk; pelanggan dapat membuat order dengan total/line price yang dimanipulasi. | 10/10 |
| 2 | 🟡 MEDIUM | `script/sql/05_rls_policies.sql` | 162-178, 195-223; grants `04_functions.sql:680-683`, `10_update.sql:38-51` | Policy `FOR ALL` dan grants order membolehkan pengguna mengubah/menghapus order miliknya sendiri; line item order sendiri dapat ditambahkan melalui INSERT dengan harga dari pengguna. | 9/10 |

### Temuan 1 — harga checkout tidak dihitung pada trusted boundary

**Dampak:** row order dan email konfirmasi dapat merepresentasikan total/harga palsu; validasi hanya membatasi total ke rentang `>0` dan `<=1,000,000`. Browser dapat mengubah argumen server action. Dampak pembayaran/fulfillment aktual bergantung pada proses operasional berikutnya, tetapi nilai order yang salah terbukti dari alur sumber.

**Perbaikan minimal yang disarankan:** pada server, validasi item/kuantitas terhadap cart dan produk aktif; hitung ulang harga dasar/diskon, pajak, ongkir, dan total dari sumber tepercaya. Abaikan nilai harga/total dari client. Gabungkan validasi stok dan penulisan order dalam operasi atomik.

**Regresi:** kirim total rendah serta harga item nol/berbeda dari database melalui pemanggilan action; pastikan server menolak atau menghasilkan total otoritatif. Uji perubahan harga dan stok antara halaman checkout dan submit.

### Temuan 2 — pelanggan dapat mengubah status/total dan menghapus order miliknya

**Dampak:** pelanggan dapat memanipulasi status (termasuk status yang dipakai laporan revenue), total, alamat, dan detail order sendiri, serta menghapus catatan order. Cakupan terbatas pada order milik aktor karena policy memeriksa `user_id = auth.uid()`; akses lintas pengguna tidak dibuktikan.

**Perbaikan minimal yang disarankan:** pisahkan operasi peran. Beri customer SELECT/INSERT yang diperlukan saja; status/perubahan fulfillment dan penghapusan hanya melalui server action/RPC tepercaya dengan pemeriksaan transisi. Pertahankan jalur cancel-request yang memang ada tanpa memberi hak UPDATE generik pada semua kolom. Tinjau grants dan RLS `order_items` dengan mempertimbangkan rollback/checkout yang sekarang memakai sesi pengguna.

**Regresi:** melalui role `authenticated`, uji owner/non-owner untuk SELECT/INSERT/UPDATE/DELETE order dan item; pastikan owner tidak dapat menaikkan status, mengganti total, mengubah alamat, atau menghapus order, sementara alur cancel resmi dan admin tetap berfungsi.

## M. Kandidat yang memerlukan validasi deployment

| Kandidat | Bukti sumber | Fakta yang belum diketahui | Validasi aman |
|---|---|---|---|
| Eskalasi role lewat metadata signup | `script/sql/04_functions.sql:334-346,453-457`; signup UI/action di `app/auth/sign-up/page.tsx:42` dan `app/actions/auth-actions.ts:470-474`; layout membaca metadata di `app/admin/layout.tsx:22-32` | Apakah signup Auth publik aktif dan apakah klien dapat mengirim `raw_user_meta_data.role` pada proyek yang dipakai. Signup action repository sendiri hanya mengirim `name`. | Pemilik memeriksa Auth provider settings dan trigger/schema runtime tanpa mengubah data; jika perlu, uji dummy account pada project Supabase staging terisolasi. Pastikan `role=admin` dari metadata tidak memberi role admin dan hanya provisioning tepercaya dapat mengubah role. |
| Cron cleanup aktif dan aman | Definisi `script/sql/06_cron_automation.sql:22-200`; route terpisah `app/api/cron/cleanup-unverified/route.ts` | Status job aktual, pemanggil eksternal, interval yang disetujui, serta perilaku delete Auth di environment deployment. | Pemilik memeriksa job dan scheduler melalui console/config secara read-only; uji ambang 4/5 menit menggunakan akun dummy pada staging. Jangan mengirim request ke production atau mengganti kontrak cron tanpa pemilik. |
| Objek runtime yang tidak ada pada SQL | `saved_payment_methods`, `user_profile_entries`, `audit_logs`, dan kolom metode pembayaran tidak ditemukan di skrip | Apakah objek dibuat manual atau melalui migrasi di luar repository. | Bandingkan schema metadata runtime melalui akses resmi read-only dan cocokkan migration history; jangan mengasumsikan table runtime hilang sebelum pemeriksaan itu. |

## N. Rencana perbaikan prioritas

| Prioritas | Cakupan perubahan | Alasan / risiko | Pengujian regresi |
|---|---|---|---|
| P0 | Hilangkan kepercayaan pada `raw_user_meta_data.role` saat membuat profil; pastikan role admin hanya berasal dari provisioning yang terautentikasi. Gunakan role database tepercaya pada gate admin UI. | Kandidat eskalasi dapat memberi akses penuh bila signup publik menerima metadata. Jangan menganggap setting Auth deployment sudah diketahui. | Signup dummy dengan metadata `role=admin` harus tetap menjadi customer; role customer tidak dapat mengakses endpoint admin; provisioning resmi tetap dapat membuat admin. |
| P1 | Hitung semua harga/total order di server dari produk/aturan terkini; validasi item, kuantitas, status produk, diskon, ongkir, pajak, dan stok. | Mencegah manipulasi nilai order dan email/rekaman total. | Kasus harga/total client dimodifikasi, produk nonaktif, kuantitas invalid, diskon berubah, serta harga/stok berubah saat submit. |
| P1 | Batasi grants dan policies customer pada operasi order yang benar-benar diperlukan; buat perubahan status/fulfillment/delete melalui jalur tepercaya. | `FOR ALL` + grants memberi kontrol penuh atas order sendiri. | Matriks RLS role anon/customer/admin/service; owner dan non-owner; cancel flow; admin fulfillment; upaya update/delete langsung. |
| P1 | Buat pengurangan stok dan pencatatan order atomik di server/database; jangan menelan error UPDATE. Tentukan satu implementasi RPC bila memang dipakai, lalu hapus/ubah helper yang tidak terpakai hanya setelah audit caller. | Policy produk menolak update stok customer, tetapi checkout tetap sukses. Ada risiko overselling dan RPC `decrement_stock` belum didefinisikan. | Checkout normal mengurangi stok; kegagalan rollback seluruh transaksi; dua checkout bersamaan tidak membuat stok negatif/oversold. |
| P2 | Tetapkan satu sumber schema/migrasi dan migration ledger; rekonsiliasi `sql/` vs `sql2/`, lalu dokumentasikan urutan 09–15. Cocokkan kontrak `payment_methods`, `saved_payment_methods`, `user_profile_entries`, `audit_logs`, `discount_price`, dan `orders.notes` dengan aplikasi/runtime. | Mengurangi kegagalan fitur dan risiko menjalankan seed/admin/migrasi dengan set yang salah. Jangan menambah tabel tanpa konfirmasi objek runtime dan kebutuhan data. | Setup baru disposable dari awal; migrasi upgrade pada salinan staging; jalankan semua query fitur terkait; uji rerun idempotency tanpa kehilangan data. |
| P2 | Putuskan secara eksplisit kebijakan cleanup dan satu scheduler otoritatif; tinjau ambang 5 menit, secret/HTTP method, penghapusan Auth, dan log. | SQL cron dan endpoint API adalah dua mekanisme berbeda; deployment caller/cron belum diketahui. | Akun dummy terverifikasi/tidak terverifikasi pada batas waktu; admin exclusion; error delete; job duplikat; jangan menguji production. |
| P3 | Ganti seed guard berbasis suffix email dengan pemisahan environment/proyek yang eksplisit; pisahkan script seed dari provisioning admin. | Guard saat ini dapat melewatkan admin production `@hikaru.jp`; `sql2/07` memiliki provisioning admin aktif sebelum seed. | Jalankan guard pada fixture domain test dan production; pastikan seed menolak project production sebelum perubahan data. |
| P3 | Pertahankan publication Realtime yang sudah ada dan ubah hanya daftar tabel yang memang dikelola; ukur kandidat index sebelum menghapus. | Drop publication dapat menghapus subscription table yang dikelola sistem lain; redundansi index belum dibuktikan lewat statistik. | Bandingkan publication sebelum/sesudah pada staging; uji realtime fitur; ukur query plan dan statistik index sebelum perubahan. |

## O. Validasi akhir dan batasan

- Tidak ada source, SQL, schema, dependency, data, atau deployment yang diubah. Tidak ada query database atau migration yang dijalankan.
- Tidak ada pengujian runtime yang dilakukan karena lingkungan database disposable dan koneksi resmi tidak tersedia. Hasil di atas adalah pemeriksaan statis dan pemetaan sumber.
- **Temuan terkonfirmasi:** 2 (keduanya MEDIUM, integritas order).
- **Kandidat menunggu validasi deployment:** role metadata/signup, status cron, objek schema di luar repository.
- **Isu fungsional/operasional:** pengurangan stok gagal pada policy saat ini; perbedaan schema aplikasi; seed guard; rebuild publikasi; dokumentasi urutan migrasi tidak lengkap.
- Langkah berikutnya yang aman adalah pemilik proyek memvalidasi konfigurasi Auth/cron/schema pada staging atau akses read-only resmi sebelum implementasi. Tidak ada klaim bahwa database production sudah diperbaiki atau bahwa cron aktif.
