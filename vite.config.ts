import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import vercel from './vercel.json' with { type: 'json' }

// `vite preview` answers like Vercel, so that a blocked request shows up before publishing.
const headers = Object.fromEntries(vercel.headers[0]!.headers.map(({ key, value }) => [key, value]))

export default defineConfig({ plugins: [react()], test: { css: true }, preview: { headers } })
