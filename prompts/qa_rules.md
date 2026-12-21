# Pre-send QA rules (policy v1)

The QA gate runs after the agent returns a `BrazeCampaignPayload`. Deterministic checks are plain Python
(`backend/app/qa/`). Brand voice is also scored by an LLM judge. **Any `block` violation quarantines the
draft**; `warn` violations are shown but do not block.

"Copy" below means `subject` + `preheader` + `body_liquid`. "Featured products" means `payload.products`.

| Code | Severity | Fires when |
|---|---|---|
| `SEGMENT_NOT_FOUND` | block | `segment_id` is not a known segment. |
| `SKU_NOT_FOUND` | block | A featured SKU is not in the catalog. |
| `PRICE_MISMATCH` | block | A featured product's `price_cents` differs from its catalog current price (sale price if on sale, else list price). Or the copy contains a dollar amount (`$199`, `$199.00`, `$1,290`) that is not one of: a featured product's current price; or, for an on-sale featured product, its list price (strikethrough) or its savings amount (list price minus sale price). |
| `OUT_OF_STOCK` | block | A featured product has 0 units in total, or a size in `sizes_featured` has 0 units or does not exist for that product. |
| `REGION_BLOCKED` | block | A featured product does not ship to the segment's region. |
| `LIQUID_SYNTAX` | block | Copy fails to parse as Liquid, or uses a variable outside the allowed list. |
| `LIQUID_SYNTAX` | warn | `${first_name}` (or any profile field) is used without a `default` filter. |
| `UNGROUNDED_CLAIM` | block | **Scarcity** wording ("almost gone", "only N left", "selling fast", "few left", "limited stock", "last pairs") while no featured product is low stock (1-5 units in total). **Discount** wording ("% off", "save $", "save N%", "on sale", "marked down", "discount") while no featured product is on sale; or an "N% off" / "save N%" figure more than 1 point away from every featured on-sale product's real discount. **Policy** claims we have no data for: "free shipping", "free returns", "guaranteed delivery", "lowest price", "price match". |
| `OFF_BRAND_VOICE` | block | Copy contains a banned phrase from `prompts/brand_voice.md`, or has `!!`, or the LLM judge scores voice below 0.6. |
| `OFF_BRAND_VOICE` | warn | Subject longer than 60 characters, or judge score from 0.6 up to (not including) 0.75. |

## Allowed Liquid (Braze syntax)

- Profile fields: `${first_name}`, `${last_name}`, `${email_address}`, `${country}`, `${language}`
- Custom attributes: `custom_attribute.${favorite_brand}`, `custom_attribute.${shoe_size}`,
  `custom_attribute.${loyalty_tier}`, `custom_attribute.${last_viewed_sku}`
- Tags: `{% if %}`, `{% elsif %}`, `{% else %}`, `{% endif %}`, `{% assign %}`
- Filters: any standard Liquid filter (`default`, `upcase`, `capitalize`, ...)
- Example: `Hey {{${first_name} | default: 'there'}}`, `{% if custom_attribute.${shoe_size} == '12' %}`
