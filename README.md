<div align="center">

# HIKARU BOUKEN (光る冒険)

**Platform E-Commerce Modern untuk Peralatan Petualangan Luar Ruangan**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

*Dikembangkan sebagai proyek universitas fungsional yang menerapkan standar pengembangan perangkat lunak dunia nyata.*

</div>

---

## KONSEP BRANDING

Hikaru Bouken (光る冒険) diterjemahkan sebagai "Petualangan yang Bersinar" dalam bahasa Jepang. Platform ini dirancang dengan estetika peralatan luar ruangan yang modern, minimalis, dan premium, memadukan fungsionalitas perdagangan elektronik dengan identitas visual yang kuat.

### Elemen Bahasa Jepang
- **冒険 (Bouken)** — Petualangan
- **山 (Yama)** — Gunung
- **道 (Michi)** — Jalan
- **旅 (Tabi)** — Perjalanan

---

## SPESIFIKASI TEKNOLOGI

| Kategori | Teknologi | Deskripsi |
| :--- | :--- | :--- |
| **Frontend** | Next.js 16 | Framework React dengan App Router |
| | React 19.2 | Pustaka UI Utama |
| | Tailwind CSS 4 | Penataan berbasis utilitas |
| | ShadCN UI | Koleksi komponen UI berkualitas tinggi |
| | TypeScript | Pengembangan berbasis tipe data aman |
| **Backend** | API Routes | Titik akhir RESTful melalui Next.js |
| | Server Actions | Mutasi data dan pengiriman formulir aman |
| | Middleware | Manajemen sesi dan proteksi otentikasi |
| **Database** | Supabase | Database PostgreSQL & Backend-as-a-Service |
| | Supabase Auth | Otentikasi Email dan Kata Sandi |
| | RLS | Row Level Security untuk kontrol akses data |
| **Peralatan** | Sonner & Lucide | Notifikasi toast dan sistem ikonografi |
| | Zod | Validasi skema dan formulir |

---

## SISTEM DESAIN

Sistem desain menggunakan kontras tinggi dan warna aksen yang berani untuk memandu interaksi pengguna.

### Palet Warna
- **Primary:** `#E10600` (Aksen Merah) — Digunakan untuk tombol aksi, sorotan, dan elemen penting.
- **Background (Terang):** `#FFFFFF` — Permukaan bersih dan minimalis.
- **Background (Gelap):** `#000000` — Kontras yang elegan.
- **Borders:** `#E5E5E5` (Terang) / `#333333` (Gelap).

### Tipografi
- **Headings:** `Outfit` (Modern dan bersih).
- **Body:** `Inter` (Profesional dan mudah dibaca).
- **Code/Mono:** `Geist Mono` (Digunakan untuk elemen teknis).

### Komponen UI
- Tata letak produk berbasis kartu dan sistem grid.
- Animasi transisi dan efek hover yang halus.
- Sistem notifikasi real-time untuk umpan balik pengguna.

---

## STRUKTUR DIREKTORI

```text
HIKARU-BOUKEN
 ┣ app          # Next.js App Router (Halaman, Layout, API Routes)
 ┣ components   # Komponen UI (ShadCN dan Custom UI)
 ┣ actions      # Server Actions untuk mutasi database
 ┣ lib          # Utilitas, Skema Zod, Tipe Data, Konfigurasi
 ┣ scripts      # Migrasi database dan data awal (seed)
 ┗ middleware.ts # Middleware untuk Otentikasi dan Routing