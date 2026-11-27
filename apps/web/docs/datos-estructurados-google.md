# Google Search structured data (search gallery) for the Perfect Genlabs storefront

**Date researched:** 2026-10-09
**Scope:** Which features in Google's structured data search gallery
(https://developers.google.com/search/docs/appearance/structured-data/search-gallery?hl=es-419) are worth implementing for
the storefront: four _suplementos alimenticios_, one homepage, one _página de producto_ each, orders closed over WhatsApp,
Stripe later, prices in MXN with IVA. The doc compares each feature against what `src/lib/seo.ts` already emits. It also
covers Merchant Center policy where Google's structured data docs defer to it, and where the COFEPRIS/PROFECO rules in
[`mexico-suplementos-publicidad.md`](mexico-suplementos-publicidad.md) touch markup.

> **Disclaimer:** This summarizes Google's public documentation as published on the date above. Google states that
> correct markup makes a page _eligible_ for a feature, never that the feature will show. The compliance notes are not
> legal advice.

---

## TL;DR

The site already emits the structured data that is worth having. Organization and WebSite are on the homepage. Product
with an Offer and a BreadcrumbList are on each _página de producto_. All of it is server-rendered into the initial HTML,
which is what Google recommends for Product. **No new types are worth adding now.** The rest of the gallery either does
not fit the shop (Recipe, Event, Video, Job posting and so on), has been removed from Google Search (FAQ on 7 May 2026,
HowTo in 2023, sitelinks search box in 2024), or carries compliance risk for supplements (Review snippet,
AggregateRating).

The realistic win is the **product snippet**, a text result with price and availability. The current markup already
qualifies for it. The bigger shopping surfaces (**merchant listing experiences**: popular products, the shopping
knowledge panel, product annotations in Google Images) are probably out of reach, for two reasons:

1. Only pages "where a shopper can purchase a product" qualify. Closing the order over WhatsApp is a grey zone.
2. Google's merchant listing guidelines require the Merchant Center free-listings policies. Those policies say Google
   "doesn't allow the promotion of dietetic products or supplements in Mexico".

The worthwhile work is small, and most of it waits on the owner's data:

- Replace the placeholder price and envío before Google indexes them.
- Once the owner confirms them, add delivery time, a return policy and GTINs.
- Optionally switch `Organization` to the more specific `OnlineStore`.

Google says structured data is not needed for its AI features. Its docs present structured data as a way to become
eligible for rich results, not as a ranking factor.

---

## Sources (primary)

| Source                                              | Last updated (as shown) | URL                                                                                                           |
| --------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| Search gallery (es-419)                             | 2026-06-22              | https://developers.google.com/search/docs/appearance/structured-data/search-gallery?hl=es-419                 |
| Search gallery (en)                                 | 2026-06-15              | https://developers.google.com/search/docs/appearance/structured-data/search-gallery                           |
| Intro to structured data                            | 2025-12-10              | https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data                    |
| General structured data guidelines                  | 2026-07-10              | https://developers.google.com/search/docs/appearance/structured-data/sd-policies                              |
| Intro to Product structured data                    | 2025-12-10              | https://developers.google.com/search/docs/appearance/structured-data/product                                  |
| Merchant listing (Product, Offer)                   | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/merchant-listing                         |
| Product snippet                                     | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/product-snippet                          |
| Product variants                                    | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/product-variants                         |
| Merchant return policy                              | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/return-policy                            |
| Merchant shipping policy                            | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/shipping-policy                          |
| Organization                                        | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/organization                             |
| Site names (WebSite)                                | 2025-12-10              | https://developers.google.com/search/docs/appearance/site-names                                               |
| Breadcrumb                                          | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/breadcrumb                               |
| Review snippet                                      | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/review-snippet                           |
| Local business                                      | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/local-business                           |
| Q&A page                                            | 2026-09-08              | https://developers.google.com/search/docs/appearance/structured-data/qapage                                   |
| Structured data carousels (beta)                    | 2026-09-11              | https://developers.google.com/search/docs/appearance/structured-data/carousels-beta                           |
| Generate structured data with JavaScript            | 2025-12-10              | https://developers.google.com/search/docs/appearance/structured-data/generate-structured-data-with-javascript |
| JavaScript SEO basics                               | 2026-03-04              | https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics                  |
| AI optimization guide                               | 2026-07-10              | https://developers.google.com/search/docs/fundamentals/ai-optimization-guide                                  |
| AI features and your website                        | 2025-12-10              | https://developers.google.com/search/docs/appearance/ai-features                                              |
| Search Central documentation changelog              | 2026-10-08              | https://developers.google.com/search/updates                                                                  |
| Blog: Changes to HowTo and FAQ rich results         | 2023-08                 | https://developers.google.com/search/blog/2023/08/howto-faq-changes                                           |
| Blog: Simplifying the search results page           | 2025-06-12              | https://developers.google.com/search/blog/2025/06/simplifying-search-results                                  |
| Merchant Center: Healthcare & medicines policy      | no date shown           | https://support.google.com/merchants/answer/6150151                                                           |
| Merchant Center: Shopping ads and listings policies | no date shown           | https://support.google.com/merchants/answer/12073010                                                          |
| Merchant Center: Landing page requirements          | no date shown           | https://support.google.com/merchants/answer/4752265                                                           |
| Merchant Center: Checkout requirements              | no date shown           | https://support.google.com/merchants/answer/9158778                                                           |
| Search Console: Rich result status reports          | no date shown           | https://support.google.com/webmasters/answer/7552505                                                          |

FAQ, HowTo and sitelinks search box URLs (`…/structured-data/faqpage`, `…/how-to`, `…/sitelinks-searchbox`) now redirect
to the changelog. Google has removed their documentation.

---

## 1. What the site emits today

The structured data was checked against a **local production build** (`pnpm build`, then the Nitro server, then
`curl`) on 2026-10-09. It is not client-rendered. TanStack Start renders each route's `head()` on the server, so the
JSON-LD is in the initial HTML `<head>` of every response. Source: `src/lib/seo.ts`, used by
`src/routes/_tienda/index.tsx` and `src/routes/_tienda/$producto.tsx`.

| Route                                                        | `@graph` contents                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                          | **Organization** (`@id …/#organizacion`): name, legalName, url, logo (`/favicon/android-icon-192x192.png`, 192×192), telephone, email, PostalAddress (San Pedro Garza García, NL, MX), sameAs Facebook. **WebSite** (`@id …/#sitio`): name "Perfect Genlabs", url, inLanguage es-MX, publisher → Organization.                                                                                                                                                                                                                                            |
| `/creatina`, `/electrolitos`, `/colageno`, `/colageno-berry` | **Organization** (same as above). **Product**: name (`completo` + net content), description (`denominacion` + `dato`), sku (the id), one image (`/botes/tarjeta/<id>.webp`, 600×640), brand, weight in GRM. Its **Offer** has url, price `"1000.00"`, priceCurrency MXN, availability InStock, itemCondition NewCondition and seller → Organization. **shippingDetails**: shippingRate 500.00 MXN (the envío of a one-tub pedido) and shippingDestination MX. **BreadcrumbList**: Tienda (`/`) → product. The same trail is rendered visibly on the page. |
| `/aviso-privacidad`                                          | none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

Every URL points at `https://perfect-genlabs.com` (`ORIGEN`). Non-production hosts send `X-Robots-Tag: noindex`
(`src/server/rastreo.ts`), so only production can be indexed.

The copy checker `scripts/revisar-copy.py` already scans inline `<script>` text, the JSON-LD included, for forbidden
claims, so the markup's `description` goes through the same COFEPRIS rules as the visible copy.

**Gaps against Google's docs (product pages):**

- **`shippingDetails` has no `deliveryTime`.** `OfferShippingDetails` is optional. Once present, though, `deliveryTime`
  (handlingTime/transitTime in days), `shippingDestination` and `shippingRate` are listed as **required** "if you want
  your shipping details to be eligible for the shipping details enhancement" (merchant listing doc). The code comment
  already says why it is missing: the owner hasn't confirmed delivery times.
- **No `hasMerchantReturnPolicy`.** It is recommended. Google recommends defining it once under Organization (return
  policy doc).
- **No `gtin`.** It is recommended. The barcode digits are still pending from the owner (`decisions.md`).
- **One image at one aspect ratio.** Google recommends several high-resolution images (≥ 50K pixels) at 16x9, 4x3 and
  1x1 (merchant listing doc). The 600×640 image meets the pixel minimum.
- **Price and envío are placeholders** (`PRECIO = 1000`, `ENVIO = 500` in `src/data/negocio.ts`). See §5.

---

## 2. What Google says structured data does (and doesn't) do

- **It describes the page and enables rich results.** "Google uses structured data that it finds on the web to
  understand the content of the page". Structured data "can enable search results that are more engaging … called rich
  results" (intro).
- **No guarantee.** "Google does not guarantee that your structured data will show up in search results, even if your
  page is marked up correctly according to the Rich Results Test" (general guidelines).
- **Ranking.** None of the docs read claims a ranking benefit. The only direct statements point the other way:
  - A structured-data manual action "doesn't affect how the page ranks in Google web search" (general guidelines).
  - Retiring structured data features "won't affect how pages are ranked" (blog, 2025-06-12).
  - I found no explicit "structured data is not a ranking factor" sentence in the Search Central docs.
- **AI features.** "Structured data isn't required for generative AI search, and there's no special schema.org markup
  you need to add". It is still worth using "as it helps with being eligible for rich results" (AI optimization guide).
  The same guide points shops to **Merchant Center feeds and Google Business Profile** for visibility in AI responses.
- **Must match the page.** "Don't mark up content that is not visible to readers of the page". Also "Provide up-to-date
  information" (general guidelines).

---

## 3. Server-rendered vs JavaScript-generated markup

Google can read JSON-LD "dynamically injected into the page's contents, such as by JavaScript code" (intro) and
documents how to do it (generate-with-JavaScript guide). For Product it adds a warning: "dynamically-generated markup can
make Shopping crawls less frequent and less reliable … If you're a merchant optimizing for all types of shopping results,
we recommend putting Product structured data in the initial HTML for best results" (merchant listing and product snippet
technical guidelines). The JavaScript SEO guide adds that "server-side or pre-rendering is still a great idea".

