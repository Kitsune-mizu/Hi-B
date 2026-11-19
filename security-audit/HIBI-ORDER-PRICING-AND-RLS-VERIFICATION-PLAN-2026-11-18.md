# Verifikasi Mendalam Order Pricing dan RLS

**Tanggal:** 2026-11-18
**Target:** `A:\Hibi` — `main`, source ref `257e22a`
**Jenis:** verifikasi statis read-only dan implementation plan
**Batas:** tidak ada source/SQL/RLS/database/dependency yang diubah; tidak ada query database, pengujian runtime, deployment, commit, atau push.

Laporan ini memperdalam dua temuan MEDIUM pada [laporan audit database](HIBI-DATABASE-AUDIT-2026-11-18.md). Verifikasi mengikuti alur cart → checkout → order → payment serta seluruh grants/policies pada `orders` dan `order_items` di kedua set SQL. Hasilnya mengonfirmasi kedua temuan dengan satu batasan penting: customers tidak memiliki grant eksplisit UPDATE/DELETE pada `order_items` dalam skrip yang diperiksa, meskipun policy-nya `FOR ALL`.

## 1. Kesimpulan

1. **Harga/total order tidak otoritatif di server action.** Nilai total, harga per item, quantity, dan alamat dikirim dari client lalu disimpan. Server action tidak mengambil ulang cart/produk untuk menghitung total. Harga produk paling tepercaya yang tersedia di repo adalah row `products` yang dikelola admin; hasil checkout yang ditampilkan client bukan sumber otoritatif.
2. **Customer dapat mengubah atau menghapus row `orders` miliknya sendiri melalui API database langsung** bila grants/policies dari skrip ini adalah yang efektif. Ini mencakup total, alamat, metode pembayaran, dan status yang diizinkan constraint—termasuk `delivered`. Customer juga dapat INSERT line item pada order sendiri dengan harga dan quantity pilihannya.
3. **Payment settlement tidak dapat diverifikasi dari repository.** Tidak ditemukan kolom status pembayaran atau alur gateway. UI admin menampilkan “PAID” untuk metode `card`; itu tidak membuktikan transaksi telah diselesaikan. Jangan mengubah konsep status pembayaran sebelum pemilik mengonfirmasi integrasi eksternal dan business flow.
4. Admin status/delete routes dan cancel routes memiliki pemeriksaan yang sesuai pada jalur aplikasinya; pemeriksaan tersebut **tidak membatasi** direct database requests yang masih diizinkan grants/RLS.

## 2. Temuan dan bukti

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | `app/actions/orders.ts` | 32-121; pemanggil `components/checkout/checkout-form.tsx:197-230` | Harga item, quantity, dan total yang berasal dari client disimpan tanpa perhitungan ulang/validasi penuh pada server. | 10/10 |
| 2 | 🟡 MEDIUM | `script/sql/05_rls_policies.sql` | 162-181, 195-226; grants `script/sql/04_functions.sql:680-683` dan `script/sql/10_update.sql:38-51` | Customer dapat mengubah/menghapus order sendiri dan menambahkan line item dengan nilai arbitrer melalui akses database langsung. | 9/10 |

### Temuan 1 — harga, quantity, dan total dikendalikan pemanggil client

#### Alur yang diverifikasi

1. [checkout/page.tsx](../app/checkout/page.tsx:73) mengambil cart dengan relasi `products`, membaca harga/discount, dan menghitung subtotal serta total pada render halaman. Perhitungan ini terjadi sebelum pemanggilan server action.
2. [checkout-form.tsx](../components/checkout/checkout-form.tsx:197) membangun line items di client dari `cartItems`, memilih `discount_price` atau `price`, menjalankan validasi stok di UI, lalu mengirim `total`, line items, alamat, metode pengiriman, carrier, dan metode pembayaran ke action.
3. [orders.ts](../app/actions/orders.ts:32) menerima input tersebut. Action memeriksa autentikasi, item list kosong, metode pembayaran, format alamat sederhana, rentang total, shipping method, dan carrier. Ia tidak mengambil ulang cart, harga, diskon, atau ongkos kirim untuk menghitung nilai final.
4. Action menyimpan `params.totalPrice` ke `orders.total_price` dan menyimpan setiap `item.price`/`item.quantity` ke `order_items` (baris 88–121). Email konfirmasi juga menggunakan total dan harga item yang sama.
5. Setelah order tersimpan, action membaca stock produk, menghitung `Math.max(0, stock - quantity)`, lalu mencoba UPDATE lewat client sesi customer. Policy produk hanya memberi perubahan kepada admin/service role; jika UPDATE gagal, error dicatat tetapi order tetap dilanjutkan (baris 133–149).

