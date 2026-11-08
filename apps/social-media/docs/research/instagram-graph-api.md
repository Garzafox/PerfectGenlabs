# Instagram API spike: research notes

Date: 2026-11-07. Issue: #62. Related: #59, #52.

Question: can the official Instagram API publish an image, a carousel, a reel and a story to a Channel the company owns?
Can it read Post metrics and daily Channel metrics?

Terms: a Channel is one Instagram presence of a Persona. Meta calls the account type a "professional account".

Sources are only pages on developers.facebook.com. Meta moved its docs from `/docs/instagram-platform/` to
`/documentation/instagram-platform/`. The old URLs often return 404.
The notes say "not verified" where a page did not give the fact.

## Summary

1. Use **Instagram API with Instagram Login**. It needs no Facebook Page. [S1]
2. The company owns every account. The app needs only Standard Access. [S1, S9]
3. In Development mode, only people with a role on the app can use it. [S9]
   So a test account needs no App Review. Meta does not say this in one sentence for Instagram. Confirm it in the spike.
4. The docs say the API can publish image, carousel, reel and story. [S2]
5. The docs list Post metrics `reach`, `saved`, `shares`, `views` and `follows`. [S4]
6. The docs list daily Channel metrics. `follower_count` appears only in a limitations note. Test it. [S5]
7. A token lasts 60 days. A scheduled job must refresh it before day 60. [S7]

## 1. Which API

| | Instagram Login | Facebook Login |
|---|---|---|
| Facebook Page needed | No | Yes |
| Host | `graph.instagram.com` | `graph.facebook.com` |
| Token | Instagram User access token | Facebook User or Page access token |
| Hashtag Search | No | Yes |
| Partnership ads label | No | Yes |

Source: [S1], [S2].

The issue text says "Facebook Login version". Instagram Login is simpler for this spike because it needs no Page.
The README says Facebook Login gives Business Discovery and Hashtag Search from one app. Decide this after the spike.
If the product needs Business Discovery or Hashtag Search, add a Facebook Login flow later.

Meta also lists a third flavor, "Unified Login". It uses a Business Integration System User token. Do not use it here.

### Permissions (Instagram Login)

| Need | Permission |
|---|---|
| Read profile and media | `instagram_business_basic` |
| Publish | `instagram_business_content_publish` |
| Read insights | `instagram_business_manage_insights` |

Source: [S2] (publish), [S4] and [S5] (insights), [S6] (default list of five permissions).
The overview page [S1] lists insights as supported but does not name the permission. [S4] and [S5] name it.

For Facebook Login the names are `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`
and `pages_read_engagement`. [S2]

### Access level and App Review

1. Standard Access is the default. It is for apps used only by people with a role on the app. [S1]
2. Advanced Access is for accounts you do not own or manage. It needs App Review and Business Verification. [S1]
3. In Development mode, only role users can use the app. Permissions work for role users at Standard Access. [S9]
4. In Live mode, a permission needs App Review. [S9]
5. Conclusion: keep the app in Development mode. Add each Channel as an Instagram tester. No App Review is needed.
   Confirm this in the spike.
6. Meta asks for Business Verification before an app goes Live. [S6] The spike does not need it.
7. Not verified: whether Meta limits a Development mode app that stays in this mode for a long time.

Risk. A developer forum thread says publishing failed with "Authorization Error" for all user accounts from 2026-05-23.
It is a forum post, not a primary source. The changelog [S8] shows no matching change. Not verified.

## 2. Create the app and get a token

Steps from [S6] and [S3]. A person does these steps. See "## Checklist".

1. Create an app of type **Business** with use case **Other**. Connect it to the business portfolio.
2. Add the **Instagram** product. "API setup with Instagram login" is added automatically.
3. Add the Channel as a tester. The account must be a professional account and public. [S6]
4. In the dashboard, open **Instagram > API setup with Instagram business login**. Click **Generate token**.
   The token from the dashboard is long-lived. It lasts 60 days. [S3]
5. Check the token: `GET https://graph.instagram.com/v27.0/me?fields=user_id,username&access_token=...`. [S3]

Not verified in the docs: the exact menu path to add Instagram testers, and the Instagram path to accept the invite.
The checklist uses the paths known from the dashboard. A person must check them on screen.

### Token lifetime and refresh

| Item | Value | Source |
|---|---|---|
| Short-lived token | 1 hour (Business Login flow) | [S3] |
| Dashboard token | long-lived, 60 days | [S3] |
| Exchange short to long | `GET https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=...&access_token=...` | [S7] |
| Refresh | `GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=...` | [S7] |
| Refresh rule | Token is at least 24 hours old and not expired. User granted `instagram_business_basic`. | [S7] |
| Refresh result | New 60 days. A token not refreshed in 60 days expires for good. | [S7] |

