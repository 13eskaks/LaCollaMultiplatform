/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@lacolla/shared'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
    ],
  },
  async rewrites() {
    return []
  },
}

module.exports = nextConfig
