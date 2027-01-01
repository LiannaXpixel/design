const CURRENCY = "USD";
const DOWNLOAD_EXPIRY = 3600;
const CATALOG_KEY = "catalog.json";
const SESSION_TTL = 4 * 60 * 60;
const SITE_URL = "https://shopliannax.com";
const WORKER_URL = "https://plata-shopliannax.slleek-estetique.workers.dev";

const LEGACY_PRODUCTS = [
  {
    id: "beard-20",
    name: "20 REALISTIC BEARD OVERLAYS – 4K PNG TRUE ALPHA",
    description: "20 realistic beard overlay PNGs in 4K resolution with true alpha transparency. Perfect for photo editing, digital art, retouching, and character design.",
    amount: "14.50",
    currency: "USD",
    file: "20-Realistic-Beard-Overlays-4K-PNG-True-Alpha.rar",
    images: [
      "realistic-beard-overlays-4k-png-assets.png",
      "realistic-beard-overlays-true-alpha-preview.png",
      "realistic-beard-overlay-alpha-transparency-preview.png"
    ],
    detailUrl: "20-Realistic-Beard-Overlays-4K-PNG-True-Alpha.html",
    active: true
  },
  {
    id: "eyebrows-35",
    name: "35 Realistic Eyebrows Pack",
    description: "35 high-quality eyebrow PNGs with true alpha transparency and realistic detail. Designed for digital artists, character creators, photo editing, and content creation. Compatible with Photoshop, Procreate, and other editing software.",
    amount: "13.99",
    currency: "USD",
    file: "36 Brows set width 3000 X 500 png.rar",
    images: [
      "35-realistic-eyebrows-pack-true-alpha.png",
      "35-realistic-eyebrows-true-alpha-preview.png",
      "35-realistic-eyebrows-character-preview.png"
    ],
    detailUrl: "realistic-eyebrows-asset.html",
    active: true
  },
  {
    id: "solene-skin",
    name: "Solene • Lelutka EvoX & Body Skin Templates PSD • 5 Tones Full Perm",
    description: "Lelutka EvoX and body skin templates in 5 tones, supplied as PSD files with full permissions.",
    amount: "11.00",
    currency: "USD",
    file: "Solene Lelutka EvoX Skin psd.psd",
    images: ["solene-image-1.jpg", "solene-image-2.jpg", "solene-image-3.jpg"],
    detailUrl: "Solene-Lelutka-EvoX-Body-Skin-Templates.html",
    active: true
  },
  {
    id: "evox-templates",
    name: "Lelutka EvoX Skin Templates – 5 Tones",
    description: "Lelutka EvoX skin templates in five tones for Second Life creators.",
    amount: "11.99",
    currency: "USD",
    file: "Evox Lelutka 2026.psd",
    images: ["evox-templates-image-1.jpg", "evox-templates-image-2.jpg", "evox-templates-image-3.jpg"],
    detailUrl: "Lelutka-Evox-Skin-Templates-5-Tones.html",
    active: true
  }
];

const encoder = new TextEncoder();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

function cleanProductText(value) {
  return String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\[([^\]]+)\]\((?:https?:\/\/[^)\s]+)\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function productSeoTitle(name) {
  const suffix = " | ShopLiannaX";
  const maxNameLength = 60 - suffix.length;
  let title = cleanProductText(name);
  if (title.length > maxNameLength) {
    title = title.slice(0, maxNameLength - 1);
    const lastSpace = title.lastIndexOf(" ");
    if (lastSpace > 20) title = title.slice(0, lastSpace);
    title = title.replace(/[\s,;:.-]+$/, "") + "…";
  }
  return title + suffix;
}

function productSeoDescription(product) {
  const parts = [product.shortDescription, product.description, product.longDescription]
    .map(cleanProductText)
    .filter(Boolean);
  const description = [...new Set(parts)].join(" ");
  if (description.length <= 160) return description || "Explore this premium digital product from ShopLiannaX.";
  let shortened = description.slice(0, 157);
  const lastSpace = shortened.lastIndexOf(" ");
  if (lastSpace > 115) shortened = shortened.slice(0, lastSpace);
  return shortened.replace(/[\s,;:.-]+$/, "") + "…";
}

function productHeading(name) {
  let heading = cleanProductText(name);
  if (heading.length <= 55) return heading;
  heading = heading.slice(0, 54);
  const lastSpace = heading.lastIndexOf(" ");
  if (lastSpace > 25) heading = heading.slice(0, lastSpace);
  return heading.replace(/[\s,;:.-]+$/, "") + "…";
}

