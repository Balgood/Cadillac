---
version: "1.0"
name: "Clanktune Design System"
description: "A dark, music-first onchain launchpad for Base. Near-black plum surfaces, restrained electric violet, warm coral-orange rhythm accents, cyan network signals, precise mono metadata, and performance-aware motion."
---

# Clanktune Design System

> This document is the visual source of truth for Clanktune. Follow it when creating or modifying any page, component, state, or responsive layout. Preserve working product behavior; visual changes must never break wallet connection, token discovery, analysis, token launches, audio playback, or the Rhythm Game.

## Product identity

Clanktune is an onchain music launchpad and creator ecosystem on Base. It combines music discovery, creator token launches, wallet-aware tools, market information, and an arcade-inspired five-lane rhythm experience.

The interface should feel like a **premium underground music platform crossed with a precise onchain instrument panel**: atmospheric, expressive, technical, and trustworthy. It must not look like a generic crypto dashboard, a generic SaaS template, or a casino.

### Experience principles

1. **Music first, onchain clarity second.** Audio, creators, releases, and community are the emotional center. Blockchain details should be clear and useful without dominating every screen.
2. **Dark, but not flat.** Use layered plum-black surfaces, subtle gradients, fine borders, and controlled lighting to create depth.
3. **Color has meaning.** Violet identifies the Clanktune brand and primary actions; coral-orange marks rhythm/gameplay and featured music moments; cyan marks network or verified-live states; green is reserved for positive financial movement and success.
4. **Dense information, calm presentation.** Token and wallet data may be compact, but must have clear hierarchy, readable labels, and generous grouping.
5. **Motion follows sound and purpose.** Animations should support playback, rhythm, state changes, and navigation—not run continuously as decoration.
6. **Trust before hype.** Never imply that a planned feature is live, a transaction is complete before confirmation, or market data is guaranteed.

## 1. Visual Theme & Atmosphere

### Theme

- Dark-native, cinematic, music-studio atmosphere.
- Base canvas: almost-black with a subtle violet/plum undertone.
- Primary surfaces: charcoal-plum, separated by quiet hairline borders.
- Brand lighting: violet glow, used sparingly around primary actions, active controls, and selected artwork.
- Music/game lighting: warm orange/coral for rhythm timing, active playback, and featured audio.
- Network lighting: muted cyan for Base/network connection and confirmed live status.
- Background texture may include a very faint technical grid or low-opacity Vanta network effect. Keep it behind content and disable or simplify it on low-power devices and when reduced motion is requested.

### Visual balance

- Prefer large, confident display headings with tight tracking.
- Use small uppercase mono labels for metadata, network identifiers, timestamps, and technical statuses.
- Keep content surfaces legible against the background; do not rely on glow alone to define edges.
- Use gradients as a lighting treatment, not as a replacement for layout or hierarchy.
- Use artwork and the audio spectrum as the strongest expressive elements. Avoid adding decorative illustrations that compete with music artwork.

### Brand character

**Expressive, precise, independent, creator-led, technically credible.**

Avoid:
- Meme-coin hype, aggressive trading-floor urgency, casino visuals, excessive neon, rainbow gradients, or flashing price animations.
- Oversized glassmorphism on every panel.
- Generic dashboard icon grids without meaningful content.
- Unnecessary page-wide animations or heavy 3D scenes.

## 2. Color Palette & Roles

The palette below is aligned with the existing Clanktune interface. Keep these semantic roles consistent.

| Token | Hex | Role |
|---|---|---|
| Background / Void | `#08070B` | Global page canvas |
| Background Raised | `#0E0C12` | Alternating section and deeper content band |
| Surface / Panel | `#111015` | Main panels and navigation |
| Surface Elevated | `#17151C` | Cards, menus, and raised interactive surfaces |
| Surface Input | `#0A090E` | Inputs, command fields, inner wells |
| Border | `#292431` | Standard panel border |
| Border Strong | `#3A3045` | Active or emphasized panel border |
| Text Primary | `#F4F2FA` | Main text and headings |
| Text Secondary | `#A6A1AD` | Body copy and descriptions |
| Text Muted | `#85818E` | Metadata, helper text, inactive labels |
| Brand Violet | `#AD82FF` | Primary brand accent and selected states |
| Violet Active | `#9B6CF0` | Primary button/action gradient |
| Violet Deep | `#6038A7` | Gradient depth and icon backgrounds |
| Music Coral | `#FF9B57` | Rhythm game, featured track, audio activity |
| Music Amber | `#FFBD83` | Warm highlight and active audio details |
| Network Cyan | `#73E2D8` | Base/network identity and verified connection |
| Success Green | `#77DEC7` | Positive changes and successful actions |
| Error Red | `#FF8F91` | Errors, failed transactions, destructive warnings |
| Lane 1 | `#FF5478` | Rhythm lane D |
| Lane 2 | `#FFC34D` | Rhythm lane F |
| Lane 3 | `#65DF9A` | Rhythm lane Space |
| Lane 4 | `#54B8FF` | Rhythm lane J |
| Lane 5 | `#BD83FF` | Rhythm lane K |

