# Clarity Plus Preview

Static deploy of Clarity 2.0 from zip (preview only).

## Deployment

Vercel, Cloudflare Workers, and GitHub Pages all serve `dist/`. Run `npm ci`
and `npx playwright install chromium`, then `npm test` to build the site and
verify navigation, PWA assets, security markup, and desktop plus mobile
layouts. The static build requires Node but does not require installing
Wrangler. To check Workers packaging without publishing, run `npm ci` then
`npm run check:workers`.

GitHub Pages must be enabled once in repository settings (Build and deployment
source: GitHub Actions). The workflow token cannot create the Pages site, so
the deploy job runs only after that setting exists.

Put additional approved public pages and assets in `public/` to include them
in the output. Do not put private documents or unapproved drafts there.