function productImageUrl(value) {
  const image = String(value || "").trim();
  if (!image) return "";
  if (image.startsWith("product-images/")) {
    return SITE_URL + "/asset?key=" + encodeURIComponent(image);
  }
  try {
    const url = /^https?:\/\//i.test(image)
      ? new URL(image)
      : new URL(image, SITE_URL + "/");
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function productStaticDetailUrl(value) {
  const detailUrl = String(value || "").trim();
  if (!detailUrl) return "";
  try {
    const decoded = decodeURIComponent(detailUrl);
    if (decoded.split(/[/?#]/).some(part => part === "." || part === "..")) return "";
    const url = new URL(detailUrl, SITE_URL + "/");
    if (url.origin !== SITE_URL || url.search || url.hash ||
        !url.pathname.toLowerCase().endsWith(".html") ||
        url.pathname.toLowerCase() === "/product.html") return "";
    return url.href;
  } catch {
    return "";
  }
}

function renderProductDescription(value) {
  const lines = String(value || "").replace(/\r\n?/g, "\n").split("\n");
  const output = [];
  let paragraph = [];
  let listOpen = false;
  const appendText = text => {
    const pattern = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<]+)/gi;
    let html = "";
    let lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      html += escapeHtml(text.slice(lastIndex, match.index));
      const markdown = Boolean(match[1] && match[2]);
      const rawUrl = markdown ? match[2] : match[3];
      const href = markdown ? rawUrl : rawUrl.replace(/[),.!?]+$/, "");
      const label = markdown ? match[1] : href;
      try {
        const url = new URL(href);
        if (["http:", "https:"].includes(url.protocol)) {
          html += `<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
        } else {
          html += escapeHtml(match[0]);
        }
      } catch {
        html += escapeHtml(match[0]);
      }
      if (!markdown) html += escapeHtml(rawUrl.slice(href.length));
      lastIndex = match.index + match[0].length;
    }
    return html + escapeHtml(text.slice(lastIndex));
  };
  const flushParagraph = () => {
    if (!paragraph.length) return;
    output.push(`<p>${appendText(paragraph.join(" "))}</p>`);
    paragraph = [];
  };
  const closeList = () => {
    if (!listOpen) return;
    output.push("</ul>");
    listOpen = false;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      closeList();
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      closeList();
      const tag = heading[1].length === 1 ? "h2" : "h3";
      output.push(`<${tag}>${appendText(heading[2])}</${tag}>`);
      continue;
    }
    const item = line.match(/^[-*]\s+(.+)$/);
    if (item) {
      flushParagraph();
      if (!listOpen) {
        output.push("<ul>");
        listOpen = true;
      }
      output.push(`<li>${appendText(item[1])}</li>`);
      continue;
    }
    closeList();
    paragraph.push(line);
  }
  flushParagraph();
  closeList();
  return output.join("\n");
}

function productPageNotFound() {
  return new Response(
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="robots" content="noindex,follow"><title>Product not found | ShopLiannaX</title></head><body><h1>Product not found</h1><p>This product is unavailable.</p><a href="/products.html">Browse products</a></body></html>',
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

function renderProductPage(product) {
  const canonicalUrl = `${SITE_URL}/product.html?id=${encodeURIComponent(product.id)}`;
  const title = productSeoTitle(product.name);
  const description = productSeoDescription(product);
  const images = (Array.isArray(product.images) ? product.images : [])
    .map(productImageUrl)
    .filter(Boolean);
  const longDescription = product.longDescription || product.description || product.shortDescription || "";
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "name": product.name,
    "description": cleanProductText(longDescription) || description,
    "sku": product.id,
    "image": images,
    "brand": { "@type": "Brand", "name": "ShopLiannaX" },
    "offers": {
      "@type": "Offer",
      "url": canonicalUrl,
      "priceCurrency": product.currency || CURRENCY,
      "price": String(product.amount),
      "availability": "https://schema.org/InStock",
      "itemCondition": "https://schema.org/NewCondition"
    }
  };
  const jsonLd = JSON.stringify(schema)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
  const gallery = images.length
    ? `<div class="gallery" aria-label="Product images"><div class="gallery-images">${images.map((image, index) =>
      `<div class="gallery-image${index === 0 ? " active" : ""}"${index ? ' style="display:none"' : ""}><img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)} preview ${index + 1}" ${index ? 'loading="lazy"' : 'fetchpriority="high"'}></div>`
    ).join("")}</div>${images.length > 1 ? '<div class="gallery-nav"><button type="button" class="gallery-prev" aria-label="Previous image">‹</button><button type="button" class="gallery-next" aria-label="Next image">›</button></div>' : ""}</div>`
    : "";
  const details = renderProductDescription(longDescription);
  const checkoutUrl = `${WORKER_URL}/?product=${encodeURIComponent(product.id)}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="${escapeHtml(canonicalUrl)}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="ShopLiannaX">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(canonicalUrl)}">
${images[0] ? `<meta property="og:image" content="${escapeHtml(images[0])}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
${images[0] ? `<meta name="twitter:image" content="${escapeHtml(images[0])}">` : ""}
<script type="application/ld+json">${jsonLd}</script>
<style>
*{box-sizing:border-box}body{margin:0;background:#0b0b0b;color:#e5e5e5;font:16px Arial,sans-serif}
.main-menu{width:100%;display:flex;justify-content:center;align-items:center;gap:18px;padding:22px 15px;background:#111;border-top:1px solid #1d1d1d;border-bottom:1px solid #1d1d1d;flex-wrap:wrap}
.main-menu a{color:#b8a79d;text-decoration:none;padding:12px 22px;border-radius:14px;background:#171717;border:1px solid #252525;transition:.3s;font-weight:bold}
.main-menu a:hover{background:#ff0077;border-color:#ff0077;transform:translateY(-2px)}
.product{max-width:1100px;margin:48px auto;padding:24px}
.card{display:flex;flex-direction:column;background:#151515;border:1px solid #252525;border-radius:20px;overflow:hidden}
.gallery{position:relative;width:100%;height:700px;overflow:hidden;background:#151515}
.gallery-images,.gallery-image{position:absolute;inset:0;width:100%;height:100%}
.gallery-image{display:none;align-items:center;justify-content:center}
.gallery-image.active{display:flex}
.gallery img{display:block;max-width:100%;max-height:100%;object-fit:contain;border-radius:12px}
.gallery-nav{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;pointer-events:none}
.gallery-nav button{width:42px;height:42px;margin:0 16px;border:0;border-radius:50%;background:rgba(0,0,0,.65);color:#fff;font-size:28px;cursor:pointer;pointer-events:auto}
.content{padding:24px}
.content h1{margin:0 0 12px;color:#d6b8a6;font-size:clamp(23px,2.5vw,30px);font-weight:600;line-height:1.35;text-align:center}
.price{margin:8px 0 14px;color:#ff0077;font-size:30px;font-weight:bold;text-align:center}
.buy-btn{display:block;width:320px;max-width:100%;margin:30px auto 10px;text-align:center;background:linear-gradient(135deg,#e8dbce 0%,#f7f1e9 50%,#dfcdbc 100%);color:#211a16;text-decoration:none;padding:18px 32px;border:1px solid rgba(255,250,243,.85);text-shadow:0 1px 0 rgba(255,255,255,.5);box-shadow:0 5px 14px rgba(120,91,68,.14),inset 0 1px 0 rgba(255,255,255,.8);border-radius:14px;font-weight:bold;transition:.3s;font-size:18px;letter-spacing:.5px;cursor:pointer}
.buy-btn:hover{background:linear-gradient(135deg,#efe4d9 0%,#fbf7f1 50%,#e8d8c9 100%);color:#17110e;transform:translateY(-2px);box-shadow:0 7px 17px rgba(120,91,68,.18),inset 0 1px 0 rgba(255,255,255,.95)}
.buy-btn-top{margin:0 auto 30px}
.description{font-size:19px;line-height:1.8;color:#d4c6bc}.description p{margin:0 0 16px}.description h2,.description h3{color:#ead7b7;margin:24px 0 12px}.description ul{padding-left:24px}
.description a,.description a:link,.description a:visited{color:#d8b991;text-decoration:underline;text-underline-offset:3px;transition:color .2s ease}
.description a:hover,.description a:focus-visible,.description a:active{color:#f0d9b5}
.checkout-overlay{position:fixed;inset:0;z-index:999999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.82);backdrop-filter:blur(8px)}
.checkout-popup{position:relative;width:92%;max-width:1000px;height:92vh;background:#111;border:1px solid #ff0077;border-radius:22px;overflow:hidden;box-shadow:0 0 45px rgba(255,0,119,.35)}
.checkout-popup iframe{width:100%;height:100%;border:0;background:white}
.checkout-close{position:absolute;top:14px;right:14px;z-index:10;width:44px;height:44px;border:0;border-radius:50%;background:#ff0077;color:white;font-size:24px;cursor:pointer}
.checkout-close:hover{background:#ff3399}
.checkout-branding{position:absolute;right:0;bottom:0;left:0;z-index:5;min-height:170px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:18px 56px 24px;text-align:center;color:#fff;background:linear-gradient(135deg,#080808 0%,#1a1015 52%,#080808 100%);border-top:1px solid rgba(255,0,119,.9);box-shadow:0 -8px 24px rgba(0,0,0,.42),0 -1px 18px rgba(255,0,119,.22);pointer-events:none}
.checkout-branding-secure{color:#d8d8d8;font-size:13px;font-weight:500;letter-spacing:.02em}
.checkout-branding-name{color:#fff;font-size:14px;font-weight:700;letter-spacing:.08em}
.checkout-branding-tagline{color:#ff8bc4;font-size:10px;font-weight:700;letter-spacing:.16em;text-transform:uppercase}
footer{text-align:center;padding:40px 20px;color:#888;border-top:1px solid #252525}
@media(max-width:900px){.gallery{height:450px}.description{font-size:18px}}
@media(max-width:760px){.product{margin:20px auto;padding:14px}.content{padding:18px}.gallery{height:450px}}
@media(max-width:600px){.checkout-branding{min-height:68px;padding:10px 52px}.checkout-popup{width:96%;height:94vh}}
</style>
</head>
<body>
<nav class="main-menu"><a href="/index.html">Home</a><a href="/products.html">Products</a><a href="/secondlife-resources.html">Second Life Resources</a><a href="/contact.html">Contact</a><a href="/faq.html">FAQ</a><a href="/policy.html">Policy</a><a href="/license.html">License</a></nav>
<main class="product"><article class="card">
${gallery}
<div class="content">
<h1>${escapeHtml(productHeading(product.name))}</h1>
<p class="price">$${escapeHtml(product.amount)} ${escapeHtml(product.currency || CURRENCY)}</p>
<a class="buy-btn buy-btn-top" id="buyNow" href="${escapeHtml(checkoutUrl)}">BUY NOW</a>
<div class="description">${details}</div>
</div>
</article></main>
<div class="checkout-overlay" id="checkoutOverlay" role="dialog" aria-modal="true" aria-label="Secure checkout">
<div class="checkout-popup">
<button class="checkout-close" id="closeCheckout" type="button" aria-label="Close checkout">×</button>
<iframe id="checkoutFrame" src="about:blank" title="Secure PayPal checkout"></iframe>
<div class="checkout-branding" aria-hidden="true">
<span class="checkout-branding-secure">🔒 All transactions are secure and encrypted</span>
<span class="checkout-branding-name">ShopLiannaX</span>
<span class="checkout-branding-tagline">Premium Digital Assets</span>
</div>
</div>
</div>
<footer>© 2026 ShopLiannaX - All Rights Reserved</footer>
<script>
const checkoutOverlay = document.getElementById("checkoutOverlay");
const checkoutFrame = document.getElementById("checkoutFrame");
const buyNow = document.getElementById("buyNow");
function closeCheckout() {
  checkoutOverlay.style.display = "none";
  checkoutFrame.src = "about:blank";
  document.body.style.overflow = "";
  buyNow.focus();
}
buyNow.addEventListener("click", event => {
  event.preventDefault();
  checkoutFrame.src = buyNow.href;
  checkoutOverlay.style.display = "flex";
  document.body.style.overflow = "hidden";
  document.getElementById("closeCheckout").focus();
});
document.getElementById("closeCheckout").addEventListener("click", closeCheckout);
checkoutOverlay.addEventListener("click", event => {
  if (event.target === checkoutOverlay) closeCheckout();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && checkoutOverlay.style.display === "flex") closeCheckout();
});
</script>
${images.length > 1 ? `<script>
const productImages = Array.from(document.querySelectorAll(".gallery-image"));
let currentProductImage = 0;
function showProductImage(index) {
  productImages[currentProductImage].classList.remove("active");
  productImages[currentProductImage].style.display = "none";
  currentProductImage = (index + productImages.length) % productImages.length;
  productImages[currentProductImage].style.display = "flex";
  productImages[currentProductImage].classList.add("active");
}
document.querySelector(".gallery-prev").addEventListener("click", () => showProductImage(currentProductImage - 1));
document.querySelector(".gallery-next").addEventListener("click", () => showProductImage(currentProductImage + 1));
</script>` : ""}
</body>
</html>`;
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ADMIN_ALLOWED_ORIGINS || "https://shopliannax.com,https://pixel.shopliannax.com")
    .split(",").map(x => x.trim()).filter(Boolean);
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin"
  };
  if (allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function withCors(response, request, env) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request, env))) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}

function requireBucket(env) {
  if (!env.produse) throw new Error("R2 bucket binding 'produse' is missing.");
}

function validProduct(p) {
  return p && typeof p.id === "string" && /^[a-z0-9][a-z0-9-]{1,63}$/.test(p.id)
    && typeof p.name === "string" && p.name.trim().length > 0
    && typeof p.description === "string"
    && typeof p.amount === "string" && /^\d{1,7}\.\d{2}$/.test(p.amount)
    && p.currency === CURRENCY
    && typeof p.file === "string" && p.file.length > 0
    && !p.file.includes("..") && !p.file.startsWith("/")
    && Array.isArray(p.images) && p.images.length <= 12
    && p.images.every(x => typeof x === "string" && x.length <= 500)
    && (p.category === undefined || p.category === "Products" || p.category === "Second Life Resources")
    && typeof p.active === "boolean";
}

function productCategory(value) {
  return String(value ?? "").trim() === "Second Life Resources"
    ? "Second Life Resources"
    : "Products";
}

async function readCatalog(env) {
  requireBucket(env);
  const object = await env.produse.get(CATALOG_KEY);
  if (!object) {
    const catalog = { version: 1, currency: CURRENCY, products: LEGACY_PRODUCTS };
    await env.produse.put(CATALOG_KEY, JSON.stringify(catalog, null, 2), {
      httpMetadata: { contentType: "application/json; charset=utf-8", cacheControl: "no-store" }
    });
    return catalog;
  }
  let catalog;
  try {
    catalog = JSON.parse(await object.text());
  } catch {
    throw new Error("catalog.json exists but contains invalid JSON. It was not overwritten.");
  }
  if (!catalog || !Array.isArray(catalog.products)) throw new Error("catalog.json has an invalid structure.");
  return catalog;
}

async function writeCatalog(env, catalog) {
  requireBucket(env);
  await env.produse.put(CATALOG_KEY, JSON.stringify(catalog, null, 2), {
    httpMetadata: { contentType: "application/json; charset=utf-8", cacheControl: "no-store" }
  });
}

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;"
  })[character]);
}