**This site already does the recommended thing.** The JSON-LD is in the server-rendered `<head>` (§1). Keep it there:
don't move it into a `useEffect` or a tag manager.

---

## 4. Per-type assessment

"Eligible?" means eligible under Google's docs for this site as it is today.

| Type (gallery)                                                                                                                                                                                        | Eligible?                                                                                                                                                   | Effort                                                | Value for this shop                                                                                 | Recommendation                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Product → product snippet**                                                                                                                                                                         | **Yes.** Needs `name` plus one of `offers`/`review`/`aggregateRating`. The page focuses on one product.                                                     | Done                                                  | **Medium.** Price and "En existencia" in the text result for brand and product queries.             | **Keep.** Replace the placeholder price before relying on it (§5).                                                                                                                          |
| **Product → merchant listing experiences**                                                                                                                                                            | **Doubtful** (§4.1): purchase via WhatsApp, and the Merchant Center ban on supplements in Mexico.                                                           | Markup done. Delivery time, returns and GTIN pending. | **Low now.** Potentially high, but probably blocked by policy.                                      | **Keep the Offer.** Add `deliveryTime`, a return policy and `gtin` only when the owner confirms them. They also feed product snippets and the knowledge panel. Re-evaluate after Stripe.    |
| Shipping details (`OfferShippingDetails`, or org-level `ShippingService`)                                                                                                                             | Markup present but incomplete (no `deliveryTime`).                                                                                                          | Small                                                 | Low to medium. Shows envío cost and time.                                                           | When delivery times are known, add `deliveryTime`. Or move to an org-level `ShippingService` with an `orderValue` condition (§4.2).                                                         |
| Return policy (`MerchantReturnPolicy`)                                                                                                                                                                | Yes, once a policy exists.                                                                                                                                  | Small                                                 | Low to medium. Can show in results and the knowledge panel.                                         | **Add under Organization** once the owner defines a return policy. The page must state it too.                                                                                              |
| Product variants (`ProductGroup`)                                                                                                                                                                     | Not applicable. `variesBy` supports only color, size, suggestedAge, suggestedGender, material and pattern, not flavor. The four tubs are separate products. | n/a                                                   | None                                                                                                | Skip.                                                                                                                                                                                       |
| **Organization**                                                                                                                                                                                      | Yes. No required properties.                                                                                                                                | Done                                                  | **Medium.** Logo, contact and address in the knowledge panel.                                       | **Keep.** Consider the more specific `OnlineStore` subtype (Google: "if you have an ecommerce site … we recommend using the OnlineStore subtype"). Check that the logo reads well on white. |
| **WebSite / site name**                                                                                                                                                                               | Yes. Must be on the domain home page, which it is.                                                                                                          | Done                                                  | Medium. Fixes "Perfect Genlabs" as the site name in results.                                        | **Keep.** Optionally add `alternateName`.                                                                                                                                                   |
| **Breadcrumb**                                                                                                                                                                                        | Yes. The trail is visible on the page.                                                                                                                      | Done                                                  | Low. **Desktop only** since January 2025. With a two-level trail the visible gain is small.         | **Keep** (zero maintenance).                                                                                                                                                                |
| Local business                                                                                                                                                                                        | Technically yes (`name` and `address` required).                                                                                                            | Small                                                 | Low. The shop sells online. A storefront knowledge panel comes mainly from Google Business Profile. | **Skip** unless Local 2 is a shop customers visit with opening hours. In that case set up a Business Profile first.                                                                         |
| Review snippet / `aggregateRating`                                                                                                                                                                    | No: no reviews are collected or shown on the page.                                                                                                          | Medium to high (needs a review system)                | Stars are the most visible product enhancement, but…                                                | **Don't add** (§5): the content must be visible and genuine, and testimonial claims carry COFEPRIS/PROFECO risk. Organization/LocalBusiness self-reviews are ineligible anyway.             |
| FAQ (`FAQPage`)                                                                                                                                                                                       | **Feature removed.** "no longer appear in Google Search starting May 7, 2026". Docs removed June 2026.                                                      | n/a                                                   | None                                                                                                | **Don't add.** The visible _preguntas frecuentes_ stay as page content.                                                                                                                     |
| Q&A (`QAPage`)                                                                                                                                                                                        | No. Needs user-submitted answers. "Don't use QAPage markup for FAQ pages"                                                                                   | n/a                                                   | None                                                                                                | Skip.                                                                                                                                                                                       |
| HowTo (for _Cómo prepararlo_)                                                                                                                                                                         | **Feature removed** (2023, "no longer shown in search results").                                                                                            | n/a                                                   | None                                                                                                | Skip.                                                                                                                                                                                       |
| Sitelinks search box                                                                                                                                                                                  | **Removed** (November 2024). The site has no search anyway.                                                                                                 | n/a                                                   | None                                                                                                | Skip.                                                                                                                                                                                       |
| Carousel / structured data carousels (beta)                                                                                                                                                           | Carousel needs Recipe, Course, Restaurant or Movie. The beta is EEA, Türkiye and South Africa only.                                                         | n/a                                                   | None in Mexico                                                                                      | Skip.                                                                                                                                                                                       |
| Image metadata (license)                                                                                                                                                                              | Possible                                                                                                                                                    | Small                                                 | Very low. Product renders don't need license badges.                                                | Skip.                                                                                                                                                                                       |
| Video                                                                                                                                                                                                 | No product videos                                                                                                                                           | n/a                                                   | None                                                                                                | Revisit only if videos are published on the site.                                                                                                                                           |
| Article, Course, Dataset, Discussion forum, Education Q&A, Employer rating, Event, Job posting, Math solver, Movie, Profile page, Recipe, Software app, Speakable, Paywalled content, Vacation rental | No: content types the shop doesn't have.                                                                                                                    | n/a                                                   | None                                                                                                | Skip.                                                                                                                                                                                       |