### Color rules

- Use violet for the main brand action and active navigation—not for every icon or every border.
- Use coral-orange to make music and rhythm interactions immediately recognizable.
- Use cyan only for network identity, connected/live indicators, or selected technical highlights.
- Green and red must retain their conventional financial/status meanings.
- Do not communicate status by color alone; pair it with text or an icon.
- Maintain readable contrast for small labels. If a muted color becomes difficult to read on mobile, brighten it rather than reducing font size.

## 3. Typography Rules

### Font families

- **Primary UI:** Inter, system-ui, sans-serif.
- **Technical metadata:** DM Mono, ui-monospace, monospace.
- Do not add a third font family without a strong product reason.
- Use the existing Google Fonts import when available; retain system fallbacks if the font request fails.

| Role | Family | Size | Weight | Line height | Tracking |
|---|---|---:|---:|---:|---:|
| Hero display | Inter | clamp(48px, 6vw, 76px) | 800 | 1.02 | -0.055em |
| Page title | Inter | clamp(40px, 7vw, 72px) | 800 | 0.98–1.05 | -0.06em |
| Section title | Inter | 26–30px | 700–800 | 1.15 | -0.035em |
| Card title | Inter | 13–16px | 600–700 | 1.3 | -0.02em |
| Body | Inter | 13–15px | 400 | 1.65–1.8 | normal |
| Compact body | Inter | 10–12px | 400–500 | 1.5–1.7 | normal |
| Button | Inter | 10–12px | 600–800 | 1.0 | normal |
| Eyebrow / label | DM Mono | 8–10px | 400–500 | 1.4 | 0.08–0.12em |
| Numeric data | DM Mono | 10–12px | 500 | 1.35 | normal |
| Game score | DM Mono | 17–22px | 700 | 1.2 | normal |

### Typography behavior

- Use tight tracking only for large headings; body copy should remain comfortable to read.
- Use tabular or monospace numerals for token prices, balances, score, combo, accuracy, and timestamps.
- Labels should be short and scannable. Avoid long all-caps sentences.
- Keep body text to a readable line length; do not stretch descriptions across the full desktop viewport.
- Never shrink essential transaction or gameplay instructions to fit a card.

## 4. Component Stylings

### Navigation

- Desktop navigation height: approximately 66px.
- Sticky navigation may use a near-opaque `#09080D` background and a subtle bottom border.
- Brand mark and wordmark remain visually distinct from navigation links.
- Active navigation uses violet text or a restrained violet underline/pill.
- Keep wallet connection and the main launch action visible without crowding the center links.
- On mobile, collapse navigation into a clear menu. Do not let the menu cover or clip wallet actions.

### Buttons

**Primary**
- Violet gradient from `#B58AFF` to `#9B6CF0`.
- Dark text for strong contrast.
- Radius: 5–8px for standard launchpad actions; use a larger radius only when matching an existing game control.
- Font: Inter 10–12px, weight 700–800.
- Hover: slightly brighter surface or subtle lift; active: slight scale-down or darker gradient.
- Disabled: visibly muted and non-interactive; explain why when useful.

**Secondary**
- Transparent or dark raised surface.
- Border: `#30283C` to `#3A3045`.
- Text: lavender-white.
- No competing gradient.

**Destructive**
- Use muted red border/background and explicit wording.
- Never style a destructive action like the primary launch action.

**Button rules**
- Keep labels action-oriented: “Connect wallet”, “Launch token”, “Start game”, “Pause”, “Retry”.
- Do not add decorative arrow icons to every button.
- Provide visible keyboard focus.
- On mobile, provide touch targets of at least 44px where practical.

### Cards and panels

- Standard card: `#111015` or `#17151C`, 1px border `#292431`, radius 10–14px.
- Featured panels may use a subtle diagonal plum gradient and a restrained shadow.
- Keep cards content-led. Avoid nested card inside card inside card.
- Token cards should prioritize identity/name, ticker, price, 24h movement, and market cap/volume where available.
- Do not fabricate missing market values; show an em dash or an explicit unavailable state.
- Roadmap/planned items must remain clearly marked as planned or in development.

