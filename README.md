# Clarity Plus Preview

Static deploy of Clarity 2.0 from zip (preview only).

## Deployment

GitHub Pages serves the files from the repository root. Cloudflare Workers uses the
same root as its static asset directory through `wrangler.jsonc`.

Run `npm run build` to validate the Workers deployment bundle without publishing it.