### 4.1 Merchant listings: does a WhatsApp-closing, supplement shop qualify?

**Purchase on the page.** Google: "Only pages where a shopper can purchase a product are eligible for merchant listing
experiences, not pages with links to other sites that sell the product". It adds that it "may attempt to verify merchant
listing product data". Product snippets, by contrast, are "for product pages where people can't directly purchase the
product" (Product intro). The docs don't say whether ordering by message counts as purchasing.

The Merchant Center pages that the free-listings policy links to lean against it:

- Landing pages need "an active 'Buy' or 'Add to basket' button, or a similar way to order it" (landing page
  requirements). The site's "Agregar al carrito" fits that.
- But "Customers must be able to add in-stock products to their cart and finalize their purchase … from your online
  store" (checkout requirements). Today the purchase is finalized in WhatsApp, with payment arranged there. **Verdict:
  ambiguous today. Stripe checkout would clear this point.**

**Policy.** Merchant listing eligibility requires following the "Free listings guidelines (for merchant listing
experiences)" (merchant listing guidelines). Those guidelines point to the Shopping ads and listings policies. Their
Healthcare and medicines section is not marked "(Shopping ads only)", unlike the political-content section. The country
table of the Healthcare & medicines policy says: **"Google doesn't allow the promotion of dietetic products or
supplements in Mexico."** In the es-419 version: "En México, Google no permite la promoción de productos o suplementos
dietéticos." The page does not spell out how this applies to organic merchant listings, and Google says it "may attempt
to verify" the data. The safest reading is that **merchant listing experiences for these products in Mexico are likely
suppressed, even after Stripe**. Shopping ads and Merchant Center free listings are almost certainly not available.

