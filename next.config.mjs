/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    qualities: [75, 85, 90, 100],

    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },

      // Unsplash
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },

      // CloudFront
      {
        protocol: "https",
        hostname: "d1yutv2xslo29o.cloudfront.net",
      },

      // Google image thumbnail
      {
        protocol: "https",
        hostname: "encrypted-tbn0.gstatic.com",
      },

      // Google Drive
      {
        protocol: "https",
        hostname: "drive.google.com",
      },

      // Googleusercontent
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },

      // Cloudinary
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },

      // Supabase Storage
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },

      // AWS S3
      {
        protocol: "https",
        hostname: "*.amazonaws.com",
      },

      // Generic CloudFront
      {
        protocol: "https",
        hostname: "*.cloudfront.net",
      },

      // Imgur
      {
        protocol: "https",
        hostname: "i.imgur.com",
      },

      // Discord CDN
      {
        protocol: "https",
        hostname: "cdn.discordapp.com",
      },

      // GitHub raw images
      {
        protocol: "https",
        hostname: "raw.githubusercontent.com",
      },

      // Shopify CDN
      {
        protocol: "https",
        hostname: "cdn.shopify.com",
      },
    ],
  },

  env: {
    NEXT_PUBLIC_SUPABASE_URL:
      process.env.NEXT_PUBLIC_SUPABASE_URL,

    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,

    SUPABASE_SERVICE_ROLE_KEY:
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  },
};

export default nextConfig;