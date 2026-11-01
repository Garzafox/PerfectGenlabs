# Social media

AI-generated virtual creators that Perfect Genlabs creates and runs on Instagram. It shares nothing with the website.

**Status: viability test.** No code yet. One persona, posted by hand, to find out whether this is worth building before
any Meta app, API integration or deploy.

## The test
4–6 weeks, one persona, 3–4 posts a week from a phone. It has to answer:

1. **Consistency:** can we produce the same face and style across 20–30 images, at a quality worth posting?
2. **Cost:** how much time and money does one post take?
3. **Interest:** follower growth, saves, shares and comments, next to similar real accounts.
4. **Platform:** do AI labels, reach suppression or account restrictions get in the way?

## Setup
- A new Instagram account switched to **Creator** (free): insights in the Instagram app, no API.
- The bio says the creator is AI-generated.
- A persona sheet: face references, style, settings, voice.
- A log per post: time spent, cost, reach, saves, shares, new followers.

## Rules either way
- Meta labels photorealistic AI content ("AI info"); disclose rather than hide it.
- Personas never like, comment on or follow each other to inflate numbers (coordinated inauthentic behaviour).
- A post that promotes Perfect Genlabs follows the website's supplement copy rules
  ([`apps/web/docs/mexico-suplementos-publicidad.md`](../web/docs/mexico-suplementos-publicidad.md)) and is marked as advertising.

## If the numbers are good
Automate the step that took longest in the log first. Then: a Meta app under the **Perfect Genlabs** business portfolio
(Facebook Login version, so publishing, insights, Business Discovery and Hashtag Search come from one app), and a web app
plus scheduled worker on Dokploy, following "Adding an app" in the [root README](../../README.md).