function sitemapImageUrl(value) {
  const image = String(value || "").trim();
  if (!image) return "";
  if (/^https?:\/\//i.test(image)) return image;
  if (image.startsWith("product-images/")) {
    return SITE_URL + "/asset?key=" + encodeURIComponent(image);
  }
  return "";
}

function encodeBase64Utf8(value) {
  const bytes = encoder.encode(value);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function createSitemap(catalog) {
  const lastmod = new Date().toISOString().slice(0, 10);
  const staticPages = [
    { path: "/", changefreq: "weekly", priority: "1.0" },
    { path: "/products.html", changefreq: "weekly", priority: "0.9" },
    { path: "/secondlife-resources.html", changefreq: "weekly", priority: "0.8" },
    {
      path: "/realistic-eyebrows-asset.html",
      changefreq: "weekly",
      priority: "0.8",
      images: [
        "https://shopliannax.com/35-realistic-eyebrows-character-preview.png",
        "https://shopliannax.com/35-realistic-eyebrows-pack-true-alpha.png",
        "https://shopliannax.com/35-realistic-eyebrows-true-alpha-preview.png"
      ]
    },
    {
      path: "/20-Realistic-Beard-Overlays-4K-PNG-True-Alpha.html",
      changefreq: "weekly",
      priority: "0.8",
      images: [
        "https://shopliannax.com/realistic-beard-overlay-alpha-transparency-preview.png",
        "https://shopliannax.com/realistic-beard-overlays-4k-png-assets.png",
        "https://shopliannax.com/realistic-beard-overlays-true-alpha-preview.png"
      ]
    },
    { path: "/contact.html", changefreq: "monthly", priority: "0.6" },
    { path: "/faq.html", changefreq: "monthly", priority: "0.6" },
    { path: "/policy.html", changefreq: "yearly", priority: "0.4" },
    { path: "/license.html", changefreq: "yearly", priority: "0.4" }
  ];
  const pages = staticPages.map(page => ({ ...page, images: page.images || [] }));
  const includedPaths = new Set(pages.map(page => page.path));

  for (const product of catalog.products.filter(item => item && item.active)) {
    const staticUrl = productStaticDetailUrl(product.detailUrl);
    const path = staticUrl
      ? new URL(staticUrl).pathname
      : "/product.html?id=" + encodeURIComponent(product.id);
    if (includedPaths.has(path)) continue;
    includedPaths.add(path);
    const images = (Array.isArray(product.images) ? product.images : [])
      .map(sitemapImageUrl)
      .filter(Boolean);
    pages.push({
      path,
      changefreq: "weekly",
      priority: "0.8",
      images
    });
  }

  const urls = pages.map(page => {
    const images = page.images.map(image =>
      `    <image:image><image:loc>${escapeXml(image)}</image:loc></image:image>`
    ).join("\n");
    return [
      "  <url>",
      `    <loc>${SITE_URL}${escapeXml(page.path)}</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      `    <changefreq>${page.changefreq}</changefreq>`,
      `    <priority>${page.priority}</priority>`,
      images,
      "  </url>"
    ].filter(Boolean).join("\n");
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
    `${urls}\n</urlset>\n`;
}

async function updateGitHubSitemap(env, catalog) {
  const token = String(env.GITHUB_TOKEN || "").trim();
  if (!token) throw new Error("The GITHUB_TOKEN secret is not configured on the Cloudflare Worker.");

  const repository = String(env.GITHUB_REPOSITORY || "LiannaXpixel/design").trim();
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
    throw new Error("GITHUB_REPOSITORY must use the owner/repository format.");
  }
  const branch = String(env.GITHUB_BRANCH || "main").trim();
  const apiUrl = `https://api.github.com/repos/${repository}/contents/sitemap.xml`;
  const headers = {
    "Accept": "application/vnd.github+json",
    "Authorization": "Bearer " + token,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "ShopLiannaX-sitemap-sync"
  };
  const currentResponse = await fetch(apiUrl + "?ref=" + encodeURIComponent(branch), { headers });
  if (!currentResponse.ok) {
    throw new Error(`GitHub could not read sitemap.xml (${currentResponse.status}).`);
  }
  const currentFile = await currentResponse.json();
  if (!currentFile.sha) throw new Error("GitHub did not return a sitemap file revision.");

  const sitemap = createSitemap(catalog);
  const updateResponse = await fetch(apiUrl, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "Update sitemap from product catalog",
      content: encodeBase64Utf8(sitemap),
      sha: currentFile.sha,
      branch
    })
  });
  if (!updateResponse.ok) {
    throw new Error(`GitHub could not update sitemap.xml (${updateResponse.status}).`);
  }
}

async function syncSitemapAfterCatalogChange(env, catalog) {
  try {
    await updateGitHubSitemap(env, catalog);
    return null;
  } catch (error) {
    console.error("Sitemap sync failed:", error);
    return "The catalog was saved, but sitemap.xml was not updated: " + error.message;
  }
}

function getProduct(catalog, id) {
  return catalog.products.find(p => p.id === id && p.active) || null;
}

async function paypalToken(env) {
  if (!env.PAYPAL_CLIENT_ID || !env.PAYPAL_SECRET) throw new Error("PayPal credentials are not configured.");
  const credentials = btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_SECRET}`);
  const response = await fetch("https://api-m.paypal.com/v1/oauth2/token", {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials"
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("PayPal authentication failed.");
  return data.access_token;
}

async function paypalRequest(env, path, options = {}) {
  const token = await paypalToken(env);
  const response = await fetch(`https://api-m.paypal.com${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "PayPal request failed.");
  return data;
}

async function createOrder(request, env) {
  const body = await request.json();
  const catalog = await readCatalog(env);
  const product = getProduct(catalog, body.productId);
  if (!product) return json({ error: "Invalid product." }, 400);
  const order = await paypalRequest(env, "/v2/checkout/orders", {
    method: "POST",
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: product.id,
        custom_id: product.id,
        description: product.name,
        amount: { currency_code: CURRENCY, value: product.amount }
      }]
    })
  });
  return json({ id: order.id });
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function signDownload(env, productId, expires) {
  const secret = env.DOWNLOAD_SECRET || env.PAYPAL_SECRET;
  if (!secret) throw new Error("Download signing secret is missing.");
  return hmacHex(secret, `${productId}:${expires}`);
}