#### Manipulasi yang dapat dilakukan

- **Harga produk dan diskon:** harga unit dikirim dari client. Action tidak memastikan harga sama dengan `products.price` atau diskon valid sesuai `products.discount_price`.
- **Quantity:** action menerima quantity dalam tiap item dan tidak membatasi terhadap quantity di cart atau current stock. Constraint database hanya mensyaratkan `quantity > 0`; quantity positif yang melebihi stok tidak ditolak server-side.
- **Pilihan/daftar item:** action hanya memerlukan daftar tidak kosong; tidak terbukti memeriksa bahwa tiap product ada di cart, aktif, unik, dan masih dapat dijual.
- **Ongkos kirim:** shipping method dan carrier divalidasi sebagai nilai yang dikenal, tetapi action tidak menghitung harga pengiriman dari pilihan itu.
- **Pajak:** total final datang dari client. `calculateTotal()` dan aturan pajak/pengiriman yang dipakai halaman bukan bagian dari validasi pada server action.
- **Total order:** rentang `>0` dan batas maksimum bukan validasi bahwa total cocok dengan item, diskon, pajak, atau shipping.
- **Alamat:** action hanya menguji jumlah baris alamat; alamat yang dikirim pemanggil menjadi nilai tersimpan.

Harga tepercaya yang tersedia dalam schema adalah `products.price` dan, jika aturan bisnis mengizinkan serta nilainya valid, `products.discount_price`. Row produk dapat dibaca publik untuk produk aktif, tetapi perubahannya dibatasi ke admin/service role. `products.tax_rate` juga tersedia di schema, sementara aturan pajak/ongkir yang berlaku harus dikonfirmasi sebelum dihitung ulang agar business logic saat ini tidak berubah tanpa sengaja.

**Dampak:** order, line items, dan email konfirmasi dapat berisi harga/quantity/total yang berbeda dari katalog dan cart. Ini dapat menyebabkan kekurangan pembayaran, fulfillment dengan nilai yang salah, atau overselling. Nilai order yang dimanipulasi terbukti dari jalur source; kerugian finansial aktual bergantung pada proses fulfillment/pembayaran yang tidak tersedia di repository.

### Temuan 2 — grants dan RLS memberi akses mutation luas pada order sendiri

#### Policies dan privileges dalam skrip

| Tabel | Anon | Customer authenticated | Admin authenticated | `service_role` |
|---|---|---|---|---|
| `orders` | Tidak ada grant CRUD eksplisit atau policy anon | SELECT/INSERT/UPDATE/DELETE; policy owner `FOR ALL` hanya membatasi `user_id = auth.uid()` | Grants yang sama; policy admin `FOR ALL` lintas order | ALL; policy `FOR ALL` |
| `order_items` | Tidak ada grant CRUD eksplisit atau policy anon | SELECT/INSERT; policy owner `FOR ALL` mensyaratkan order terkait dimiliki user | SELECT/INSERT; policy admin `FOR ALL`, tetapi skrip tidak memberi UPDATE/DELETE eksplisit | ALL; policy `FOR ALL` |

Sumber utama:

- `script/sql/05_rls_policies.sql:162-181` — `orders_own`, `orders_admin`, service role.
- `script/sql/05_rls_policies.sql:195-226` — `order_items_own`, `order_items_admin`, service role.
- `script/sql/04_functions.sql:680-683` — grants authenticated pada kedua tabel.
- `script/sql/10_update.sql:38-51` — tambahan grant ALL pada `orders` dan policy admin; tidak menambah grant UPDATE/DELETE pada `order_items`.
- Padanan `sql2`: `05_rls_policies.sql:165-180,198-226` dan `04_functions_triggers_grants.sql:682-683`.