### Inputs and selectors

- Background: `#0A090E` or `#100D15`.
- Border: `#30283C`; focus border: violet.
- Text: primary; placeholder: muted.
- Radius: 6–8px.
- Keep labels outside the input when context is not obvious.
- Validation and error copy must appear near the relevant control.

### Status indicators

- Connected/live: cyan or green dot plus a readable label.
- Pending: amber/coral.
- Failed: red with a short explanation and retry path if safe.
- Planned: neutral gray, never green.
- A network indicator must name the network (for example, Base), not just show a colored dot.

### Audio player and spectrum

- Treat the player as a first-class product component.
- Show track title and playback state clearly; use a restrained warm accent for progress.
- Spectrum bars should react to actual audio analysis when available, not random animation.
- Keep playback controls usable on touch screens.
- Do not autoplay audio with sound without a clear user gesture. Respect browser autoplay policies.
- Keep audio state stable when switching sections if the current architecture supports it.

### Rhythm Game

- The game is a distinct arcade surface inside the same Clanktune brand.
- Keep the outer page dark and restrained; use five clearly differentiated lane colors only inside the playfield.
- Maintain five equal-width lanes and a consistent hit line.
- Notes must be synchronized to the audio clock; avoid React state updates on every animation frame.
- Use transform-based animation and hardware-friendly properties where possible.
- Show score, combo, best combo, and accuracy in a compact, stable stats row.
- Keep difficulty selection and reset controls outside the active playfield.
- Touch lane controls must be large enough to hit reliably on mobile.
- Gameplay feedback (PERFECT / GOOD / MISS) should be immediate but brief; avoid screen-shaking or excessive flashes.
- Reduced-motion preference must be respected without making notes or hit timing unclear.
- The playfield must remain usable on narrow screens; do not let lane labels, hit buttons, or overlays become clipped.

### Wallet and transaction surfaces

- Clearly show the active wallet/network before a transaction.
- Separate review, wallet approval, pending, confirmed, and failed states.
- Never claim a launch or swap succeeded until the chain response confirms it.
- Show fees and token/network context before wallet approval when available.
- Never request or display seed phrases or private keys.
- Do not obscure wallet errors with decorative notifications.

## 5. Layout Principles

### Grid and widths

- Main desktop content uses a centered max-width container; avoid unlimited full-width text blocks.
- Marketing hero may use a two-column layout on wide screens: story on the left, product/audio preview on the right.
- Feature cards: 3 columns on wide desktop, 2 columns on medium screens, 1 column on mobile.
- Token cards: 2 columns on desktop where there is enough room; 1 column on narrow screens if values become cramped.
- Rhythm Game uses a centered playfield around 1040px max width with five equal lanes.

### Spacing scale

| Token | Value | Use |
|---|---:|---|
| 2xs | 4px | Tiny icon/text gap |
| xs | 8px | Compact control spacing |
| sm | 12px | Card internals |
| md | 16px | Standard component padding |
| lg | 20px | Group separation |
| xl | 24px | Card padding / section internals |
| 2xl | 32px | Page subsection spacing |
| 3xl | 48px | Large content separation |
| section | 72–80px | Desktop section padding |
| section-mobile | 40–48px | Mobile section padding |

### Content hierarchy

- Every page should have one clear primary heading and one primary action.
- Group related controls together; do not scatter actions across unrelated cards.
- Put the most important information first, especially on mobile.
- Use short section intros and avoid repeating the same explanatory copy in multiple cards.
- Keep market disclaimers and transaction caveats visible but visually secondary.

## 6. Depth & Elevation

Use borders and surface shifts before shadows. Shadows should add separation, not create a floating-card effect everywhere.

| Level | Treatment | Use |
|---|---|---|
| 0 | `#08070B`, no shadow | Page canvas |
| 1 | `#111015`, 1px `#292431` | Standard cards and panels |
| 2 | `#17151C`, 1px `#3A3045`, soft shadow | Menus, active panels, overlays |
| 3 | Deep shadow `0 20px 65px #0009` | Modal/dialog only |
| Glow | Violet/coral/cyan at low opacity | Active focus, audio, or network cues |

- Keep background grid and Vanta effects low contrast.
- Never place bright glow behind long paragraphs.
- Do not use blur-heavy glass effects on every surface; they can reduce readability and mobile performance.
- Use a clear z-index order for sticky nav, menus, modal overlays, toast messages, and gameplay overlays.

## 7. Do's and Don'ts

### Do