async function verifyOrder(request, env) {
  const body = await request.json();
  const catalog = await readCatalog(env);
  const product = getProduct(catalog, body.productId);
  if (!product || typeof body.orderID !== "string" || !/^[A-Z0-9-]+$/i.test(body.orderID)) {
    return json({ error: "Invalid order or product." }, 400);
  }
  const captured = await paypalRequest(env, `/v2/checkout/orders/${encodeURIComponent(body.orderID)}/capture`, {
    method: "POST", body: "{}"
  });
  const unit = captured.purchase_units?.[0];
  const capture = unit?.payments?.captures?.[0];
  if (
    captured.status !== "COMPLETED" ||
    capture?.status !== "COMPLETED" ||
    unit?.reference_id !== product.id ||
    unit?.custom_id !== product.id ||
    capture?.amount?.currency_code !== CURRENCY ||
    capture?.amount?.value !== product.amount
  ) return json({ error: "Payment could not be verified." }, 402);

  const expires = Math.floor(Date.now() / 1000) + DOWNLOAD_EXPIRY;
  const signature = await signDownload(env, product.id, expires);
  const downloadUrl = new URL("/download", request.url);
  downloadUrl.searchParams.set("product", product.id);
  downloadUrl.searchParams.set("expires", String(expires));
  downloadUrl.searchParams.set("sig", signature);
  return json({ downloadUrl: downloadUrl.toString() });
}

