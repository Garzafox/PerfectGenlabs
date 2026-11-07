# OpenRouter image models for persona face consistency

Date of research: 2026-11-07.
Scope: models for `POST /api/v1/images` that accept `input_references`.
Use case: 5 to 10 approved face images per persona, sent with every generation.

## Answer summary

1. No vendor guarantees one face across many images. Only ByteDance and Google make written claims about faces or characters.
2. Test `google/gemini-3-pro-image` first. It supports 4:5 and 9:16. Google documents up to 5 character references. Price is about $0.134 per image at 1K or 2K.
3. Test `bytedance-seed/seedream-4.5` second. It accepts 14 references, supports 4:5 and 9:16, and costs $0.04 per image.
4. The OpenAI GPT Image models accept 16 references, but OpenRouter lists no 4:5 ratio for them. FLUX.2 Pro accepts 8 references and also lists no 4:5.
5. A reference set of 10 images is too large for Google's documented 5 character references. Choose the best 4 or 5 images per request.

## Comparison table

All values come from `GET https://openrouter.ai/api/v1/images/models` and the per-model `/endpoints` route, read on 2026-11-07.
"Refs" is the `input_references` maximum. "4:5" and "9:16" mean the value is in the `aspect_ratio` enum. "1:1" is in every row.

| Slug | Refs | 4:5 | 9:16 | Resolution values | OpenRouter price | Vendor face guidance |
|---|---|---|---|---|---|---|
| `google/gemini-3-pro-image` | 14 | yes | yes | 1K, 2K, 4K | $0.000002 per input token, $0.00012 per output token | Up to 5 character images |
| `google/gemini-3.1-flash-image` | 14 | yes | yes | 512, 1K, 2K, 4K | $0.00006 per output token (Vertex US: $0.000066) | Up to 4 character images |
| `bytedance-seed/seedream-4.5` | 14 | yes | yes | 1K, 2K, 4K | $0.04 per output image, input free | Product page claims facial features are kept |
| `bytedance-seed/seedream-5-0-pro` | 14 | yes | yes | 1K, 2K | $0.045 per image, $0.09 high resolution, $0.003 per input image | Not found |
| `black-forest-labs/flux.2-pro` | 8 | no | yes | none listed | $0.03 per megapixel | "Maintaining identity" claim, no method |
| `black-forest-labs/flux-3-image` | 10 | yes | yes | 768 to 4K | $0.048 at 1K, $0.10 at 2K, $0.607 at 4K | Not found |
| `openai/gpt-image-2` | 16 | no | yes | none listed | $0.000008 per input image token, $0.00003 per output image token | Not found |
| `openai/gpt-image-2.6-sunburst` | 16 | no | yes | none listed | Same token rates as gpt-image-2 | Not found |

Other models in the list, not studied in depth: `sourceful/riverflow-v2.6-pro` (10 refs, 4:5), `tencent/hy-image-v3.5-preview` (20 refs, 4:5), `krea/k3-edit` (8 refs, 4:5), `qwen/qwen-image-2.1-pro` (4 refs). I found no vendor identity guidance for them.

## Details with citations

### OpenRouter API behavior

1. `input_references` is an array of `{"type": "image_url", "image_url": {"url": "..."}}`. The URL can be HTTP(S) or a base64 data URL. Source: https://openrouter.ai/docs/features/multimodal/image-generation
2. The docs say the number of references "varies by provider". The real limit per model is in the models JSON. Sources: https://openrouter.ai/docs/features/multimodal/image-generation and https://openrouter.ai/api/v1/images/models
3. The docs list no mask parameter. Source: https://openrouter.ai/docs/features/multimodal/image-generation
4. `markup` is a transparent PNG overlay the same size as the first reference. Only markup-capable models use it. The documented example is `openai/gpt-image-2.6`. Source: https://openrouter.ai/docs/features/multimodal/image-generation
5. The docs list `aspect_ratio` values `1:1`, `4:5`, `9:16` and others. "Providers clamp to their supported subset." Source: https://openrouter.ai/docs/features/multimodal/image-generation
6. Billing is all-or-nothing. A failed generation returns 502 and costs nothing. Source: https://openrouter.ai/docs/features/multimodal/image-generation
7. Each response has `usage.cost` in USD. Use it to measure the real price per image. Source: https://openrouter.ai/google/gemini-3-pro-image

