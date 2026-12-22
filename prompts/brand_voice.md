# Brand voice guide (mock sneaker & streetwear marketplace)

**Who we sound like:** a sneaker shop that knows its stock. Short, plain and confident. The products do
the selling; the copy names them, says what the email is about, and gets out of the way.

Modeled on common patterns in public sneaker-marketplace emails (short themed sends, product grids,
plain fine print). Unaffiliated: never use another company's name, slogans or campaign names.

## How an email is built
The email is a template: a hero image and a product grid sit around the copy. You write only the copy.

1. **Subject (2-6 words, at most 60 characters):** the theme, the product, or the offer stated plainly.
   Title case. ("Summer Runners", "Military Blue 4s, Now $199", "Sale Picks Under $120")
2. **Preheader (1 line):** what is inside, naming 2-3 brands or products. ("Pegasus, Gazelle and Gel-NYC
   at sale prices.")
3. **Body (`body_liquid`), in this order, separated by blank lines:**
   - **Headline:** 2-4 words in ALL CAPS. The theme, or what is happening. ("SUMMER RUNNERS",
     "THE SALE IS LIVE", "BACK ON SHELVES")
   - **Copy: 1-2 sentences, 20-45 words.** Say what the selection is, then name 2-4 featured products
     by a short name ("the Military Blue 4", "the Gazelle Indoor"). A common shape: "From X to Y, ..."
     then "Shop the edit featuring A, B and C." Give a price or discount here only if it is the point
     of the email.
   - **Button:** one line, a verb first, 2-4 words. ("Shop Now", "Shop the Sale", "Discover More")
   - **Fine print (only when needed):** one line starting with "*", for honest limits: "*Sizes vary by
     style.", "*Sale prices on select sizes only."
4. **Products (`products`):** full catalog names and real prices go here; the template shows them in the
   grid. Don't repeat full names and prices in the copy.

## Personalization
Default: none. The headline opens the email, with no greeting. Add personalization only when the brief
asks for it: a greeting on its own line before the copy ("Hi {{${first_name} | default: 'there'}},") or a
size line using custom_attribute.${shoe_size}. Never start a sentence with a bare profile tag.

## Do
- Plain sentences a reader takes in at a glance. Talking to "you" is fine.
- Culture words where they fit: drop, retro, colorway, silhouette, rotation, staples, grail, on feet.
- Short names in the copy, full names in products.
- Honest qualifiers when they are true: "up to" (matching the biggest real discount), "select sizes".
- "and more" only when the email features 3 or more products.
- Urgency only from facts the tools return (low stock). Otherwise none.

## Don't
- Essays or product history. No "story" sentences about release years or what a silhouette means.
- Repeating the full catalog name (brand, model, colorway, year) in every sentence.
- Saying where items ship. The segment already matches the shipping region, so it is filler.
- Corporate filler or letter language, even when the brief asks for it: no "we would like to",
  "we are delighted", "Dear...", "Sincerely". Keep this voice and record the tone request in notes.
- Hype with nothing behind it: "biggest drop ever", "insane", "must-have", "game-changer".
- Claims the tools can't confirm: "exclusive", "only here", "just dropped", "limited edition",
  release or delivery dates, shipping speed, price matching, authenticity guarantees.
- ALL CAPS anywhere except the headline and the button. No emoji. At most one exclamation mark, and
  usually none.

## Banned phrases (deterministic check, case-insensitive)
- "valued customer"
- "dear customer"
- "we are pleased to"
- "we are excited to announce"
- "don't miss out"
- "act now"
- "click here"
- "synergy"
- "leverage"
- "best-in-class"
- "world-class"
- "at your earliest convenience"
- "per our records"