async function downloadFile(request, env) {
  const url = new URL(request.url);
  const productId = url.searchParams.get("product");
  const expires = Number(url.searchParams.get("expires"));
  const signature = url.searchParams.get("sig") || "";
  const catalog = await readCatalog(env);
  const product = getProduct(catalog, productId);
  if (!product || !Number.isSafeInteger(expires) || expires <= Math.floor(Date.now() / 1000)) {
    return new Response("Invalid or expired download link.", { status: 403 });
  }
  const expected = await signDownload(env, productId, expires);
  if (!constantTimeEqual(signature, expected)) return new Response("Invalid download signature.", { status: 403 });
  const object = await env.produse.get(product.file);
  if (!object) return new Response("Product file not found in storage.", { status: 404 });
  return new Response(object.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(product.file.split("/").pop())}`,
      "Cache-Control": "private, no-store"
    }
  });
}

function checkoutHtml(env, product) {
  const name = escapeHtml(product.name);
  const price = `$${product.amount} USD`;
  const clientId = encodeURIComponent(env.PAYPAL_CLIENT_ID || "");
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>ShopLiannaX - Secure Checkout</title>
<script src="https://www.paypal.com/sdk/js?client-id=${clientId}&currency=USD&intent=capture"></script>
<style>
*{box-sizing:border-box}html,body{width:100%;min-height:100%;margin:0}
body{min-height:100vh;padding:12px 24px;display:flex;align-items:center;justify-content:center;background:#090909;color:#f5f0eb;font-family:Arial,sans-serif;text-align:center}
.panel{width:100%;max-width:760px;margin:auto;padding:38px 42px;background:linear-gradient(145deg,#1c171a,#111);border:1px solid rgba(255,0,119,.65);border-radius:20px;box-shadow:0 0 35px rgba(255,0,119,.13);transform:translateY(-65px)}
h2{font-size:25px;font-weight:600;margin:0 0 22px;color:#fff}.name{font-size:17px;line-height:1.6;color:#e0d3da;max-width:620px;margin:auto}
.price{font-size:32px;font-weight:700;color:#ff8bc4;margin:24px 0}
#paypal-button-container{width:100%;max-width:540px;margin:28px auto 0;border:0;outline:none}
#paypal-button-container iframe{border:0!important;outline:none!important;box-shadow:none!important}
#message{font-size:15px;line-height:1.6;margin-top:22px;color:#ff8bc4;overflow-wrap:anywhere}#message a{color:#ff8bc4;font-weight:bold;text-decoration:underline}
@media(max-width:600px){body{padding:10px 14px}.panel{padding:28px 18px;border-radius:15px;transform:translateY(-30px)}h2{font-size:21px}.name{font-size:15px}.price{font-size:28px}#paypal-button-container{max-width:100%}}
</style></head><body><div class="panel"><h2>Secure Checkout</h2><div class="name">${name}</div><div class="price">${price}</div><div id="paypal-button-container"></div><div id="message"></div></div>
<script>
const productId=${JSON.stringify(product.id)};const message=document.getElementById("message");
paypal.Buttons({
style:{layout:"vertical",color:"black",shape:"pill",label:"paypal",height:45},
createOrder:async()=>{message.textContent="";const r=await fetch("/create-pp-order",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({productId})});const d=await r.json();if(!r.ok||!d.id)throw new Error(d.error||"Could not create PayPal order.");return d.id;},
onApprove:async data=>{message.textContent="Verifying payment...";const r=await fetch("/verify-pp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderID:data.orderID,productId})});const d=await r.json();if(!r.ok||!d.downloadUrl){message.textContent=d.error||"Payment verification failed.";return;}message.innerHTML='Payment successful! <a href="'+d.downloadUrl+'">Download your product</a>';},
onError:err=>{message.textContent="PayPal error. Please try again.";console.error(err);}
}).render("#paypal-button-container");
</script></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

async function createAdminSession(env) {
  if (!env.ADMIN_SESSION_SECRET) throw new Error("ADMIN_SESSION_SECRET is not configured.");
  const expires = Math.floor(Date.now() / 1000) + SESSION_TTL;
  const payload = btoa(JSON.stringify({ exp: expires, role: "admin" })).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  const sig = await hmacHex(env.ADMIN_SESSION_SECRET, payload);
  return payload + "." + sig;
}

async function verifyAdmin(request, env) {
  if (!env.ADMIN_SESSION_SECRET) return false;
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const expected = await hmacHex(env.ADMIN_SESSION_SECRET, parts[0]);
  if (!constantTimeEqual(parts[1], expected)) return false;
  try {
    const payload = JSON.parse(atob(parts[0].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.role === "admin" && Number.isInteger(payload.exp) && payload.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}

async function adminLogin(request, env) {
  if (!env.ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET) return json({ error: "Admin secrets are not configured." }, 503);
  const body = await request.json();
  const supplied = String(body.password || "");
  if (!constantTimeEqual(supplied, String(env.ADMIN_PASSWORD))) return json({ error: "Incorrect password." }, 401);
  return json({ token: await createAdminSession(env), expiresIn: SESSION_TTL });
}

async function adminApi(request, env, url) {
  if (url.pathname === "/admin/login" && request.method === "POST") return adminLogin(request, env);
  if (!(await verifyAdmin(request, env))) return json({ error: "Unauthorized." }, 401);

  if (url.pathname === "/admin/catalog" && request.method === "GET") {
    const catalog = await readCatalog(env);
    return json(catalog);
  }

  if (url.pathname === "/admin/catalog" && request.method === "PUT") {
    const body = await request.json();
    if (!Array.isArray(body.products) || body.products.length > 500) return json({ error: "Invalid catalog." }, 400);
    const ids = new Set();
    for (const p of body.products) {
      if (!validProduct(p) || ids.has(p.id)) return json({ error: "Invalid product data or duplicate ID." }, 400);
      ids.add(p.id);
    }
    const catalog = { version: 1, currency: CURRENCY, products: body.products };
    await writeCatalog(env, catalog);
    const warning = await syncSitemapAfterCatalogChange(env, catalog);
    return json({ success: true, catalog, sitemapUpdated: !warning, warning });
  }

  if (url.pathname === "/admin/sitemap/sync" && request.method === "POST") {
    const catalog = await readCatalog(env);
    const warning = await syncSitemapAfterCatalogChange(env, catalog);
    if (warning) return json({ error: warning }, 502);
    return json({ success: true, sitemapUpdated: true });
  }

  if (url.pathname === "/admin/upload" && request.method === "POST") {
    const form = await request.formData();
    const file = form.get("file");
    const kind = String(form.get("kind") || "");
    if (!(file instanceof File) || !file.size) return json({ error: "Select a file to upload." }, 400);
    if (file.size > 100 * 1024 * 1024) return json({ error: "Maximum upload size is 100 MB." }, 413);
    const isImage = kind === "image";
    if (!isImage && kind !== "archive") return json({ error: "Invalid upload type." }, 400);
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    const allowed = isImage ? ["jpg","jpeg","png","webp","gif"] : ["zip","rar","7z","psd"];
    if (!allowed.includes(ext)) return json({ error: "Unsupported file extension." }, 400);
    if (isImage && !/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return json({ error: "Invalid image MIME type." }, 400);
    const safeName = file.name.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "-").slice(-100);
    const key = (isImage ? "product-images/" : "product-files/") + Date.now() + "-" + safeName;
    await env.produse.put(key, file.stream(), {
      httpMetadata: { contentType: isImage ? file.type : "application/octet-stream" }
    });
    return json({ success: true, key, url: isImage ? new URL("/asset?key=" + encodeURIComponent(key), request.url).toString() : null });
  }

  if (url.pathname === "/admin/product" && request.method === "DELETE") {
    const id = url.searchParams.get("id");
    const catalog = await readCatalog(env);
    const next = catalog.products.filter(p => p.id !== id);
    if (next.length === catalog.products.length) return json({ error: "Product not found." }, 404);
    const updatedCatalog = { version: 1, currency: CURRENCY, products: next };
    await writeCatalog(env, updatedCatalog);
    const warning = await syncSitemapAfterCatalogChange(env, updatedCatalog);
    return json({ success: true, sitemapUpdated: !warning, warning });
  }
  return json({ error: "Not found." }, 404);
}

async function publicAsset(request, env) {
  const key = new URL(request.url).searchParams.get("key") || "";
  if (!key.startsWith("product-images/") || key.includes("..")) return new Response("Not found.", { status: 404 });
  const object = await env.produse.get(key);
  if (!object) return new Response("Not found.", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("Cache-Control", "public, max-age=3600");
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(object.body, { headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders(request, env) });
    try {
      if (url.pathname.startsWith("/admin/")) return withCors(await adminApi(request, env, url), request, env);
      if (request.method === "GET" && url.pathname === "/product.html") {
        const id = url.searchParams.get("id");
        if (!id) return productPageNotFound();
        const catalog = await readCatalog(env);
        const product = getProduct(catalog, id);
        if (!product) return productPageNotFound();
        const staticUrl = productStaticDetailUrl(product.detailUrl);
        if (staticUrl) return Response.redirect(staticUrl, 301);
        return new Response(renderProductPage(product), {
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }
        });
      }
      if (url.pathname === "/catalog" && request.method === "GET") {
        const catalog = await readCatalog(env);
        const products = catalog.products
          .filter(p => p && p.active)
          .map(({ id, name, description, shortDescription, longDescription, amount, currency, images, detailUrl, category }) => ({
            id, name, description, shortDescription: shortDescription || description || "", longDescription: longDescription || description || "", amount, currency, images, detailUrl: detailUrl || "", category: productCategory(category)
          }));
        return withCors(json({ products }), request, env);
      }
      if (url.pathname === "/asset" && request.method === "GET") return publicAsset(request, env);
      if (request.method === "GET" && url.pathname === "/") {
        const catalog = await readCatalog(env);
        const product = getProduct(catalog, url.searchParams.get("product"));
        return product ? checkoutHtml(env, product) : new Response("Product not found.", { status: 404 });
      }
      if (request.method === "POST" && url.pathname === "/create-pp-order") return await createOrder(request, env);
      if (request.method === "POST" && url.pathname === "/verify-pp") return await verifyOrder(request, env);
      if (request.method === "GET" && url.pathname === "/download") return await downloadFile(request, env);
      return new Response("Not found.", { status: 404 });
    } catch (error) {
      console.error("Worker error:", error);
      return json({ error: error.message || "Server error." }, 500);
    }
  }
};