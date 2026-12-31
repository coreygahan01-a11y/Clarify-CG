# Clarify GR static site for yourclarify.com

SEO-ready static copy of the live HubSpot page (https://248594811.hs-sites-na2.com/clarify-gr-grand-rapids-services), built to be hosted on Vercel at https://yourclarify.com/.

- `index.html`: page copy from the live HubSpot page, with canonical, Open Graph, and LocalBusiness/ProfessionalService + FAQ JSON-LD.
- `robots.txt`: allows all crawlers and points to the sitemap.
- `sitemap.xml`: lists https://yourclarify.com/.
- HubSpot tracking (`//js.hs-scripts.com/248594811.js`) stays on the page so visits still show in the Clarifygr portal.

This folder is not part of the repo's build (`scripts/build.mjs` copies only listed files), so it does not change the existing site or clarifyceg.com.

Images `clarify-gr-hero.webp` and `og-image.webp` are deployed with the site; they come from `clarify-gr/clarify-gr-hero.webp`.