The exchange call needs the app secret. Run it only on the server.

Product need: a scheduled job must refresh each token about every 30 days and store the new token.

## 3. Content publishing

All calls use `graph.instagram.com` for Instagram Login. [S2]

### Flow

1. `POST /<IG_ID>/media` creates a container.
2. `GET /<CONTAINER_ID>?fields=status_code` shows the state.
3. `POST /<IG_ID>/media_publish` with `creation_id=<CONTAINER_ID>` publishes it.

### Media types

| Format | Container parameters |
|---|---|
| Image | `image_url` only. JPEG only. No `media_type`. |
| Carousel | Child: `image_url` and `is_carousel_item=true`. Parent: `media_type=CAROUSEL` and `children=<id,id,...>`. |
| Reel | `media_type=REELS` and `video_url`. |
| Story | `media_type=STORIES` and `image_url` or `video_url`. |

Source: [S2]. The page lists `VIDEO`, `REELS`, `STORIES` and `CAROUSEL` as `media_type` values. It does not list `IMAGE`.
The page shows `image_url` for stories only through the `STORIES` value. Test a story with an image and with a video.

Facts:

1. A carousel has up to **20** items (images, videos or a mix). The first image sets the crop. The default is 1:1. [S2]
2. The media must be on a **public URL** when Meta fetches it. Meta fetches it with cURL. [S2]
   The other way is a resumable upload to `https://rupload.facebook.com/ig-api-upload/<CONTAINER_ID>`. [S2]
3. MPO and JPS image types are not supported. Shopping tags and filters are not supported. [S2]
4. `is_ai_generated=true` marks the Post as AI-generated. Meta added it on 2026-06-22. [S8]
   For a carousel, put it only on the parent container. On a child it causes an error. [S2]
5. `alt_text` works for images only. It does not work for reels or stories. [S2]
6. Trial reels: `trial_params` with `graduation_strategy` (`MANUAL` or `SS_PERFORMANCE`). [S2]
7. A media delete call exists. It needs `instagram_manage_contents`. [S8]

### Status polling

1. `status_code` values: `IN_PROGRESS`, `FINISHED`, `ERROR`, `EXPIRED`, `PUBLISHED`. [S2]
2. Meta says: poll once per minute, for at most 5 minutes. [S2]
3. A container expires after 24 hours if you do not publish it. [S2]
4. The docs list no `error_message` field for containers. Not verified. The script also asks for `status`.

### Rate limit

1. The page says **100** API-published posts in a 24-hour moving period. A carousel counts as one post. [S2]
2. The same page says **50** in the carousel limitations section. The two numbers conflict. [S2]
   Plan with 50. Read the real value from `GET /<IG_ID>/content_publishing_limit`.
3. API call limit: calls in 24 hours = 4800 x number of impressions. [S1]

### Not verified

1. Video specs for reels and stories: format, codec, size, length, frame rate, aspect ratio.
   The Meta pages that I could read do not list them.
   For the spike, use MP4 (H.264), 9:16, 1080 x 1920. These values come from common practice, not from these pages.
2. Story specs.
3. Whether Instagram Login supports `share_to_feed` for reels. The pages do not mention it.

## 4. Insights

Request: `GET /<MEDIA_ID>/insights?metric=a,b,c` for a Post. `GET /<IG_ID>/insights` for the Channel. [S4], [S5]

### Post metrics (valid in November 2026)

| Metric | Image or carousel (FEED) | Reel | Story |
|---|---|---|---|
| `reach` | yes | yes | yes |
| `saved` | yes | yes | no |
| `shares` | yes | yes | yes |
| `views` (in development) | yes | yes | yes |
| `likes` | yes | yes | no |
| `comments` | yes | yes | no |
| `reposts` | yes | yes | yes |
| `total_interactions` (in development) | yes | yes | yes |
| `follows` | yes | no | yes |
| `profile_visits`, `profile_activity` | yes | no | yes |
| `replies`, `navigation` | no | no | yes |
| `ig_reels_avg_watch_time` | no | yes | no |
| `ig_reels_video_view_total_time`, `reels_skip_rate` (in development) | no | yes | no |

Source: [S4]. The Meta table does not say "carousel". It says insights are not available for items inside an album.
Request insights for the parent carousel ID. Test this.

"New followers from a Post" is the `follows` metric. It exists for FEED and STORY, not for reels. [S4]

Notes:

