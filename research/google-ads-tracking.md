# Google Ads tracking for "¿Tienes Dieta?": Local actions, Call clicks, Conversions, and PostHog

**Date researched:** 2026-10-01
**Scope:** What has to be set up so the three Google Ads summary metrics **Local actions**, **Call clicks** and **Conversions** actually fill in for the Perfect Genlabs Smart/Express-style campaign (Mexico, MXN), and how much of that PostHog can cover.
**Method:** Primary sources only: Google Ads / Business Profile / Ads policy help centres, Google developer docs, PostHog docs, and PostHog source code on GitHub. Anything I could not trace to a primary source is marked **unverified**.

> **Blocker first:** the banner "Complete payments account activity: you need to complete any refunds and pay any outstanding charges" points to a billing hold. Google says "Suspended accounts cannot run any ads" until the balance or verification is resolved ([Billing and payment suspensions](https://support.google.com/google-ads/answer/13704200?hl=en); [Reactivate an account suspended due to unpaid invoices](https://support.google.com/google-ads/answer/3292269?hl=en)). While it shows, all five metrics stay at zero no matter what tracking you add. I did not find the banner's exact wording in Google's docs (**unverified** that it is the same state as a "suspension").
>
> **Also relevant:** supplement advertising in Mexico needs a COFEPRIS *permiso de publicidad*. See `research/mexico-suplementos-publicidad.md`.

---

## TL;DR verdict

| Metric (UI label) | Where it comes from | What you must do | Can the website affect it? |
|---|---|---|---|
| **Local actions** ("Actions showing intent to visit") | Clicks on your **Google Business Profile** (directions, call, website, save/share, photos…) after someone sees or clicks your ad | Create and **verify** a Business Profile for the physical shop, then **link it** to the campaign or account as location assets | **No.** These happen on Google Search and Maps, not on your site. |
| **Call clicks** ("Calls to your business") | Taps on the **Call button in the ad** on mobile | Put a **phone number in the campaign's business info** (a call asset). In Mexico Google may swap in a **Google forwarding number** and report "calls" instead. | **Only indirectly.** The number has to be visible on your site, ideally in E.164 format, or the ad is disapproved. Calls made from your website are **not** counted here. |
| **Conversions** ("Actions on your website from ads") | Conversion actions that fire **on your site** after an ad click | Install the **Google tag** (gtag.js or GTM) with Google Ads conversion actions, **or** link GA4 and import key events, **or** upload conversions server-side (PostHog's destination does this). Keep **auto-tagging** on. | **Yes. This is the only metric the site controls.** For this site, the conversions are WhatsApp clicks and `tel:` clicks. |

**PostHog verdict:** PostHog **cannot** populate Local actions or Call clicks; nothing in its docs or source touches Business Profile or ad-call data. It **can** feed the Conversions metric through its **"Google Ads Conversions"** realtime destination, which calls the Google Ads API `uploadClickConversions` with the `gclid` ([PostHog docs](https://posthog.com/docs/cdp/destinations/google-ads); [source](https://github.com/PostHog/posthog/blob/master/nodejs/src/cdp/templates/_destinations/google_ads/google.template.ts)). However, PostHog labels it "experimental … we do not provide official support for", its status in source is `alpha`, and as of 2026-10-01 it does not send `gbraid`/`wbraid` (iOS clicks without a gclid). **Recommendation:** use the **Google tag** (gtag.js) for Google Ads conversions, so WhatsApp and phone clicks register in Google Ads natively. Use **PostHog** alongside it for product and marketing analytics; it captures `gclid` and UTMs automatically. Add the PostHog → Google Ads destination later only if you need server-side or CRM-confirmed conversions (for example "WhatsApp chat turned into a sale").

---

## 1. Local actions ("Actions showing intent to visit")

### What it is
- Google defines local actions as conversions that "measure local engagements, such as call and direction requests, for your physical store" ([About local actions conversions](https://support.google.com/google-ads/answer/9013908?hl=en)).
- Counted actions: **Directions** (Directions/Start navigation clicks), **Clicks to call** (Call button on the business location), **Website visits** (Website clicks on the location), **Other engagements** (Share location, Save, Photos, More info, and similar), plus vertical-specific **Orders** and **Menu views** ([9013908](https://support.google.com/google-ads/answer/9013908?hl=en)).
- For **Smart campaigns** Google calls these "location actions": "A location action is counted when someone visits your Business Profile after seeing or clicking on your ad". Examples are directions clicks, viewing hours, photos and reviews ([Location actions for Smart campaigns](https://support.google.com/google-ads/answer/9847332?hl=en)). The Smart campaign overview describes it as tracking "the number of times people saw your ad and then clicked your business' pin on Google Maps or got directions to your business" ([About Smart campaigns benefits and features](https://support.google.com/google-ads/answer/7457632?hl=en)).
- Campaign types: "All campaign types with location assets can report local actions conversions" (Performance Max, Search, Shopping and others). Bidding on them is narrower: PMax bids on Directions and Clicks to call, Search on Directions only ([9013908](https://support.google.com/google-ads/answer/9013908?hl=en)).
- Default click-through window is **30 days** ([9013908](https://support.google.com/google-ads/answer/9013908?hl=en)).
- Restriction: "Reporting on sensitive locations is restricted. This includes … locations related to … certain health issues" ([9013908](https://support.google.com/google-ads/answer/9013908?hl=en)). **Unverified** whether a supplement shop falls into this category.

### What to set up
1. **A Google Business Profile for the physical location.** The site and briefs use Gral. Porfirio Díaz 1000, Local 3, Zona Los Callejones, San Pedro Garza García, N.L. (`prototype/BRIEF-R3.md`, line 54). The briefs also say the label's "Local 2, Centro" address is still an open question, so settle which address is real first.
2. **Verify the profile.** For Smart campaigns: "To see location actions, you need to be set up and verified with your Business Profile, and your accounts must be linked" ([9847332](https://support.google.com/google-ads/answer/9847332?hl=en)). Verification methods include phone/SMS, email, live video call and postcard. Reviews take "up to 5 business days", and postcards mostly arrive "within 14 days" ([Verify your business on Google](https://support.google.com/business/answer/7107242?hl=en)).
3. **Link the Business Profile to Google Ads (location assets).** Go to Assets → Location → link a Business Profile you manage. The request is emailed to the profile owner, and once approved the locations "will be eligible to show as location assets with your ads" ([Link your Google Business Profile to Google Ads](https://support.google.com/google-ads/answer/13450314?hl=en)). Changes can take 24–48 h to sync ([search result summary of the same help topic](https://support.google.com/google-ads/answer/14232717?hl=en); **unverified** on the page itself). Local action conversion goals are "auto-created once location assets are active and receive at least one conversion" ([9013908](https://support.google.com/google-ads/answer/9013908?hl=en)).
4. Location asset policy: you need the location owner's approval, the location must be recognised by Google and open, and the product must actually be sold there ([Location asset requirements](https://support.google.com/adspolicy/answer/144649?hl=en)). Locations marked temporarily or permanently closed won't show ([About location assets](https://support.google.com/google-ads/answer/2404182?hl=en)).
5. Data can lag. Google recommends viewing from the previous day rather than "Today" ([9847332](https://support.google.com/google-ads/answer/9847332?hl=en)).

### Can the website influence it?
No. Every counted action is a click on Google's own surfaces (Maps, the Business Profile, location assets) ([9013908](https://support.google.com/google-ads/answer/9013908?hl=en); [9847332](https://support.google.com/google-ads/answer/9847332?hl=en)). Your site only receives the result of a "Website visits" click. One practical option is to add UTM parameters to the website URL in the Business Profile, so PostHog can tell profile traffic apart (PostHog auto-captures UTMs: [UTM segmentation](https://posthog.com/docs/data/utm-segmentation)). That does not change the Google metric, and Google does not document this as a recommendation (**unverified** as Google guidance).

### Checklist
- [ ] Decide the real shop address (Local 3 vs Local 2).
- [ ] Create or claim the Business Profile with the same name, address, phone (`+52 81 8012 4362`) and website.
- [ ] Verify it (phone/SMS/video/postcard) and wait up to 5 business days.
- [ ] In Google Ads: Assets → Location → link the profile, then approve the email request.
- [ ] Confirm the Smart campaign shows the linked profile and business location.
- [ ] Check "Local actions" the day after the first impressions.

---

## 2. Call clicks ("Calls to your business") and call conversions

### What it is
- In Smart campaigns: "Call clicks are the number of times potential customers tapped the 'Call' button in your ad from mobile devices" ([Understanding call clicks](https://support.google.com/google-ads/answer/9848859?hl=en); also [Track your Smart campaign's performance](https://support.google.com/google-ads/answer/7459421?hl=en)).
- The phone number is set in the campaign's **Business info** tab, inside the "Ad text, images & landing page" card. It is mandatory if the goal is calls and optional otherwise ([9848859](https://support.google.com/google-ads/answer/9848859?hl=en)).
- **Google forwarding numbers (GFN):** "mandatory for new Smart campaigns with linked phone numbers in countries where available". When a GFN is used, the metric shows as **reported calls** instead of call clicks ([9848859](https://support.google.com/google-ads/answer/9848859?hl=en)). The Smart campaign performance page lists "Verified calls" as calls to the GFN ([7459421](https://support.google.com/google-ads/answer/7459421?hl=en)).
- **Calls driven through your website are not counted in call clicks** ([9848859](https://support.google.com/google-ads/answer/9848859?hl=en)).

### Mexico availability
- **Google forwarding numbers are available in Mexico**, with both toll-free and local numbers ([Google forwarding number](https://support.google.com/google-ads/answer/2382961?hl=en)).
- **Call reporting is available in Mexico** ([About call reporting](https://support.google.com/google-ads/answer/2454052?hl=en)).
- GFNs belong to Google, can be reassigned, and can only be used for call reporting and website call conversion tracking ([2382961](https://support.google.com/google-ads/answer/2382961?hl=en)).

### Phone number requirements (this is where the website matters)
- "Phone numbers in ads and assets must be accurate, active, relevant to the business being advertised and **visible on the website linked in the ad**" ([Call asset requirements](https://support.google.com/adspolicy/answer/1054212?hl=en)).
- "your ads will be disapproved for 'Unverified Phone Number' if the number is not strictly formatted to the E.164 standard … this exact formatted number must be explicitly visible in your website's source code, or your domain must be verified via Google Search Console" ([About call assets](https://support.google.com/google-ads/answer/2453991?hl=en)). The policy page adds: "ensure the number is in E.164 format in your website's source code". The number must be shown as text, not in an image ([Unverified phone number](https://support.google.com/adspolicy/answer/16428224?hl=en)).
- **This site:** every variant uses `href="tel:8180124362"` with display text like "81-8012-4362". The E.164 form `+528180124362` does not appear anywhere in the source. Change the links to `tel:+528180124362` (and/or link Search Console) before turning on a call asset. Locations: `prototype/round2/a.html` lines 797 and 810, `b.html` 733 and 742, `c.html` 662, 705, 759, 841 and 846, `d.html` 813 and 826, `e.html` 576 and 1124.

### The phone-conversion types Google offers
Source: [About phone call conversion tracking](https://support.google.com/google-ads/answer/6100664?hl=en) and [Set up your phone call conversions](https://support.google.com/google-ads/answer/16559798).

| Type | What it measures | Needs | Fits this site? |
|---|---|---|---|
| **Calls from ads** | Calls from call assets, location assets or call ads that last at least your minimum length | Call reporting on (so a GFN is used), a minimum call length, and the "Calls from ads" action ([6100664](https://support.google.com/google-ads/answer/6100664?hl=en); [Measure calls from ads](https://support.google.com/google-ads/answer/6095882?hl=en)). Business Profile calls attributable to an ad are also reported here when the profile is linked with call history on ([6095882](https://support.google.com/google-ads/answer/6095882?hl=en)). | Yes, once the phone number is set. Available in MX. |
| **Calls to a phone number on your website** | Ad click → visitor dials the number shown on your site, which is dynamically swapped for a GFN | The Google tag plus a phone snippet: `gtag('config','AW-XXX/LABEL',{'phone_conversion_number':'…'})`. The number entered must match "the exact digits it has on your website", and by default only one number per page is swapped ([Tracking calls to a phone number on a website](https://support.google.com/google-ads/answer/6095883?hl=en)). If you use DNI, verify the domain through Search Console ([2453991](https://support.google.com/google-ads/answer/2453991?hl=en)). | Possible (GFN works in MX). Low priority, because most contact on this site goes through WhatsApp. |
| **Clicks on a number on your mobile website** | Taps on `tel:` links after an ad click. It "only tracks clicks on your phone number, not actual phone calls" ([Measure phone number clicks on a mobile website](https://support.google.com/google-ads/answer/6095878)). | Google tag plus an event snippet on the `tel:` link click ([6095878](https://support.google.com/google-ads/answer/6095878); code pattern in [Track clicks on your website as conversions](https://support.google.com/google-ads/answer/6331304?hl=en)) | **Yes. Cheap and recommended.** Counts under **Conversions**, not Call clicks. |
| **Call ad/asset clicks** | Clicks on call ads or assets, with Google estimating whether a call happened. No GFN needed ([6100664](https://support.google.com/google-ads/answer/6100664?hl=en)). | — | Fallback only. |
| **Imported calls** | Calls tracked in your own CRM or phone system | Upload ([Import phone call conversions](https://support.google.com/google-ads/answer/6275629?hl=en)) | Not needed now. |

### WhatsApp
- Google's documented WhatsApp option is **message assets**, which send ad clicks to WhatsApp Business, SMS, Messenger or Zalo. They are available for **Search and Performance Max** campaigns only, are "currently in beta with limited availability", and require good policy history and advertiser verification ([About message assets](https://support.google.com/google-ads/answer/14888522?hl=en)). The page does not list Smart campaigns, and it does not state Mexico eligibility (**unverified** for this account).
- For WhatsApp clicks **on your website**, Google does not have a WhatsApp-specific conversion type. Its generic **"track clicks on your website as conversions"** pattern (create a *Click* conversion action, then fire `gtag('event','conversion',{send_to:'AW-XXX/LABEL'})` when the link is clicked) works for any link ([6331304](https://support.google.com/google-ads/answer/6331304?hl=en)). Applying it to `api.whatsapp.com` links is my application of that generic doc (**not WhatsApp-specific Google guidance**).
- **This site:** WhatsApp is the primary CTA. Links are `https://api.whatsapp.com/send?phone=5218180124362&text=…`, built in inline JS (`a.html` line 840, `b.html` 771, `c.html` 869, `d.html` 860, `e.html` 596) and also hard-coded in `href`s. They open with `target="_blank"`. Because they open a new tab, Google's sample `gtag_report_conversion(url)` (which does `window.location = url` in a callback) should **not** be used as is: it would navigate the current tab. Fire the conversion event in a delegated click listener and let the link open normally (implementation inference, not Google text).

### Checklist
- [ ] Change all `tel:8180124362` to `tel:+528180124362` and keep the number visible as text on every page.
- [ ] Add the phone number to the Smart campaign's Business info so the Call button appears.
- [ ] Expect Google to use a forwarding number in Mexico. The UI may then show "reported/verified calls".
- [ ] (Optional) Link Google Search Console for the domain, which also helps phone verification and enables DNI.
- [ ] Create a **"Clicks on a number on your mobile website"** conversion action and fire it on `tel:` clicks.
- [ ] Create a **website Click** conversion action "WhatsApp click" and fire it on every `api.whatsapp.com` link click.
- [ ] (Later, Search/PMax only) Consider message assets for WhatsApp if the account becomes eligible.

---

## 3. Conversions ("Actions on your website from ads")

### What it is
Conversions measure "what happens after a customer interacts with your ads" on your site ([About conversion measurement](https://support.google.com/google-ads/answer/1722022?hl=en)). In Smart campaigns, Google's docs describe two ways to feed website results:
- **Google Analytics:** link GA, mark events as key events, and import them as conversion actions. Auto-tagging is required, and data can take 24–48 h to sync. "Destination goals" (reaching a URL) are also supported ([Link your Smart campaign to Google Analytics](https://support.google.com/google-ads/answer/7454314)).
- **Google tag:** recommended "if you don't use Google Analytics or require advanced Ads-specific features like enhanced conversions" (from Google's help results for [About conversion measurement](https://support.google.com/google-ads/answer/1722022?hl=en)).
- **Unverified:** I found no Google page that maps the overview label "Actions on your website from ads" to a specific set of conversion actions. Google only says "Smart campaigns only optimize for a smaller set of goals" ([About campaign-specific conversion goals](https://support.google.com/google-ads/answer/9143218?hl=en)). After setup, check that the new actions are **Primary** and inside a goal the campaign uses ([About primary and secondary conversion actions](https://support.google.com/google-ads/answer/11461796); [About account-default conversion goals](https://support.google.com/google-ads/answer/4677036?hl=en)).

### Building blocks

**Google tag (gtag.js)**
Place the snippet "immediately after the opening `<head>` HTML tag on every page you want to measure" ([Install the Google tag](https://developers.google.com/tag-platform/gtagjs/install)). For Ads conversions, the Google tag works with an event snippet (or a phone snippet). It reads ad-click info on landing and stores it in first-party cookies on your domain ([Use the Google tag for Google Ads conversion tracking](https://support.google.com/google-ads/answer/7548399?hl=en)). Use URL-based setup for page loads and code-based setup "for tracking button clicks" ([Set up your web conversions](https://support.google.com/google-ads/answer/16560108?hl=en)).

**Google Tag Manager**
GTM is an equivalent alternative. Google Ads offers "an integrated Google Tag Manager setup flow" ([16560108](https://support.google.com/google-ads/answer/16560108?hl=en); [Google Ads conversions – Tag Manager Help](https://support.google.com/tagmanager/answer/6105160?hl=en)). For a static site with a few click events, plain gtag.js is simpler (my judgement).

**Auto-tagging / GCLID**
Auto-tagging adds `gclid` to landing URLs and is "a required feature" for Ads conversion tracking. It is "turned on by default for new accounts" ([About auto-tagging](https://support.google.com/google-ads/answer/3095550?hl=en); [GCLID definition](https://support.google.com/google-ads/answer/9744275?hl=en)). Any redirect must keep the `gclid` ([2375435](https://support.google.com/google-ads/answer/2375435?hl=en)).

**Enhanced conversions**
Enhanced conversions send hashed first-party data (email, phone, name, address) with the conversion to improve matching. They can be set up via GTM, the Google tag or the API ([About enhanced conversions for web](https://support.google.com/google-ads/answer/15712870?hl=en)). The site has no forms, so there is nothing to hash at click time. In my reading this is not applicable now, but it is relevant if the PostHog/API route is used later with phone numbers from WhatsApp leads.

**Consent Mode v2**
Google requires passing consent signals (`ad_user_data`, `ad_personalization`) for **end users in the EEA** under the EU user consent policy ([Updates to consent mode for traffic in the EEA](https://support.google.com/google-ads/answer/13695607?hl=en)). The developer guide describes region-specific defaults ([Consent mode](https://developers.google.com/tag-platform/security/guides/consent)). Google's page sets no consent-mode requirement for traffic outside the EEA, so it is **not required by Google for Mexican traffic**. Whether Mexican privacy law (LFPDPPP and the site's *aviso de privacidad*) calls for cookie notices was **not researched here (unverified)**.

**Importing GA4 key events (alternative)**
Prerequisites: link GA4 to Ads, turn on auto-tagging, Marketer role in GA, Ads admin. Data can take up to 24 h to appear, some settings may not be editable in Ads, and GA4 counts activity from all sources, not just Ads clicks ([Create conversions from Google Analytics events](https://support.google.com/google-ads/answer/2375435?hl=en)). This adds GA4 as another tool on top of PostHog.

**Offline / API click conversions**
Upload with a `gclid` (or `gbraid`/`wbraid`, or hashed user data). The conversion action type must be **`UPLOAD_CLICKS`**, uploads must fall within the 90-day click window, and you must wait **6 h** after creating the action. Setting the `consent` field is "highly recommended" ([Manage offline conversions](https://developers.google.com/google-ads/api/docs/conversions/upload-offline); [Upload click conversions](https://developers.google.com/google-ads/api/docs/conversions/legacy_oci_guide)). Google's API page warns that from **June 15, 2026** `UploadClickConversion` "will fail if the developer token hasn't previously sent requests" and points to the **Data Manager API** ([upload-offline](https://developers.google.com/google-ads/api/docs/conversions/upload-offline)). This is the route PostHog's destination uses (section 4).

### Recommended conversion actions for this site
1. **WhatsApp click.** Category Contact or "Submit lead form" (category choice is a judgement call; see [Conversion action categories](https://developers.google.com/google-ads/api/docs/conversions/categories)). Fires on any `a[href*="api.whatsapp.com"]` click and on dynamically built WhatsApp CTAs. **Primary.**
2. **Phone number click (mobile website).** Fires on `a[href^="tel:"]` ([6095878](https://support.google.com/google-ads/answer/6095878)). **Primary.**
3. (Optional) **Calls from ads**, handled by Google once the phone number and call reporting are active ([6095882](https://support.google.com/google-ads/answer/6095882?hl=en)).
4. (Later) **WhatsApp chat → sale**, uploaded offline via API or PostHog with the stored `gclid`.

### Checklist
- [ ] Confirm auto-tagging is on (Admin → Account settings → Auto-tagging).
- [ ] In Google Ads → Goals → Conversions → create the two **website Click** actions above. Note the `AW-XXXXXXXXX` ID and each label.
- [ ] Add the gtag.js snippet to `<head>` of every page, plus one delegated click listener that sends `gtag('event','conversion',{send_to:'AW-XXX/LABEL'})` for WhatsApp and `tel:` links.
- [ ] Check with Tag Assistant ([6100664](https://support.google.com/google-ads/answer/6100664?hl=en) mentions Tag Assistant verification) and check the actions show "Recording conversions".
- [ ] Make sure both actions are **Primary** and in a goal the Smart campaign optimises for.
- [ ] Don't strip `?gclid=` in any redirect (for example http→https, apex→www).

---

## 4. PostHog coverage

### What PostHog has
- **"Google Ads Conversions" realtime destination** (Data pipeline → Destinations). Setup: connect your Google account with OAuth, pick the Customer ID, enable enhanced conversions with method "Google Ads API" in Google Ads, create a conversion action, select it in PostHog, then filter to conversion events only. The docs say: "This is an experimental destination that we do not provide official support for." Google can take "around 6-48 hours" to process uploads, and new conversion goals need about 6 h before they accept data ([PostHog: Send conversion events to Google Ads](https://posthog.com/docs/cdp/destinations/google-ads)).
- **Source code facts** (`nodejs/src/cdp/templates/_destinations/google_ads/google.template.ts`, master as of the 2026-07-29 commit `f668408199`): [file](https://github.com/PostHog/posthog/blob/master/nodejs/src/cdp/templates/_destinations/google_ads/google.template.ts)
  - `status: 'alpha'`, `free: false`, name "Google Ads Conversions".
  - It POSTs to `https://googleads.googleapis.com/v24/customers/{id}:uploadClickConversions`, using the OAuth scope `https://www.googleapis.com/auth/adwords`.
  - Inputs: conversion action (required), **`gclid`**, defaulting to `{person.properties.gclid ?? person.properties.$initial_gclid}`, `conversionDateTime` (defaults to event timestamp in UTC), value, currency, order ID, and optional email/phone that it SHA-256 hashes as a fallback when there is no gclid.
  - If there is neither a gclid nor a hashed identifier, the event is skipped: "No `gclid` or user identifiers. Skipping...".
  - The conversion action picker lists every non-removed action and does **not** filter to `UPLOAD_CLICKS` ([google_ads.py](https://github.com/PostHog/posthog/blob/master/posthog/models/integration/google_ads.py)). You have to create an import/upload-clicks type action yourself, because Google requires `UPLOAD_CLICKS` ([upload-offline](https://developers.google.com/google-ads/api/docs/conversions/upload-offline)). The exact Google Ads UI path for that action type is **unverified**.
  - **No `gbraid`/`wbraid` support yet.** PR [#91688](https://github.com/PostHog/posthog/pull/91688) was closed unmerged, PR [#96119](https://github.com/PostHog/posthog/pull/96119) is open, and issue [#95999](https://github.com/PostHog/posthog/issues/95999) is open.
  - It still uses `uploadClickConversions`. Whether Google's June-2026 developer-token restriction affects PostHog's token is **unverified**; PostHog bumped the API version to v24 on 2026-07-28 (commit `f9d9a4e371`), so the integration is maintained.
- **Pricing:** the Data pipelines free tier is "10K events + 1M rows" per month ([PostHog pricing](https://posthog.com/pricing)). What `free: false` on the template means for billing is **unverified**.
- **gclid/UTM capture (posthog-js):** `gclid`, `gbraid`, `wbraid`, `gad_source` and `utm_*` are default campaign params ([event-utils.ts](https://github.com/PostHog/posthog-js/blob/main/packages/browser-common/src/utils/event-utils.ts)). They are stored in session persistence and "sent with every event" in that session ([posthog-core.ts](https://github.com/PostHog/posthog-js/blob/main/packages/browser/src/posthog-core.ts); [posthog-persistence.ts](https://github.com/PostHog/posthog-js/blob/main/packages/browser/src/posthog-persistence.ts)). The docs confirm UTMs plus `$entry_gclid`/`$entry_gad_source` session properties and initial/latest person properties ([UTM segmentation](https://posthog.com/docs/data/utm-segmentation)). `save_campaign_params` defaults to `true` ([posthog-config.ts](https://github.com/PostHog/posthog-js/blob/main/packages/types/src/posthog-config.ts)).
- **Gotcha for this site:** `person_profiles` defaults to **`'identified_only'`**, so "Anonymous users won't get person profiles" ([posthog-config.ts](https://github.com/PostHog/posthog-js/blob/main/packages/types/src/posthog-config.ts)). Visitors who click WhatsApp are anonymous and never identified. The destination's default `person.properties.gclid ?? person.properties.$initial_gclid` will therefore be **empty**, and every event will be skipped. Fix it either by mapping the gclid input to **`{event.properties.gclid}`** (present on events in the same session) or by setting `person_profiles: 'always'`, which PostHog notes increases cost ([UTM segmentation](https://posthog.com/docs/data/utm-segmentation)). The docs also warn that destinations use "person data as it exists at the exact moment the event is processed" ([destination docs](https://posthog.com/docs/cdp/destinations/google-ads)).
- **Marketing analytics (other direction):** PostHog can import Google Ads spend and campaign stats and match conversions by `utm_campaign`/`utm_source`. It is an "opt-in beta" and does not send anything back to Google Ads ([Marketing Analytics](https://posthog.com/docs/web-analytics/marketing-analytics)). Smart campaigns may not let you set UTM final-URL suffixes (**unverified**). The `gclid` is still captured either way.

### Coverage table

| Metric | PostHog covers? | What you need instead / in addition |
|---|---|---|
| **Impressions / Clicks** | No (Google-side). PostHog sees landing sessions with `gclid`, and can import spend and clicks into Marketing analytics (beta). | Nothing; Google reports these. |
| **Local actions** | **No.** These are Business Profile and Maps interactions on Google's surfaces. | Verified **Business Profile** linked as **location assets** ([9847332](https://support.google.com/google-ads/answer/9847332?hl=en); [9013908](https://support.google.com/google-ads/answer/9013908?hl=en)). |
| **Call clicks** | **No.** These are taps on the ad's Call button. | **Phone number** in the campaign business info or call asset, an E.164 number visible on the site, and call reporting/GFN (available in MX) ([9848859](https://support.google.com/google-ads/answer/9848859?hl=en); [2382961](https://support.google.com/google-ads/answer/2382961?hl=en)). |
| **Call conversions (calls from ads / website DNI)** | **No.** Needs Google forwarding numbers and Google's phone snippet. | Call reporting plus a "Calls from ads" action. Optionally the gtag phone snippet ([6095883](https://support.google.com/google-ads/answer/6095883?hl=en)). |
| **`tel:` click conversions** | **Partly.** PostHog can capture the click and upload it through the experimental destination if a gclid is mapped. | Recommended: Google tag click conversion ([6095878](https://support.google.com/google-ads/answer/6095878)). |
| **WhatsApp click conversions** | **Partly.** Same as above (experimental, gclid-only, no gbraid/wbraid). | Recommended: Google tag click conversion ([6331304](https://support.google.com/google-ads/answer/6331304?hl=en)). |
| **Offline "WhatsApp → sale" conversions** | **Yes, reasonably.** Send a `sale` event to PostHog with the visitor's distinct_id or gclid, then forward it via the destination. | Or upload directly via Google Ads API / Data Manager / CSV ([upload-offline](https://developers.google.com/google-ads/api/docs/conversions/upload-offline)). |
| **Product/marketing analytics** (funnels, which product CTA, UTM/gclid attribution) | **Yes.** Auto-captured campaign params; your own `whatsapp_click` event. | — |

---

## 5. Concrete setup checklist for this site, in priority order

The site is a set of static HTML prototypes (`prototype/round2/a.html` … `e.html`, served by `python3 -m http.server` per `package.json` and `.claude/launch.json`). There is **no analytics of any kind yet**: no gtag, GTM or PostHog. There are **no forms**. Contact happens through WhatsApp (`api.whatsapp.com/send?phone=5218180124362`) and `tel:8180124362`, and the domain is perfectgenlabs.com.mx.

1. **Clear the billing banner.** Nothing serves until then ([13704200](https://support.google.com/google-ads/answer/13704200?hl=en)). Separately confirm the COFEPRIS advertising permit (`research/mexico-suplementos-publicidad.md`).
2. **Fix the phone number markup.** In every variant, change `tel:8180124362` to `tel:+528180124362` and keep the number visible as text ([2453991](https://support.google.com/google-ads/answer/2453991?hl=en); [16428224](https://support.google.com/adspolicy/answer/16428224?hl=en)).
3. **Add the phone number to the Smart campaign's Business info.** This fills **Call clicks** (or reported calls via GFN) ([9848859](https://support.google.com/google-ads/answer/9848859?hl=en)).
4. **Create, verify and link the Google Business Profile** (after settling the address). This fills **Local actions** ([9847332](https://support.google.com/google-ads/answer/9847332?hl=en); [7107242](https://support.google.com/business/answer/7107242?hl=en); [13450314](https://support.google.com/google-ads/answer/13450314?hl=en)). Verification can take days, so start it in parallel.
5. **Install the Google tag and two click conversions** (WhatsApp click, phone click). This fills **Conversions** ([developers gtag install](https://developers.google.com/tag-platform/gtagjs/install); [6331304](https://support.google.com/google-ads/answer/6331304?hl=en); [6095878](https://support.google.com/google-ads/answer/6095878)). Put the snippet and a single delegated listener in a shared include when the final site is assembled, not in each prototype. Mark both actions Primary.
6. **Confirm auto-tagging is on** and that no redirect drops `gclid` ([3095550](https://support.google.com/google-ads/answer/3095550?hl=en)).
7. **Install PostHog (posthog-js)** for analytics. Leave `save_campaign_params` at its default, and capture a custom `whatsapp_click` event with properties `{product, cta_location}` alongside the gtag conversion. That way PostHog funnels and the Google Ads Conversions column describe the same action.
8. **Optional, later:** turn on call reporting / "Calls from ads" with a minimum call length ([6095882](https://support.google.com/google-ads/answer/6095882?hl=en)). Link Search Console for the domain.
9. **Optional, later:** PostHog → Google Ads destination for **offline sale** conversions. Create an upload-clicks action, map `gclid` from `{event.properties.gclid}` (not the person default) or switch `person_profiles` to `'always'`, filter to the sale event only, and wait 6 h before the first upload ([PostHog destination](https://posthog.com/docs/cdp/destinations/google-ads); [template source](https://github.com/PostHog/posthog/blob/master/nodejs/src/cdp/templates/_destinations/google_ads/google.template.ts)). Don't fire the same action from both gtag and PostHog, which would double-count (inference).
10. **Not needed for Mexico traffic:** Consent Mode v2, which Google requires for EEA users ([13695607](https://support.google.com/google-ads/answer/13695607?hl=en)). Check Mexican privacy obligations separately (unverified).

---

## Open questions / unverified

- The exact banner text "Complete payments account activity…" is not in Google's docs, and it is unclear whether it equals a billing suspension.
- Which conversion actions the Smart campaign overview's "Actions on your website from ads" includes (Primary account-default goals vs a Smart-specific subset).
- Whether message assets (WhatsApp) are available in Mexico or for this account. The doc lists Search/PMax only and says beta.
- Whether a supplement shop counts as a "sensitive location" (certain health issues) for local actions reporting.
- What `free: false` means for billing on PostHog's Google Ads template.
- Whether Google's June-2026 `UploadClickConversion` developer-token restriction affects PostHog.
- The Google Ads UI menu path for creating an `UPLOAD_CLICKS` conversion action.
- Mexican privacy-law (LFPDPPP) cookie/consent obligations for gtag/PostHog.

---

## Sources

**Google Ads Help**
- About local actions conversions: https://support.google.com/google-ads/answer/9013908?hl=en
- Location actions for Smart campaigns: https://support.google.com/google-ads/answer/9847332?hl=en
- Track your Smart campaign's performance: https://support.google.com/google-ads/answer/7459421?hl=en
- About Smart campaigns benefits and features: https://support.google.com/google-ads/answer/7457632?hl=en
- Understanding call clicks: https://support.google.com/google-ads/answer/9848859?hl=en
- Link your Smart campaign to Google Analytics: https://support.google.com/google-ads/answer/7454314
- About location assets: https://support.google.com/google-ads/answer/2404182?hl=en
- Link your Google Business Profile to Google Ads: https://support.google.com/google-ads/answer/13450314?hl=en
- Common issues when linking Google Ads and Business Profile: https://support.google.com/google-ads/answer/14232717?hl=en
- Google forwarding number: https://support.google.com/google-ads/answer/2382961?hl=en
- About call reporting: https://support.google.com/google-ads/answer/2454052?hl=en
- About phone call conversion tracking: https://support.google.com/google-ads/answer/6100664?hl=en
- Set up your phone call conversions: https://support.google.com/google-ads/answer/16559798
- Measure calls from ads: https://support.google.com/google-ads/answer/6095882?hl=en
- Tracking calls to a phone number on a website: https://support.google.com/google-ads/answer/6095883?hl=en
- Measure phone number clicks on a mobile website: https://support.google.com/google-ads/answer/6095878
- Import phone call conversions: https://support.google.com/google-ads/answer/6275629?hl=en
- About call assets: https://support.google.com/google-ads/answer/2453991?hl=en
- About message assets: https://support.google.com/google-ads/answer/14888522?hl=en
- Track clicks on your website as conversions: https://support.google.com/google-ads/answer/6331304?hl=en
- About conversion measurement: https://support.google.com/google-ads/answer/1722022?hl=en
- Use the Google tag for Google Ads conversion tracking: https://support.google.com/google-ads/answer/7548399?hl=en
- Set up your web conversions: https://support.google.com/google-ads/answer/16560108?hl=en
- About auto-tagging: https://support.google.com/google-ads/answer/3095550?hl=en
- GCLID definition: https://support.google.com/google-ads/answer/9744275?hl=en
- About enhanced conversions for web: https://support.google.com/google-ads/answer/15712870?hl=en
- Updates to consent mode for traffic in the EEA: https://support.google.com/google-ads/answer/13695607?hl=en
- Create conversions from Google Analytics events: https://support.google.com/google-ads/answer/2375435?hl=en
- About campaign-specific conversion goals: https://support.google.com/google-ads/answer/9143218?hl=en
- About account-default conversion goals: https://support.google.com/google-ads/answer/4677036?hl=en
- About primary and secondary conversion actions: https://support.google.com/google-ads/answer/11461796
- Billing and payment suspensions: https://support.google.com/google-ads/answer/13704200?hl=en
- Reactivate an account suspended due to unpaid invoices: https://support.google.com/google-ads/answer/3292269?hl=en

**Google Ads policy / Business Profile / Tag Manager**
- Call asset requirements: https://support.google.com/adspolicy/answer/1054212?hl=en
- Unverified phone number: https://support.google.com/adspolicy/answer/16428224?hl=en
- Location asset requirements: https://support.google.com/adspolicy/answer/144649?hl=en
- Verify your business on Google: https://support.google.com/business/answer/7107242?hl=en
- Google Ads conversions (Tag Manager): https://support.google.com/tagmanager/answer/6105160?hl=en

**Google developers**
- Install the Google tag: https://developers.google.com/tag-platform/gtagjs/install
- Consent mode: https://developers.google.com/tag-platform/security/guides/consent
- Manage offline conversions: https://developers.google.com/google-ads/api/docs/conversions/upload-offline
- Upload click conversions: https://developers.google.com/google-ads/api/docs/conversions/legacy_oci_guide
- Conversion action categories: https://developers.google.com/google-ads/api/docs/conversions/categories

**PostHog**
- Send PostHog conversion events to Google Ads: https://posthog.com/docs/cdp/destinations/google-ads
- UTM segmentation: https://posthog.com/docs/data/utm-segmentation
- Marketing Analytics: https://posthog.com/docs/web-analytics/marketing-analytics
- Pricing: https://posthog.com/pricing
- Destination template source: https://github.com/PostHog/posthog/blob/master/nodejs/src/cdp/templates/_destinations/google_ads/google.template.ts
- Google Ads integration (conversion action listing): https://github.com/PostHog/posthog/blob/master/posthog/models/integration/google_ads.py
- gbraid/wbraid: PR #91688 (closed, unmerged) https://github.com/PostHog/posthog/pull/91688 · PR #96119 (open) https://github.com/PostHog/posthog/pull/96119 · issue #95999 (open) https://github.com/PostHog/posthog/issues/95999
- posthog-js campaign params: https://github.com/PostHog/posthog-js/blob/main/packages/browser-common/src/utils/event-utils.ts
- posthog-js config (`person_profiles`, `save_campaign_params`): https://github.com/PostHog/posthog-js/blob/main/packages/types/src/posthog-config.ts
- posthog-js session persistence of campaign params: https://github.com/PostHog/posthog-js/blob/main/packages/browser/src/posthog-core.ts · https://github.com/PostHog/posthog-js/blob/main/packages/browser/src/posthog-persistence.ts
