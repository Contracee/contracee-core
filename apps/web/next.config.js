/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@contrace/ui', '@contrace/sdk'],
  experimental: {
    appDir: true,
  },
}

module.exports = nextConfig