**Consequence.** Plan around **product snippets**, which don't reference the free-listings policies. Keep the Offer
markup accurate: it is required for snippets too, and costs nothing. Don't invest in Merchant Center feeds for these four
products unless Google's policy for Mexico changes.

### 4.2 Shipping: per-offer vs organization level

Google recommends "a global shipping policy for your business under `Organization` markup instead" of per-offer details,
and the same for returns (merchant listing doc). The org-level `ShippingService` supports `shippingConditions` with an
`orderValue` range and `doesNotShip`, and its example is for MX (shipping policy doc). The envío rule can't be expressed
exactly: it is free from `ENVIO_GRATIS_DESDE` (3) _products_, while `orderValue` conditions are in money. While all four
prices are equal it maps to an order value of 3 × price. If the prices diverge, keep the current per-offer
"one tub = $500" model, which `seo.ts` already documents.

Google also accepts account-level shipping and return settings in **Search Console** or Merchant Center, and these
override the markup (merchant listing doc, "Combining multiple shipping and return configurations"). This only pays off
if merchant listings become available (§4.1).

---

## 5. Compliance cautions (COFEPRIS / PROFECO, see `mexico-suplementos-publicidad.md`)

Structured data is part of "la información con la que se comercialicen" the products. Google shows its strings (name,
description, price) in results, so the same rules apply to it as to visible copy.