RLS `FOR ALL` tidak dengan sendirinya memberi table privilege; keduanya harus ada. Karena kedua set SQL memberi customer UPDATE/DELETE privileges pada `orders`, pemeriksaan `user_id` hanya mencegah lintas-owner. Ia tidak membatasi kolom yang dapat diubah atau transisi status. Customer dapat mengubah `total_price`, `shipping_address`, `payment_method`, dan status yang lolos constraint, atau menghapus row order. Status juga dibaca dashboard/analytics untuk menghitung revenue.

Untuk `order_items`, skrip hanya memberi customer SELECT/INSERT. Karena itu laporan ini **tidak** mengklaim bahwa customer dapat meng-update atau menghapus langsung line item dalam setup baru. Namun INSERT sendiri cukup untuk membuat item pada order miliknya dengan harga/quantity yang dipilih; constraint hanya memeriksa nilai nonnegatif/positif, bukan kecocokan produk, cart, stock, atau total order. Penghapusan order oleh owner dapat menghapus item melalui FK `ON DELETE CASCADE`.

#### Tabel lain yang terhubung ke order

| Tabel | Grants dan RLS | Hubungan / batas bukti |
|---|---|---|
| `coupon_usage` | Authenticated SELECT/INSERT saja (`04_functions.sql:686`; sql2 line 688); policy owner `FOR ALL` hanya memeriksa `user_id` (`05_rls_policies.sql:377-381`; sql2 `379-383`). Admin/service-role memiliki policy lebih luas. | `order_id` dan `user_id` adalah FK terpisah; tidak ada constraint/policy yang memastikan order tersebut dimiliki user. Tidak ditemukan pemanggil aplikasi. Bisa menghasilkan catatan kupon yang salah taut, tetapi konsumen/dampak runtime belum terbukti. |
| `reviews` | Authenticated SELECT/INSERT/UPDATE/DELETE (`04_functions.sql:684`; sql2 line 686); review publik dapat dibaca dan policy write `FOR ALL` owner hanya memeriksa `user_id` (`05_rls_policies.sql:312-332`; sql2 `314-334`). Admin/service-role memiliki policy lebih luas. | `order_id` nullable dan `ON DELETE SET NULL` (`02_tables_core.sql:135-143`; sql2 `169-177`). Aplikasi memiliki review caller, tetapi insert saat ini tidak menyertakan `order_id`; direct insert dapat mengaitkan review dengan order mana pun yang diketahui. Tidak ada pemeriksaan bahwa order dimiliki reviewer. Dampak hanya relevan jika `order_id` dimaksudkan sebagai bukti pembelian atau dipakai downstream. |

Kedua tabel terkait ini tidak mengubah dua temuan utama atau rencana inti. Jika kupon dipakai, buat pemakaian melalui operasi tepercaya yang memvalidasi kupon dan kepemilikan order. Jika `reviews.order_id` dimaksudkan untuk verified purchase, validasi kepemilikan order dan kesesuaian produk; jangan mengasumsikan syarat verified purchase jika itu bukan business rule.

#### Status pembayaran

Schema `orders` hanya memiliki `payment_method` (`card`/`cod`), bukan `payment_status`, `paid_at`, atau referensi settlement yang ditemukan. Customer dapat mengganti `payment_method` melalui privilege UPDATE order. Status transaksi eksternal tidak dapat ditentukan dari source. Admin UI menampilkan status “PAID” berdasarkan metode `card` ([realtime-orders-table.tsx](../components/admin/realtime-orders-table.tsx:838)); ini tidak cukup sebagai bukti pembayaran berhasil. Jangan menyimpulkan bahwa ada atau tidak ada payment gateway di luar repository.

#### Dampak dan cakupan admin/backend