1. `impressions` is deprecated for media created after 2 July 2024. Use `views`. [S4], [S8]
2. `plays`, `clips_replays_count`, `ig_reels_aggregated_all_plays_count` and `video_views` are deprecated. [S8]
3. `total_likes`, `total_comments`, `total_views`, `link_clicks` (story) work with Facebook Login only. [S4], [S8]
4. Story metrics are available for 24 hours only. Read them before that time. [S4]
5. A story with fewer than 5 viewers returns error code 10: "Not enough viewers for the media to show insights". [S4]
6. The data can be up to 48 hours late. A missing value returns an empty `data` list, not 0. [S4]
7. Post metrics are kept for up to 2 years. [S4]
8. `period` in the answer is always `lifetime`. [S4]
9. The `story_insights` webhook does not work with Instagram Login. [S4] Use a timer, not a webhook.
10. `reach` for a Post is an estimate. [S4]

### Channel metrics

Use `period=day`. Most use `metric_type=total_value`. [S5]

| Metric | Type | Notes |
|---|---|---|
| `reach` | total_value, time_series | Breakdown `media_product_type`, `follow_type` |
| `views` | total_value | Replaces `impressions`. In development. |
| `accounts_engaged` | total_value | |
| `likes`, `comments`, `saves`, `shares`, `reposts`, `replies` | total_value | |
| `total_interactions` | total_value | |
| `follows_and_unfollows` | total_value | Breakdown `follow_type`. Not returned under 100 followers. |
| `profile_links_taps` | total_value | Breakdown `contact_button_type` |
| `follower_demographics`, `engaged_audience_demographics` | lifetime | Needs `timeframe`. Under 100 followers: no data. |
| `follower_count` | daily | Named only in the limitations note. Needs 100 followers. Not verified. |
| `online_followers` | | Last 30 days. Needs 100 followers. |

Source: [S5].

Notes:

1. `impressions` is deprecated for all versions since 2025-04-21. [S5], [S8]
2. Six user metrics were removed: `email_contacts`, `get_direction_clicks`, `profile_views`, `text_message_clicks`,
   `website_clicks`, `phone_call_clicks`. [S8]
3. A bad breakdown returns "An unknown error has occurred". Ask for incompatible metrics in separate calls. [S5]
4. `since` and `until` are Unix times. With none, the API looks back 24 hours. The page states no maximum window. [S5]
5. The insights guide says user metrics are stored for up to 90 days. [S10] The media reference says 2 years for Post metrics. [S4]
   Store daily totals ourselves.
6. For "new followers per day", use `follower_count` or `follows_and_unfollows`. Both need 100 followers.
   A new test Channel has fewer than 100 followers. Expect empty or failed follower metrics on it.
   This can block part of the spike. Use a Channel with 100 or more followers for this part.

## 5. Decision after the spike

If publishing works for all four formats and Post metrics return values, the browser worker is not needed for those.
If a format fails, record the exact API error. Then decide on a browser adapter for that format only.

## Checklist

Time: about 30 minutes. A person does sections A to C and signs in at D. The scripts do the rest. Nobody copies a token.

Before you start:

1. Choose one test Channel. It is an Instagram account that the company owns.
2. Know the Instagram login for that account.
3. Know the login of a person with admin access to the business portfolio "Perfect Genlabs".

### A. Make the Instagram account a professional account

1. Open the Instagram app on the phone. Sign in to the test Channel.
2. Tap **Profile > menu (three lines) > Settings and activity**.
3. Find **Account type and tools**. Tap **Switch to professional account**. Choose **Creator** or **Business**.
4. Open **Settings and activity > Account privacy**. Make sure **Private account** is off. The test account must be public. [S6]
5. Do not link a Facebook Page. Instagram Login does not need one.

### B. Create the Meta app

1. Open https://developers.facebook.com/apps/. Sign in with the person that has portfolio access.
2. Click **Create App** (top right).
3. Enter an app name, for example `Perfect Genlabs Social`. Enter a contact email.
4. Connect the app to the business portfolio **Perfect Genlabs**. If the step is not in the wizard, use **App settings > Basic** later.
5. For the use case, choose **Other**. Click **Next**.
6. For the app type, choose **Business**. Click **Next**, then **Create app**.
7. On the dashboard, find the **Instagram** product. Click **Set up**.
8. Open **Instagram > API setup with Instagram business login**. This page makes the token.
9. Do not switch the app to Live mode. Leave the app in Development mode.

### C. Add the Channel as a tester

1. In the app, open **App roles > Roles**.
2. Open the **Instagram Testers** tab. Click **Add People**.
3. Enter the Instagram user name of the test Channel. Click **Add**.
4. Accept the invite in Instagram. On the web, open https://www.instagram.com/accounts/manage_access/.
   Open the **Tester Invites** tab. Click **Accept**.
   Phone path: **Settings and activity > Website permissions > Apps and websites > Tester invites**.