### Google Gemini image models

1. Slugs: `google/gemini-3-pro-image` (the list also has `google/gemini-3-pro-image-preview`), `google/gemini-3.1-flash-image`, and `google/gemini-2.5-flash-image` (3 refs only). Source: https://openrouter.ai/api/v1/images/models
2. `google/gemini-3-pro-image` has 14 refs, `n` fixed at 1, and aspect ratios `1:1 2:3 3:2 3:4 4:3 4:5 5:4 9:16 16:9 21:9`. Source: https://openrouter.ai/api/v1/images/models/google/gemini-3-pro-image/endpoints
3. Google splits the 14 references by type. Gemini 3 Pro Image takes up to 6 objects, up to 5 characters, and up to 3 style references. Gemini 3.1 Flash Image takes up to 10 objects and up to 4 characters. Source: https://aistudio.google.com/docs/image-generation
4. Google says "Multi-turn conversation is the recommended way to iterate on images." OpenRouter `POST /api/v1/images` is single-turn. Source: https://aistudio.google.com/docs/image-generation
5. Google warns that the Lite model is "Not optimized for multiple reference inputs". Do not use `google/gemini-3.1-flash-lite-image` for this job. Source: https://aistudio.google.com/docs/image-generation
6. Google list prices: Gemini 3 Pro Image is $0.134 per image at 1K and 2K and $0.24 at 4K. Input is $0.0011 per image. Gemini 3.1 Flash Image is $0.067 at 1K, $0.101 at 2K, $0.151 at 4K. Source: https://aistudio.google.com/docs/pricing
7. OpenRouter says it adds no markup to the provider price. Source: https://openrouter.ai/google/gemini-3-pro-image
8. Mask or inpainting support through OpenRouter: not found.

### ByteDance Seedream

1. Slugs: `bytedance-seed/seedream-4.5`, `bytedance-seed/seedream-5-0-pro`, `-lite`, `-flash`. Source: https://openrouter.ai/api/v1/images/models
2. Seedream 4.5 has 14 refs, `n` up to 10, 18 aspect ratios including `1:1`, `4:5`, `9:16`, and 1K, 2K, 4K. Source: https://openrouter.ai/api/v1/images/models/bytedance-seed/seedream-4.5/endpoints
3. Price in the endpoint JSON is $0.04 per output image and $0 per input image. The OpenRouter docs page shows $0.05 as an example. The JSON and the model page ($0.04) agree, so use $0.04. Sources: https://openrouter.ai/api/v1/images/models/bytedance-seed/seedream-4.5/endpoints and https://openrouter.ai/docs/features/multimodal/image-generation
4. ByteDance says the model "preserves the reference image's facial features, lighting, color tone, and other details." It gives no number or test. Source: https://seed.bytedance.com/en/seedream4_5
5. A search result for the BytePlus API reference states a limit of 14 reference images for Seedream 4.5, and that input plus output images must total 15 or fewer in image-set mode. I could not load that page text. Treat this as unconfirmed. Source: https://docs.byteplus.com/en/docs/ModelArk/1541523
6. The BytePlus "Seedream 4.0-4.5 prompt guide" did not load. Prompt guidance on identity: not found. Source tried: https://docs.byteplus.com/en/docs/ModelArk/1829186
7. The `seed` parameter exists, but OpenRouter says determinism "is not guaranteed for every provider". Source: https://openrouter.ai/bytedance-seed/seedream-4.5
8. Mask support: not found.

### Black Forest Labs FLUX

