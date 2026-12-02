# Graph API spike: publish and read insights on one Channel

Issue: [#62](https://github.com/Garzafox/PerfectGenlabs/issues/62). Map: [#52](https://github.com/Garzafox/PerfectGenlabs/issues/52).
Related: [#59](https://github.com/Garzafox/PerfectGenlabs/issues/59), [#70](https://github.com/Garzafox/PerfectGenlabs/issues/70), [#72](https://github.com/Garzafox/PerfectGenlabs/issues/72).
Date: 2026-12-02. Version of the Graph API in the docs: v27.0.

## Status of this spike

This document is a desk study of the official Meta docs. No live call was made. No token was used.
Each fact has a source in the Sources section. A fact marked "not verified" is not on the page that we read.
Section 9 lists the live steps that only the owner can do, with the exact requests.

The earlier notes are on the branch `spike/instagram-graph-api`. They describe "Instagram API with Instagram Login".
[ADR 0001](../adr/0001-instagram-unified-login.md) replaces that plan: the portal uses **Instagram API with Unified login**.
This document follows the ADR. Where the old notes and this document differ, this document is correct.

## 1. Answer in short

1. The Graph API can publish image, carousel, reel and story. It is documented for Unified login. [S1]
2. It can read Post metrics (`reach`, `saved`, `shares`, `views`, `follows`) and daily Channel totals. [S3, S4]
3. The company owns every Channel. Standard Access and Development mode are enough. No App Review is needed. [S2, S7]
   Meta does not say this in one sentence for Instagram. The live test in section 9 must confirm it.
4. Insights have three limits: a delay of up to 48 hours, no data for a Story after 24 hours, and no follower metrics under 100 followers. [S3, S4]
5. The browser worker is needed only for what the API cannot do: create the account, and any format that fails the live test.
   Publishing and Post metrics do not need it.

## 2. Flow: connect, publish, read insights

```mermaid
sequenceDiagram
    autonumber
    participant Op as Operator
    participant Portal as Portal (Convex)
    participant Meta as Meta (facebook.com, graph.facebook.com)
    participant IG as Instagram

    Note over Op,Portal: Connect (one time for each Channel)
    Op->>Portal: Click "Connect Instagram"
    Portal->>Meta: Redirect to /v27.0/dialog/oauth (config_id, state)
    Op->>Meta: Sign in and grant permissions
    Meta->>Portal: Redirect with code (valid 1 hour)
    Portal->>Meta: GET /v27.0/oauth/access_token (app ID, app secret, code)
    Meta-->>Portal: Access token
    Portal->>Meta: GET /me/assigned_instagram_accounts
    Meta-->>Portal: Instagram account IDs
    Portal->>Portal: Store token encrypted on the Channel

    Note over Portal,IG: Publish one image Post
    Portal->>Meta: POST /IG_ID/media (image_url, caption, is_ai_generated=true)
    Meta-->>Portal: Container ID
    Meta->>Portal: Fetch image_url (public signed R2 URL)
    loop Once each minute, at most 5 minutes
        Portal->>Meta: GET /CONTAINER_ID?fields=status_code
        Meta-->>Portal: IN_PROGRESS, then FINISHED
    end
    Portal->>Meta: POST /IG_ID/media_publish (creation_id)
    Meta-->>Portal: Media ID
    Meta->>IG: Post appears on the Channel

    Note over Portal,Meta: Read insights
    Portal->>Meta: GET /MEDIA_ID/insights?metric=reach,saved,shares,views,follows
    Meta-->>Portal: Values (empty list if not ready)
    Portal->>Meta: GET /IG_ID/insights?metric=reach,views,...&period=day&metric_type=total_value
    Meta-->>Portal: Daily totals
    Portal->>Portal: Store each snapshot in insights tables
```

Insights timing for each Post:

```mermaid
flowchart LR
    P[Published] --> A[Read after 1 hour]
    A --> B[Read after 24 hours]
    B --> C[Read after 72 hours: data is final]
    C --> D[Read after 7 days]
    S[Story] --> S1[Read at 20 hours: last read before the 24-hour limit]
```

## 3. Permissions, access and limits

| Topic                 | Fact                                                                                                                                            | Source |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Login type            | Unified login: host `graph.facebook.com`, needs a business portfolio, no Facebook Page needed. Meta recommends it for new apps.                 | S2     |
| Publish permission    | `instagram_basic`, `instagram_content_publish`                                                                                                  | S1     |
| Insights permission   | `instagram_basic`, `instagram_manage_insights` (and `pages_read_engagement` in the Facebook Login description)                                  | S3, S4 |
| Extra permissions     | `ads_management` and `ads_read` only if the app user has a Business Manager role on the Page                                                    | S1, S3 |
| Token type            | Business Integration System User (BISU) token. Default: never expires. Option `set_token_expires_in_60_days`: 60 days.                          | S1, S8 |
| Token loss            | The client business can remove the app under Connected apps. The token then stops working.                                                      | S8     |
| Standard Access       | Default. For apps that serve only accounts you own or manage.                                                                                   | S2     |
| Advanced Access       | Needed to serve accounts you do not manage. Needs App Review and Business Verification.                                                         | S2     |
| Development mode      | No App Review. Only people with a role on the app can use the permissions.                                                                      | S7     |
| Live mode             | Each permission needs App Review.                                                                                                               | S7     |
| Publish limit         | 100 API-published Posts in 24 hours (moving). A carousel counts as one. The same page also says 50. Read `GET /IG_ID/content_publishing_limit`. | S1     |
| API call limit        | Calls in 24 hours = 4800 x number of impressions. Rolling window. For each app and each app user.                                               | S2     |
| Carousel              | Up to 20 items. Put `is_ai_generated` on the parent only.                                                                                       | S1     |
| Image format          | JPEG only. MPO and JPS are not supported.                                                                                                       | S1     |
| Media hosting         | Public URL while Meta fetches it. Or a resumable upload to `rupload.facebook.com` (Facebook Login).                                             | S1     |
| Container life        | A container expires after 24 hours if you do not publish it.                                                                                    | S1     |
| Status polling        | Once each minute, at most 5 minutes.                                                                                                            | S1     |
| Webhook for Posts     | `story_insights` works with Unified login. No webhook gives publish status or Post metrics.                                                     | S5, S6 |
| Post metric delay     | Up to 48 hours. Missing data returns an empty list, not 0.                                                                                      | S3     |
| Post metric retention | Up to 2 years.                                                                                                                                  | S3     |
| Story metrics         | Available 24 hours only. Under 5 viewers: error 10.                                                                                             | S3     |
| Channel metrics       | `period=day`. `follower_count`, `online_followers`, `follows_and_unfollows` and `follower_demographics` need 100 followers.                     | S4     |
| Channel time range    | `since` and `until` are Unix times. Default: last 24 hours. The page gives no maximum.                                                          | S4     |
| Video specs           | Not on the content publishing page. Not verified.                                                                                               | S1     |

## 4. Publish by format

| Format   | Container request                                                                               | Notes                                                                              |
| -------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Image    | `POST /IG_ID/media` with `image_url`, `caption`, `alt_text`, `is_ai_generated=true`             | JPEG only. `alt_text` works for images only.                                       |
| Carousel | Child: `image_url`, `is_carousel_item=true`. Parent: `media_type=CAROUSEL`, `children=id1,id2`. | Up to 20 items. First item sets the crop (1:1 default).                            |
| Reel     | `media_type=REELS`, `video_url`                                                                 | A published reel shows `media_type=VIDEO`. Use `media_product_type` to find reels. |
| Story    | `media_type=STORIES`, `image_url` or `video_url`                                                | A published story shows `IMAGE` or `VIDEO`.                                        |

All formats then use `GET /CONTAINER_ID?fields=status_code` and `POST /IG_ID/media_publish`.
Status values: `IN_PROGRESS`, `FINISHED`, `ERROR`, `EXPIRED`, `PUBLISHED`. [S1]
The first slice needs only the image format ([#70](https://github.com/Garzafox/PerfectGenlabs/issues/70)).

## 5. Insights metrics

Post metrics (`GET /MEDIA_ID/insights`): [S3]

| Metric                                  | Image or carousel | Reel | Story |
| --------------------------------------- | ----------------- | ---- | ----- |
| `reach`                                 | yes               | yes  | yes   |
| `saved`                                 | yes               | yes  | no    |
| `shares`                                | yes               | yes  | yes   |
| `views`                                 | yes               | yes  | yes   |
| `likes`, `comments`                     | yes               | yes  | no    |
| `follows` (new followers from the Post) | yes               | no   | yes   |
| `profile_visits`, `profile_activity`    | yes               | no   | yes   |
| `ig_reels_avg_watch_time`               | no                | yes  | no    |

- `impressions` is deprecated for media after 2 July 2024. Use `views`.
- The response `period` is always `lifetime`.
- Insights are not available for an item inside an album. Request the parent carousel ID. Not verified; the live test checks it.

Channel metrics (`GET /IG_ID/insights`, `period=day`, `metric_type=total_value`): [S4]
`reach`, `views`, `accounts_engaged`, `likes`, `comments`, `saves`, `shares`, `reposts`, `replies`, `total_interactions`,
`follows_and_unfollows`, `profile_links_taps`, and the demographics metrics.
Only `reach` supports `metric_type=time_series`. A bad breakdown returns "An unknown error has occurred", so ask for metrics with breakdowns in separate calls.
The `views` row names the breakdown `follower_type` in one place and `follow_type` in another. The live test must check the key.

## 6. Webhooks

1. Unified login supports nine fields: `comments`, `live_comments`, `mentions`, `message_reactions`, `messages`, `messaging_postbacks`, `messaging_referral`, `messaging_seen`, `story_insights`. [S6]
2. For insights, only `story_insights` exists. It needs `instagram_manage_insights`. Use it to capture Story metrics before the 24-hour limit. [S3, S6]
3. No webhook reports the publish status of a container. Poll `status_code`.
4. No webhook gives Post or Channel daily metrics. Poll on a schedule.
5. Meta says webhooks have no history. The endpoint must answer fast and handle duplicates. [S5]
6. Set the callback URL and the fields in the App Dashboard, tab "API setup with Unified login", section "Configure webhooks". [S5]
7. The handshake and the signature header are not on the pages that we read. Not verified. See the Webhooks setup guide before the build.

## 7. Facebook Pages (out of scope for the first slice)

[#53](https://github.com/Garzafox/PerfectGenlabs/issues/53) limits the portal to Instagram. For later:

- A Page photo: `POST /PAGE_ID/photos` with `url`. A Page Post: `POST /PAGE_ID/feed`. [S9]
- Permissions: `pages_manage_posts`, `pages_read_engagement`, and others. The app user needs the `CREATE_CONTENT` task on the Page. [S9]
- A Page needs a Page access token. The Page insights metrics were not read in this spike. Not verified.
- Instagram Unified login does not require a Page. The same Meta app can add Facebook Pages later.

## 8. Risks and recommendation

| #   | Risk                                                                                                              | Effect                                                                                            | Mitigation                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Publish limit is 50 or 100 in 24 hours (the page says both).                                                      | A busy Channel stops.                                                                             | Plan with 50. Read `content_publishing_limit` before each publish. Do not retry blindly.                                                  |
| 2   | Development mode may not allow Standard Access publish for tester accounts. Meta does not say it in one sentence. | The whole plan needs App Review.                                                                  | Run the live test (section 9) before the build.                                                                                           |
| 3   | Each Channel must join the business portfolio, and only people with a role can sign in.                           | Channel setup stays semi-manual. See [#72](https://github.com/Garzafox/PerfectGenlabs/issues/72). | Keep the guided steps. Move to Live mode with Advanced Access only if the portal serves accounts that the company does not own.           |
| 4   | A BISU token can stop working when the client business removes the app, or after 60 days when that option is on.  | Publishing fails without notice.                                                                  | Choose the never-expire configuration. Check the token with `GET /me` each day. Set the Channel state to `reconnect` on error code 190.   |
| 5   | Story metrics expire after 24 hours. Under 5 viewers there is no data.                                            | Missing Story data.                                                                               | Use the `story_insights` webhook, and a read at 20 hours as a fallback.                                                                   |
| 6   | Metrics lag up to 48 hours.                                                                                       | A fresh Post shows empty data.                                                                    | Show "pending", not 0. Read again at 1, 24, 72 hours and 7 days. Keep each snapshot.                                                      |
| 7   | Follower metrics need 100 followers.                                                                              | New Channels have no daily follower data.                                                         | Count followers from the profile field `followers_count`. Not verified for Unified login.                                                 |
| 8   | Meta needs a public image URL.                                                                                    | A private R2 bucket cannot serve Meta.                                                            | Use a signed R2 URL with a short life for each publish.                                                                                   |
| 9   | The Graph API version changes. The docs use v27.0.                                                                | Metrics and fields change.                                                                        | Pin the version in one adapter constant. Read the changelog each quarter.                                                                 |
| 10  | AI label. Meta added `is_ai_generated` on 2026-06-22.                                                             | Posts may carry no label.                                                                         | Set `is_ai_generated=true` on each Persona Post. This matches the AI flag in [#67](https://github.com/Garzafox/PerfectGenlabs/issues/67). |
| 11  | Account risk. A new account that posts only by API may look like a bot.                                           | Instagram can limit the Channel.                                                                  | Keep the human setup and a slow start. This risk is the same for the browser worker, and larger there.                                    |

### Recommendation for the portal design

1. Build the `publishing` context with one Instagram adapter on the Graph API (Unified login). Do not build the browser worker for publishing or for Post metrics.
2. Keep the worker only as a fallback for a format that fails the live test. The "Not yet specified" worker design in [#52](https://github.com/Garzafox/PerfectGenlabs/issues/52) stays out of the first slice.
3. Model the publish as three idempotent Steps: create container, wait for `FINISHED`, publish. Store the container ID before the next call. A retry then never publishes twice.
4. Write the adapter behind a port with a fake for tests, as [#79](https://github.com/Garzafox/PerfectGenlabs/issues/79) plans. The fake must support: slow container, `ERROR` container, rate-limit answer, token error 190.
5. Run a Convex scheduled function for `insights`: read each Post at 1 hour, 24 hours, 72 hours and 7 days, and read the Channel totals once each day. Store every snapshot with its read time.
6. Use the `story_insights` webhook only when the Story format enters scope.
7. Keep the confirmation switch of [#70](https://github.com/Garzafox/PerfectGenlabs/issues/70) as planned. Do not make the slice wait for the live test of reels and stories: the slice needs only the image.
8. Move the "ready check" of [#72](https://github.com/Garzafox/PerfectGenlabs/issues/72) to use `content_publishing_limit` and `GET /me/assigned_instagram_accounts`.

## 9. Owner steps (live test, not done)

A person with a role on the Meta app "Social Managment" does these steps on one real Channel. Do not paste a token in a chat or an issue.
Run the requests with sops (`sops exec-env apps/social-media/secrets.sops.env '...'`). Replace each value in capitals.

1. Connect the Channel with Unified login (`config_id` `1071361442612416`). Read the IDs:

   ```text
   GET https://graph.facebook.com/v27.0/me/assigned_instagram_accounts?access_token=TOKEN
   GET https://graph.facebook.com/v27.0/me?fields=client_business_id&access_token=TOKEN
   ```

2. Read the real publish limit (answers the 50 or 100 question):

   ```text
   GET https://graph.facebook.com/v27.0/IG_ID/content_publishing_limit?fields=config,quota_usage&access_token=TOKEN
   ```

3. Publish one image in Development mode (answers the App Review question):

   ```text
   POST https://graph.facebook.com/v27.0/IG_ID/media
        image_url=PUBLIC_JPEG_URL  caption=Spike%20test  is_ai_generated=true
   GET  https://graph.facebook.com/v27.0/CONTAINER_ID?fields=status_code
   POST https://graph.facebook.com/v27.0/IG_ID/media_publish   creation_id=CONTAINER_ID
   ```

4. Publish one carousel, one reel (`media_type=REELS`, `video_url`) and one story (`media_type=STORIES`). Record any error text.
5. Read Post metrics right after publish, after 24 hours and after 72 hours. Record the delay:

   ```text
   GET https://graph.facebook.com/v27.0/MEDIA_ID/insights?metric=reach,saved,shares,views,follows&access_token=TOKEN
   GET https://graph.facebook.com/v27.0/CAROUSEL_MEDIA_ID/insights?metric=reach,saved,shares,views&access_token=TOKEN
   GET https://graph.facebook.com/v27.0/STORY_MEDIA_ID/insights?metric=reach,shares,views,follows&access_token=TOKEN
   ```

6. Read the Channel totals, and test the follower metrics under 100 followers:

   ```text
   GET https://graph.facebook.com/v27.0/IG_ID/insights?metric=reach,views,accounts_engaged,likes,comments,saves,shares&period=day&metric_type=total_value&access_token=TOKEN
   GET https://graph.facebook.com/v27.0/IG_ID/insights?metric=follows_and_unfollows&period=day&metric_type=total_value&breakdown=follow_type&access_token=TOKEN
   GET https://graph.facebook.com/v27.0/IG_ID?fields=followers_count&access_token=TOKEN
   ```

7. Check the token life and the refresh path. Read the expiry of the token with `GET /debug_token?input_token=TOKEN&access_token=APP_TOKEN` and record `expires_at`.
8. Post the results as a comment on [#62](https://github.com/Garzafox/PerfectGenlabs/issues/62). Close the issue when steps 2, 3 and 5 pass.

Questions that only a live call answers:

| Question                                                         | Request |
| ---------------------------------------------------------------- | ------- |
| 50 or 100 Posts in 24 hours?                                     | Step 2  |
| Does a role user publish in Development mode without App Review? | Step 3  |
| Do reel and story publish work with Unified login?               | Step 4  |
| Do carousel insights work on the parent ID?                      | Step 5  |
| Which key does the `views` breakdown use?                        | Step 6  |
| Does `followers_count` work under 100 followers?                 | Step 6  |
| Does the token expire?                                           | Step 7  |

## Existing repo code

1. The repo has no Graph API call yet. The search for `graph.facebook.com` finds only [ADR 0001](../adr/0001-instagram-unified-login.md).
2. `apps/social-media/convex/personas/channelSecrets.ts` keeps encrypted Channel secrets. See [ADR 0005](../adr/0005-encrypted-channel-passwords.md). The token can use the same store.
3. The branch `spike/instagram-graph-api` has `graph-connect.mjs` and `graph-api-spike.mjs`. They use the old Instagram Login flow and are not tested.

## Sources

All pages are on developers.facebook.com. Read on 2026-12-02. A summarizing tool read the pages. Check a key number on the page before you rely on it.

- S1: `/documentation/instagram-platform/content-publishing`. Endpoints, media types, limits, status codes, permissions.
- S2: `/documentation/instagram-platform/overview`. Login types, access levels, rate limit, token types.
- S3: `/documentation/instagram-platform/reference/instagram-media/insights`. Post metrics, delay, retention, Story limit.
- S4: `/documentation/instagram-platform/api-reference/instagram-user/insights`. Channel metrics, 100-follower rule.
- S5: `/documentation/instagram-platform/webhooks`. Webhook set-up and limits.
- S6: `/documentation/instagram-platform/webhooks/fields`. Webhook fields for each login type.
- S7: `/docs/development/build-and-test/app-modes/`. Development mode and Live mode.
- S8: `/docs/facebook-login/facebook-login-for-business`. BISU tokens, expiry, configurations.
- S9: `/docs/pages-api/posts`. Facebook Page photo and feed Posts.
- S10: `/documentation/instagram-platform/changelog`. 2026 changes (`is_ai_generated` on 2026-06-22).