1. **Description and name.** Keep them composition-only and derived from the _etiqueta_ data, as `seo.ts` does
   (`denominacion` + `dato`). Never put benefit claims in markup, including "hidden" ones: Google forbids marking up
   invisible content anyway (general guidelines). The CI copy checker already scans the JSON-LD.
2. **Reviews and ratings.** Don't add `review` or `aggregateRating`. Reasons:
   - Google requires the reviews to be visible on the page, genuine, and not undisclosed-incentivized. The
     incentivized-reviews guideline was added 2026-07-24 (review snippet doc; changelog).
   - Customer testimonials such as "gané masa" or "más energía" are prohibited claims made through a third party
     (publicidad doc §5: RLGSMP 6, 9, 11; LFPC 32).
   - A review system would need moderation against the copy rules before any markup.
   - Organization/LocalBusiness self-reviews are ineligible for stars ("If the entity that's being reviewed controls the
     reviews about itself…").
3. **Price must be real and total.** The Offer `price` reaches search results. It must be the total price with IVA (LFPC
   Art. 7 Bis, publicidad doc §6/§10), and it must match the page. Google wants "up-to-date information", and merchant
   listing data "may" be verified. **The current `1000.00` and `500.00` are placeholders on an indexable production
   host.** Replace them with the owner's prices before the site is promoted. Alternatively, keep production out of the
   index until then: an indexed placeholder price is a PROFECO misleading-information risk (LFPC Art. 32).
4. **Certifications and endorsements.** Don't add `hasCertification`, `award`, or a founder `Person` with professional
   credentials. The COFEPRIS permit is "[en trámite]" and the founder data are placeholders. Professional-endorsement
   claims need evidence (LFPC 32 ¶4). The GMP claim needs the certificate (LGS 306-I).
5. **FAQ answers.** The FAQ rich result is gone, so there is no reason to copy the _preguntas_ into markup.

---

## 6. Recommendation (prioritized)

1. **Keep everything `seo.ts` emits today.** It matches Google's guidance: Product only on single-product pages,
   Organization and WebSite on the home page, the breadcrumb matching the visible trail, and all of it server-rendered.
2. **Before promoting the site, replace the placeholder `PRECIO`/`ENVIO`.** The markup follows automatically because it
   reads the same data. This is the only item with real downside if skipped.
3. **When the owner confirms them** (no code until then):
   - **Delivery time:** add `deliveryTime` (handlingTime + transitTime, min/max days, `DAY`) to `shippingDetails`.
   - **Return policy:** add a `MerchantReturnPolicy` under Organization (`applicableCountry: MX`,
     `returnPolicyCategory`, `merchantReturnDays` when finite, `returnFees`, `returnMethod`). State the same policy
     visibly on the site.
   - **Barcodes:** add `gtin13` (or the right `gtin`) per product.
4. **Optional, small:** change `@type` to `OnlineStore`, an Organization subtype that Google recommends for ecommerce.
   Optionally add WebSite `alternateName`, and extra product images at 1x1/4x3/16x9.
5. **Don't add:** FAQPage, HowTo, QAPage, Review/AggregateRating, LocalBusiness (unless there is a walk-in shop),
   ProductGroup, or any media/content types from the gallery.
6. **After Stripe:** re-check merchant listing eligibility in the Search Console _Merchant listings_ report (§7). Re-read
   the Merchant Center Healthcare & medicines policy for Mexico; if it still bans supplements, merchant listings stay off
   the table.

---

## 7. How to validate

- **Rich Results Test** (https://search.google.com/test/rich-results). Run it on each production product URL and on `/`.
  Expect "Product snippets", "Merchant listings" and "Breadcrumbs" to be detected. Fix critical errors. Non-critical
  warnings (missing `deliveryTime`, `hasMerchantReturnPolicy`, `gtin`) don't block eligibility (merchant listing doc,
  "How to add structured data").
- **Schema Markup Validator** (https://validator.schema.org) checks schema.org syntax for types Google doesn't report on,
  such as Organization and WebSite.
- **URL Inspection** in Search Console. "Test live URL" confirms that Googlebot's rendered HTML contains the JSON-LD.
- **Search Console rich result reports** (Rich result status reports help):
  - _Shopping → Merchant listings_ and _Shopping → Product snippets_.
  - _Enhancements → Breadcrumbs_.
  - _Unparsable structured data_.
  - There is no Organization report.
  - A drop in valid items without a rise in invalid ones usually means the markup stopped being emitted (merchant listing
    doc, "Monitor rich results").
- **Performance report → Search appearance** shows whether product rich results get impressions at all. That is the
  empirical answer to §4.1.
- **Locally**, as done for this doc: `pnpm build`, run `.output/server/index.mjs`, `curl` a product page and parse the
  `application/ld+json` block. `pnpm check:copy` covers the claim rules in the same HTML.

---

## Open questions / not verified

1. **Whether merchant listing experiences actually show** for a Mexican supplement shop. The policy reading in §4.1 is
   inferred from documents. Google doesn't state how the Merchant Center health policy applies to organic merchant
   listings. Only Search Console data from the live site can settle it.
2. **Whether "finalize the order on WhatsApp" counts as "can purchase"** for merchant listings. Google's docs don't
   address off-site or messaging checkouts.
3. **Rich Results Test on the live site** was not run: it is an interactive Google tool. The markup was checked on a local
   production build only.
4. **No explicit "not a ranking factor" sentence** was found in the Search Central docs; §2 lists what they do say.
5. Merchant Center help pages show no last-updated date, so their currency could not be confirmed beyond "©2026".