- Customer tidak memperoleh akses ke order customer lain melalui owner policy.
- Dalam setup sesuai skrip, owner masih dapat mengubah status order sendiri menjadi nilai yang diterima schema, termasuk `delivered`, dan nilai tersebut berpengaruh pada laporan revenue yang menghitung order delivered (`app/api/admin/analytics/route.ts:50-58`).
- Admin status/delete routes memverifikasi role dari `public.users` sebelum operasi (`app/api/admin/orders/[id]/status/route.ts:20-37,91-99`; `app/api/admin/orders/[id]/route.ts:18-56`). Policy admin dan grants yang ada mendukung jalur tersebut.
- Customer cancel action/route memeriksa owner dan status yang boleh dibatalkan (`app/actions/orders.ts:251-279`; `app/api/orders/[id]/cancel-request/route.ts:21-74`). Policy generik tetap membolehkan direct UPDATE yang tidak melewati pemeriksaan transisi tersebut.
- Tidak ada admin caller yang ditemukan mengubah line items; tidak adanya customer UPDATE/DELETE grant tetap harus dipertahankan kecuali ada kebutuhan terverifikasi.

## 3. Rencana implementasi minimal

Urutan berikut mempertahankan cart, checkout, invoice, cancel-request, status admin, dan business rules yang sudah berlaku. **Belum ada perubahan yang dilakukan.**

### P0 — Tetapkan harga/total pada server

**Perubahan yang direncanakan**

1. Ubah input `createOrderAction` agar tidak menerima `totalPrice` atau `price` sebagai nilai otoritatif. Terima identifier/quantity yang dibutuhkan saja; ambil cart dan row produk terbaru pada server setelah memverifikasi user.
2. Gunakan harga produk database sebagai sumber harga. Terapkan diskon hanya menurut aturan `discount_price` yang disetujui; hitung pajak, shipping, free-shipping threshold, dan rounding memakai satu fungsi server-side yang dipakai saat persistensi.
3. Validasi item masih ada di cart, product aktif, quantity integer positif, quantity tidak melebihi cart/stock, dan tidak ada item duplikat/invalid. Re-check stok saat order dibuat, bukan hanya pada UI.
4. Validasi ulang payment method, shipping method/carrier, dan alamat pada server. Tetap pertahankan pilihan `card`/`cod` dan shipping yang valid; jangan mengubah tarif tanpa persetujuan business owner.
5. Lakukan pembuatan order, line items, dan reservasi/pengurangan stok sebagai satu transaksi server/database. Jika operasi gagal, order dan stock tidak boleh berada pada keadaan parsial. Hindari mengabaikan error UPDATE stock.

**Alasan / risiko:** nilai browser dapat diubah, dan stock UPDATE dengan sesi customer saat ini ditolak policy. Memindahkan validasi ke server saja belum cukup bila direct INSERT database tetap tersedia; langkah P1 berikutnya wajib dikerjakan sebelum klaim integritas tercapai.

**Pengujian regresi**

- Kirim `totalPrice` rendah/tinggi dan harga item nol/berbeda dari katalog; pastikan diabaikan atau request ditolak, dan row/email memakai hasil hitung server.
- Uji diskon valid, diskon sama/lebih besar dari harga, perubahan harga setelah halaman checkout dibuka, pajak, shipping method/carrier, dan ambang gratis ongkir.
- Uji quantity negatif, nol, pecahan, duplikat, lebih besar dari cart, melebihi stock, product tidak aktif/tidak ditemukan, serta product yang bukan milik cart.
- Uji race dua order untuk item dengan stock terbatas; tidak ada stock negatif atau order berlebih.
- Uji rollback ketika pembuatan line item atau pengurangan stock gagal.

### P1 — Batasi operasi customer pada `orders` dan `order_items`

**Perubahan yang direncanakan**

1. Customer tetap dapat membaca order sendiri, tetapi cabut UPDATE/DELETE generik pada `orders`. Cabut INSERT langsung bila order creation dipindahkan ke RPC/server operation tepercaya.
2. Batasi `order_items` customer ke SELECT; pindahkan INSERT ke operasi pembuatan order tervalidasi. Jangan memberi UPDATE/DELETE customer tanpa kebutuhan bisnis yang terverifikasi.
3. Pertahankan jalur cancel-request dengan prosedur sempit yang mengecek `auth.uid()`, kepemilikan order, status saat ini, dan transisi yang diperbolehkan. Jangan mempertahankan broad UPDATE hanya agar cancel tetap berfungsi.
4. Pertahankan policy/grants admin dan service role yang dibutuhkan admin status/delete workflows. Untuk operasi service-role, tetap lakukan verifikasi user/role server-side sebelum memanggilnya.
5. Tambahkan validasi transisi status pada titik tepercaya. Status order tidak boleh diubah menjadi `delivered` atau status fulfillment lain oleh customer.

