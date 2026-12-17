# design

## Automatic sitemap updates

The admin panel writes product data to the Cloudflare Worker and R2 catalog. To let
the Worker publish the matching `sitemap.xml` to this repository:

1. Create a GitHub fine-grained personal access token limited to `LiannaXpixel/design`
   with **Contents: read and write** permission.
2. In Cloudflare, open the Worker settings and add the token as a secret named
   `GITHUB_TOKEN`. Do not put the token in this repository or in `admin.html`.
3. Deploy the updated Worker, sign in at `/admin.html`, and use **Sync sitemap now**
   once to publish the current catalog.

After setup, saving or deleting a product updates `sitemap.xml` on the `main` branch.
GitHub Pages then publishes the updated sitemap. If GitHub is temporarily unavailable,
the admin panel reports the sync failure and the manual sync button can retry it.
The optional Worker variables `GITHUB_REPOSITORY` and `GITHUB_BRANCH` default to
`LiannaXpixel/design` and `main`.

## Server-rendered product pages

The Worker renders `/product.html?id=...` from the R2 catalog, including SEO metadata,
product content, images, and Product JSON-LD. Products with a same-site static `.html`
`detailUrl` are permanently redirected to that page instead; leave `detailUrl` blank in
the admin panel to use SSR.

To send product-page requests through the Worker, add the Worker route
`shopliannax.com/product.html*` in Cloudflare and ensure the domain's DNS record is
proxied through Cloudflare. Without this route, GitHub Pages will continue serving its
static loading shell instead of the Worker-rendered response.
