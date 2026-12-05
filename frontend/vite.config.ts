import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: [
            { find: '@', replacement: path.resolve(import.meta.dirname, './src') },
            // Legacy PDF.js keeps the catalogue viewer working on older Safari and Chrome
            { find: /^pdfjs-dist$/, replacement: 'pdfjs-dist/legacy/build/pdf.mjs' },
            { find: /^pdfjs-dist\/web\/pdf_viewer\.mjs$/, replacement: 'pdfjs-dist/legacy/web/pdf_viewer.mjs' },
        ],
    },
    server: {
        allowedHosts: true,
    },
    build: {
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        // Split vendor libraries
                        { name: 'vendor-react', test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
                        { name: 'vendor-icons', test: /[\\/]node_modules[\\/]lucide-react[\\/]/ },
                        // Split large page components
                        { name: 'admin', test: /[\\/]src[\\/]pages[\\/]admin[\\/]/ },
                        { name: 'dealer', test: /[\\/]src[\\/]pages[\\/]dealer[\\/]/ },
                    ],
                },
            },
        },
    },
})