5. Return to the Meta app. The Channel must show as an accepted tester.

Meta pages do not list the paths in this section. Check them on screen.

### D. Connect the Channel with Instagram business login

Decision on 2026-11-08: nobody copies a token by hand. The spike uses the same sign-in flow as the portal's
"Connect Instagram" button. The script `graph:connect` runs it. [S7]

1. In the app, open **Instagram > API setup with Instagram login > 3. Set up Instagram business login >
   Business login settings**.
2. Add `http://localhost:8765/instagram/callback` to **OAuth redirect URIs**. Save.
   If the dashboard does not accept an `http` URI, add `https://localhost:8765/instagram/callback`.
   Then add `--redirect-uri https://localhost:8765/instagram/callback` to the command in step 3.
3. In a terminal, in the repository root, run:

   ```bash
   pnpm --filter @perfect-genlabs/social-media graph:connect
   ```

4. The first time, the script asks for the Instagram app ID and the app secret.
   They are on the same **Business login settings** page. The script stores them with sops. It does not show the secret.
5. The browser opens the Instagram sign-in page. Sign in as the Channel. Accept the three permissions.
6. The script catches the redirect. With the `https` URI, the browser shows an error page.
   Copy the full address from the address bar and paste it in the terminal.
7. The script exchanges the code for a 60-day token. It stores `INSTAGRAM_ACCESS_TOKEN`, `INSTAGRAM_USER_ID` and
   `INSTAGRAM_TOKEN_EXPIRES_AT` in `secrets.sops.env`. It prints no token.
8. After 24 hours, test the refresh: `pnpm --filter @perfect-genlabs/social-media graph:connect -- --refresh`.

Flow, from [S7]:

1. `GET https://www.instagram.com/oauth/authorize` with `client_id` (the Instagram app ID), `redirect_uri`,
   `response_type=code`, `scope`, `state`. Optional: `force_reauth`, `enable_fb_login=false`.
2. The redirect has `code` and `state`. A `#_` at the end is not part of the code. The code is valid for 1 hour, for one use.
3. `POST https://api.instagram.com/oauth/access_token` with `client_id`, `client_secret`,
   `grant_type=authorization_code`, `redirect_uri`, `code`. The answer has `access_token` (1 hour), `user_id`, `permissions`.
4. `GET https://graph.instagram.com/access_token?grant_type=ig_exchange_token` gives the 60-day token. Server only.
5. The redirect URI must match one URI in the dashboard exactly. [S7] does not say whether `http://localhost` is allowed.

### E. Run the spike

1. Run the first check:

   ```bash
   sops exec-env apps/social-media/secrets.sops.env 'pnpm --filter @perfect-genlabs/social-media graph:spike -- --dry-run'
   ```

2. Upload test media to a public URL. Use a JPEG for the image, a JPEG for each carousel item,
   an MP4 for the reel and a JPEG for the story. A URL that needs a login does not work.
3. Run the full spike. This publishes real Posts to the Channel.

   ```bash
   sops exec-env apps/social-media/secrets.sops.env 'pnpm --filter @perfect-genlabs/social-media graph:spike -- \
     --image-url https://example.com/a.jpg \
     --carousel-urls https://example.com/b.jpg,https://example.com/c.jpg \
     --reel-url https://example.com/d.mp4 \
     --story-url https://example.com/e.jpg'
   ```

4. Send the printed report to the team. The report has no token in it.
5. Delete the test Posts in the Instagram app if you do not want them.

## Sources

All pages are on developers.facebook.com. Read on 2026-11-07.

- S1: `/documentation/instagram-platform/overview`. API flavors, permissions, access levels, rate limit.
- S2: `/documentation/instagram-platform/content-publishing`. Endpoints, media types, limits, status codes, permissions.
- S3: `/docs/instagram-platform/instagram-api-with-instagram-login/get-started`. Token from dashboard, `/me`.
- S4: `/documentation/instagram-platform/reference/instagram-media/insights`. Post metrics.
- S5: `/documentation/instagram-platform/api-reference/instagram-user/insights`. Channel metrics.
- S6: `/documentation/instagram-platform/create-an-instagram-app`. Create an app.
- S7: `/documentation/instagram-platform/instagram-api-with-instagram-login/business-login`. Token exchange and refresh.
- S8: `/documentation/instagram-platform/changelog`. Deprecations and additions, 2025 and 2026.
- S9: `/docs/development/build-and-test/app-modes/`. Development mode and Live mode.
- S10: `/documentation/instagram-platform/insights`. Insights guide, 90-day note for user metrics.

A summarizing tool read the pages. It did not copy them. Check a key number on the page before you rely on it.