1. `black-forest-labs/flux.2-pro` has 8 refs and ratios `1:1 4:3 3:4 3:2 2:3 16:9 9:16 21:9 auto`. It has no 4:5. Price is $0.03 per megapixel. Source: https://openrouter.ai/api/v1/images/models/black-forest-labs/flux.2-pro/endpoints
2. `black-forest-labs/flux-3-image` has 10 refs and includes 4:5. Prices are $0.048 (1K), $0.10 (2K), $0.607 (4K). Source: https://openrouter.ai/api/v1/images/models/black-forest-labs/flux-3-image/endpoints
3. BFL says FLUX.2 can "maintain identity across complex scenes". Max, Pro, and Flex take up to 8 references through the API. The page does not say how to get consistency and gives no guarantee. Source: https://docs.bfl.ai/flux_2/flux2_overview
4. The BFL editing page has no tips for faces or characters. Source: https://docs.bfl.ai/flux_2/flux2_image_editing
5. FLUX Kontext is not in the OpenRouter images list. Not found.
6. Mask support: not found.

### OpenAI GPT Image

1. Slugs in the list: `openai/gpt-image-2`, `openai/gpt-image-2.5-sunburst`, `-flare`, `openai/gpt-image-2.6-sunburst`, `-flare`. The OpenRouter docs name `openai/gpt-image-2.6`, which is not an exact slug in the list. Use the slugs from the list. Sources: https://openrouter.ai/api/v1/images/models and https://openrouter.ai/docs/features/multimodal/image-generation
2. All have 16 refs and ratios `1:1 3:2 2:3 4:3 3:4 16:9 9:16 21:9 auto`. They have no 4:5. Source: https://openrouter.ai/api/v1/images/models/openai/gpt-image-2/endpoints
3. OpenAI processes every image input at high fidelity for `gpt-image-2`. Reference images raise the input token count. Source: https://developers.openai.com/api/docs/guides/image-generation
4. OpenAI size rules: sides are multiples of 16, ratio between 1:3 and 3:1, maximum edge 3840 pixels. A 4:5 size is valid at OpenAI, but OpenRouter does not list it. Source: https://developers.openai.com/api/docs/guides/image-generation
5. Mask editing is prompt-based and "may not follow its exact shape". With several inputs, the mask applies to the first image. Markup is for the 2.5 and 2.6 models and cannot be combined with a mask. This is the OpenAI API. OpenRouter documents no mask parameter. Source: https://developers.openai.com/api/docs/guides/image-generation
6. Output costs $30 per million tokens, image input $8 per million tokens. OpenAI gives no price per image in the part I read. OpenRouter example: 16:9 high quality cost $0.13. Sources: https://developers.openai.com/api/docs/guides/image-generation and https://openrouter.ai/docs/features/multimodal/image-generation
7. Identity or face guidance and the maximum input image count in the OpenAI docs: not found. (The 16 limit comes from OpenRouter JSON.)

## Open risks

1. Reference limit mismatch. Gemini lists 14 references in total but only 4 or 5 for characters. A 10-image face set may lower quality. Test sets of 3, 5, and 10 images.
2. No vendor gives a measured consistency score. All "consistency" claims are marketing text. Run an own test with a fixed prompt list and a face-similarity score.
3. OpenRouter lists no 4:5 for the OpenAI and FLUX.2 Pro models. Crop 3:4 output to 4:5 or use another model.
4. Providers can refuse a parameter that OpenRouter lists. Check each model with a real request. Source: https://openrouter.ai/google/gemini-3-pro-image
5. Seedream price differs between the docs example ($0.05) and the endpoint JSON ($0.04). Check `usage.cost` on real calls.
6. Gemini and OpenAI prices are per token on OpenRouter. The cost per image depends on size and input references. Measure it.
7. The BytePlus API reference and prompt guide did not load. The Seedream limit and identity advice are not confirmed in primary text.
8. Model lists change often. Read the models JSON again before you build.
9. Policy risk. Image providers can block faces they judge to be real people. Test with the approved AI persona images before you commit.