- Keep the existing near-black/plum foundation and violet identity.
- Use warm coral-orange to distinguish music and rhythm gameplay.
- Use DM Mono for technical labels and numerical readouts.
- Keep market data, wallet state, and transaction status factual.
- Preserve all existing working routes and interactions when redesigning.
- Use real track audio for the spectrum and rhythm chart.
- Optimize animation for mid-range Android devices.
- Use semantic HTML, accessible labels, focus states, and keyboard controls.
- Test at 320px, 360px, 390px, 768px, 1024px, and wide desktop widths.
- Respect `prefers-reduced-motion`.

### Don't

- Do not replace Clanktune's identity with a copied brand system from another company.
- Do not turn every surface purple, orange, or cyan.
- Do not add random waveform/spectrum movement when audio is paused or unavailable.
- Do not autoplay sound on initial page load.
- Do not use flashing, strobing, or continuous high-frequency animation.
- Do not add heavy 3D effects that degrade mobile performance.
- Do not create horizontal overflow on mobile.
- Do not hide essential wallet, token, or gameplay information behind hover-only interactions.
- Do not present roadmap items as shipped features.
- Do not change transaction logic, API contracts, audio timing, or scoring behavior as part of a purely visual update.

## 8. Responsive Behavior

### Breakpoints

| Name | Width | Behavior |
|---|---:|---|
| Small mobile | 320–374px | Single column, compact nav, preserve 44px touch controls |
| Mobile | 375–650px | Single-column content, 2-column stat cards where legible |
| Tablet | 651–900px | Reduce section spacing; collapse crowded hero layouts |
| Desktop | 901–1199px | Standard multi-column layouts |
| Wide desktop | 1200px+ | Centered max-width content; do not stretch cards excessively |

### Mobile rules

- Navigation becomes a menu with a reliable close action.
- Hero columns stack with the primary message and CTA before decorative/product preview content.
- Feature, roadmap, and token grids collapse before labels or prices become cramped.
- Inputs and selectors use full available width.
- Wallet and launch actions must remain visible and tappable.
- Rhythm Game: keep five lanes equal width, reduce decorative gaps, preserve readable hit zones, and move the audio player below the playfield.
- Avoid fixed heights for text-heavy cards.
- Account for safe-area insets on mobile devices.
- Never rely on hover for a required action.

### Performance and accessibility

- Avoid layout thrashing and per-frame React state updates in animation loops.
- Prefer CSS transforms and opacity for animation.
- Pause or reduce decorative background animation when the page is hidden or the device requests reduced motion.
- Ensure focus indicators are visible against dark surfaces.
- Use accessible names for icon-only buttons.
- Keep text contrast strong enough for small screens and outdoor viewing.

## 9. Agent Prompt Guide

### Quick visual reference

- **Canvas:** `#08070B`
- **Panel:** `#111015`
- **Raised surface:** `#17151C`
- **Border:** `#292431`
- **Primary text:** `#F4F2FA`
- **Muted text:** `#85818E`
- **Brand violet:** `#AD82FF`
- **Music coral:** `#FF9B57`
- **Network cyan:** `#73E2D8`
- **UI font:** Inter
- **Metadata font:** DM Mono
- **Standard radius:** 10–14px
- **Motion:** restrained, audio-aware, transform-based, reduced-motion compatible

### Ready-to-use implementation prompt

"Read the root DESIGN.md before changing the UI. Apply the Clanktune design system consistently to the requested page or component. Preserve all existing routes, API contracts, wallet behavior, transaction safety, audio playback, rhythm timing, scoring, and responsive interactions. Do not add dependencies or invent product capabilities. Match the dark plum surfaces, restrained violet brand accent, warm coral music accent, cyan network signals, Inter/DM Mono typography, and compact technical metadata. Test mobile and desktop layouts and verify the production build."

### Page-specific guidance

- **Home:** cinematic music-led hero, concise creator value proposition, clear launch/discover actions, understated onchain context.
- **Discover:** searchable token list/cards, factual market fields, clear loading/empty/error states.
- **Analyze:** address-first workflow, readable wallet/contract summary, network context, clear data provenance.
- **Launch:** creator artwork and token metadata first, transparent wallet/network review, explicit signing and confirmation states.
- **Command Centre:** compact utility layout with audio/player controls and onchain actions; keep primary controls discoverable.
- **Rhythm Game:** arcade playfield with five lanes, clear timing line, visible score/combo/accuracy, audio-clock synchronization, touch-first mobile controls.

---

## Implementation note

This file defines the intended visual language; it does not itself change the website. When implementing a redesign, make incremental changes, inspect the existing component and stylesheet structure first, and verify that gameplay timing and wallet/onchain behavior remain unchanged.