**Alasan / risiko:** pembatasan hanya pada `user_id` mencegah akses lintas akun tetapi tidak melindungi integritas order milik sendiri. Menghapus grants tanpa mengalihkan insert/cancel ke jalur tepercaya dapat merusak checkout/cancel.

**Pengujian regresi**

- Jalankan matriks SELECT/INSERT/UPDATE/DELETE sebagai anon, customer owner, customer non-owner, admin, dan `service_role`, pada kedua skema SQL yang didukung.
- Customer owner tetap dapat membaca order sendiri; tidak dapat mengubah total/alamat/metode/status, menghapus order, atau membuat order/item langsung di luar operasi tervalidasi.
- Customer lain tidak dapat membaca atau mengubah order/item.
- Cancel-request yang sah tetap berjalan hanya dari status yang diizinkan; order delivered/processing yang tidak boleh dibatalkan tetap ditolak.
- Admin tetap dapat melihat semua order, mengubah status sesuai workflow, dan menghapus order yang memang boleh dihapus. Invoice/order details dan halaman riwayat tetap dapat membaca data sesuai owner.

### P1/P2 — Verifikasi payment workflow sebelum mengubah status pembayaran

**Perubahan yang direncanakan setelah konfirmasi pemilik**

- Identifikasi gateway, callback/webhook, dan pihak yang menjadi sumber bukti settlement. Jika ada, payment state hanya boleh diperbarui dari callback yang terverifikasi atau backend tepercaya, bukan dari customer update order.
- Jika tidak ada integrasi gateway, dokumentasikan arti `card`/`cod` dan status pembayaran manual sebelum mengubah UI “PAID” atau schema.
- Jangan menambah kolom, trigger, atau state machine payment sebelum kontrak eksternal dan kebutuhan audit/retensi disetujui.

**Pengujian regresi**

- Customer tidak dapat menandai pembayaran sukses atau mengubah status settlement melalui action/API/database.
- Callback/payment backend yang sah dapat merekam hasil satu kali secara idempotent.
- UI tidak melabeli order `card` sebagai paid sebelum bukti settlement tersedia; alur COD tetap mengikuti proses bisnis yang disetujui.

### P2 bersyarat — Validasi relasi order pada coupon/review

- Jika `coupon_usage` diaktifkan, pastikan operasi insert memeriksa bahwa coupon masih valid, order benar-benar milik `auth.uid()`, dan satu coupon tidak dapat dicatat berulang di luar aturan bisnis. Pertahankan baca riwayat kupon yang memang diperlukan customer.
- Jika `reviews.order_id` dipakai untuk verified purchase, pastikan order tersebut milik reviewer dan mengandung product yang direview. Bila review tidak mensyaratkan pembelian, pertahankan fitur saat ini dan jangan memakai field itu sebagai bukti pembelian.
- Uji insert yang menghubungkan order customer lain, order tanpa product terkait, coupon yang tidak berlaku, dan insert yang sah. Lakukan validasi hanya setelah business rule dan caller runtime dikonfirmasi; kedua tabel tidak ditemukan pada jalur checkout/payment yang dipetakan.

## 4. Batas verifikasi dan kondisi implementasi

- Hasil audit berlaku untuk SQL yang ada di repository. Grant, policy, trigger, dan schema runtime belum diperiksa melalui koneksi resmi; deployment dapat memiliki objek atau grants tambahan.
- Belum ada pembayaran gateway/status settlement di source yang diperiksa. Verifikasi pemilik diperlukan sebelum merancang state pembayaran.
- Tidak ada SQL atau test yang dijalankan karena instruksi membatasi tugas pada verifikasi dan rencana.
- Implementasi baru boleh dimulai setelah pemilik menyetujui rencana, mengonfirmasi business rules shipping/tax/payment, dan memverifikasi schema deployment. Tidak ada perubahan kode, SQL, database, dependency, commit, atau push pada tahap ini.
