import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import fs from 'node:fs'
import { pageMeta, publicPaths, sitemapXml, withHead } from './src/data/seo'

// Keep the retired brand assets in the repo without serving them from the storefront.
const retiredPublicEntries = ['durian', 'rockstar'].flatMap(brand => [
    `${brand}-logo.png`,
    `catalogues/${brand}-catalogue`,
    `catalogues/${brand}-catalogue.pdf`,
    `editorial/${brand}`,
    `editorial/${brand}-mark.webp`,
    `editorial/${brand}-sheets.webp`,
]);
const isRetiredPublicAsset = (name: string) => retiredPublicEntries.some(entry => name === entry || name.startsWith(`${entry}/`));

function storefrontAssets(): Plugin {
    let outDir = '';
    let publicDir = '';
    return {
        name: 'homelia-storefront-assets',
        configResolved(config) {
            if (config.command === 'build') {
                publicDir = config.publicDir;
                outDir = path.resolve(config.root, config.build.outDir);
            }
        },
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                const name = (req.url ?? '').split('?')[0].replace(/^\/+/, '').replace(/^public\//, '').toLowerCase();
                if (!isRetiredPublicAsset(name)) return next();
                res.statusCode = 404;
                res.end('Not found');
            });
        },
        closeBundle() {
            if (!publicDir || !outDir || !fs.existsSync(outDir)) return;
            for (const entry of retiredPublicEntries) {
                fs.rmSync(path.join(outDir, entry), { recursive: true, force: true });
            }
            fs.cpSync(publicDir, outDir, {
                recursive: true,
                filter: source => !isRetiredPublicAsset(path.relative(publicDir, source).split(path.sep).join('/')),
            });
        },
    };
}

// After the build, write one HTML file per public page with its own title, description,
// canonical link and structured data, plus sitemap.xml. The app still boots from the same
// script, so each file behaves exactly like index.html in the browser.
function pageHtml(): Plugin {
    let outDir = 'dist';
    return {
        name: 'homelia-page-html',
        apply: 'build',
        configResolved(config) { outDir = path.resolve(config.root, config.build.outDir); },
        closeBundle() {
            const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
            for (const page of publicPaths()) {
                const html = withHead(template, pageMeta(page));
                // "/catalog" becomes catalog/index.html, which Vercel serves at /catalog. Folder style
                // (rather than cleanUrls) leaves real .html files such as Google's verification file alone.
                const file = page === '/' ? 'index.html' : `${page.slice(1)}/index.html`;
                fs.mkdirSync(path.dirname(path.join(outDir, file)), { recursive: true });
                fs.writeFileSync(path.join(outDir, file), html);
            }
            fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemapXml());
        },
    };
}

export default defineConfig({
    plugins: [react(), storefrontAssets(), pageHtml()],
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
        copyPublicDir: false, // storefrontAssets copies only public storefront files.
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
