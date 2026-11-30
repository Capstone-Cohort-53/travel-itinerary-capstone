# TripsQueen — Website Style Guide

## Objective
Restyle the existing TripsQueen travel planning application with royal elegance, Renaissance-inspired details and modern usability. This is a visual refactor, not a functional rewrite.

## Instructions for Claude Code
1. Inspect the repository, package.json, existing styles, Tailwind configuration, shared components and routes. Check git status; preserve existing uncommitted work.
2. Identify existing design tokens and propose a concise implementation plan with affected files. Wait for approval before editing.
3. Reuse the installed React, TypeScript, Tailwind and Flowbite tooling where present. Do not assume a Tailwind version; follow the installed version's configuration conventions.
4. Centralize the colors and typography, then update shared components before individual pages. Make small, reviewable changes.
5. Preserve all routes, API calls, authentication, permissions, database models, RSVP behavior, form validation, event handlers and existing content. Do not install dependencies, delete files, change environment variables, commit or push without approval.
6. Run existing build, lint, type-check and test scripts where available. Report changes, failures and any visual issues that still require browser testing. Do not claim tests passed unless run successfully.

## Approved brand palette
| Color | Hex | Role | Foreground |
|---|---|---|---|
| Midnight Navy | #031136 | Primary: navigation, headings, backgrounds | White |
| Royal Ruby | #9B111E | Accent: jewels, invitation details, destructive actions | White |
| Royal Indigo | #434A90 | Secondary: links, secondary buttons, subtitles | White |
| Royal Gold | #D4AF37 | Highlight: primary actions, crowns, borders, seals | Midnight Navy |

Do not reintroduce lilac, coral or luminous gold as core brand colors. Suggested relative brand-color usage: navy 65%, indigo 20%, gold 10%, ruby 5%, excluding neutral surfaces. This is a visual guideline, not a strict pixel quota.

Supporting neutrals (recommended): Royal Ivory #FCF8F3 for cards; white #FFFFFF for inputs and clean surfaces; Soft Parchment #F0E6D2 for subtle sections. Neutral gray may be used for disabled controls. Semantic status colors may remain where needed for clarity.

## CSS tokens
Adapt names to existing project conventions rather than duplicating an existing token system.

```css
:root {
  --color-navy: #031136;
  --color-ruby: #9B111E;
  --color-indigo: #434A90;
  --color-gold: #D4AF37;
  --color-ivory: #FCF8F3;
  --color-white: #FFFFFF;
  --color-parchment: #F0E6D2;
  --font-display: 'Pinyon Script', cursive;
  --font-body: 'Jost', sans-serif;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 24px;
  --radius-full: 9999px;
  --shadow-card: 0 4px 16px rgba(3, 17, 54, .12);
  --shadow-gold: 0 4px 16px rgba(212, 175, 55, .25);
  --gradient-gold: linear-gradient(135deg, #B8860B 0%, #D4AF37 30%, #F8E7A1 50%, #D4AF37 70%, #B8860B 100%);
  --transition-default: 200ms ease-in-out;
}
```
Use solid gold for ordinary primary buttons; reserve metallic gradients for decorative seals, crowns and special accents. Verify contrast across any gradient used behind text.

## Typography
- Pinyon Script: logo, decorative titles and pull quotes only; 32px minimum, typically 40–64px for display titles. Never use all caps in script.
- Jost: body, navigation, forms, buttons and functional headings. Body 16px, line-height 1.5–1.65; section headings 24–32px semibold; navigation 14px semibold; buttons 14–16px medium/semibold; labels 12–14px semibold.
- Use tracked uppercase labels (around .18em for short decorative labels), not long paragraphs. Keep existing readable serif invitation titles if appropriate to the established design.
- Check existing font loading before changing it; use fallbacks and avoid unnecessary font downloads.

## Components
| Component | Styling |
|---|---|
| Navigation | Navy background, white labels, gold crown/accent; clear active state; responsive menu |
| Primary button | Gold background, navy text; 12px radius or pill where consistent; hover/focus/disabled states |
| Secondary button | Indigo background, white text |
| Outline button | Transparent or ivory surface, navy border and text; adapt on dark backgrounds |
| Destructive button | Ruby background, white text; preserve confirmation behavior |
| Cards | Ivory or white, 16–24px radius, subtle navy shadow, 16–24px padding |
| Inputs | White, navy text and border, 12px radius; visible label, error and focus states |
| Badges | Gold/navy or indigo/white; ruby/white for appropriate accents; include meaningful text |
| Tables | Readable navy text, ivory/white rows, subtle separators; horizontal scrolling on small screens if needed |
| Icons | Consistent existing icon family; crowns, diamonds and travel symbols; decorative icons hidden from assistive technology |

## Layout and background
- Use a consistent spacing scale: 4, 8, 12, 16, 24, 32, 48, 64px. Keep readable content widths and generous whitespace.
- Royal invitation pages may use the approved navy and gold diamond lattice with embroidered flourishes and ruby medallions. Use an existing approved asset if available; do not invent an asset path or fetch an unrelated image. Fall back to solid navy if absent.
- Keep ornate backgrounds behind opaque ivory cards, never directly behind long text. Keep navigation clean. Use optimized WebP or SVG where suitable; verify repeat seams before tiling.
- Preserve invitation hierarchy, double-line frame and wax-seal RSVP treatment where already implemented. Keep the RSVP control keyboard accessible and clearly labeled.
- My Trips: consistent responsive trip-card grid; Create Trip and Profile: readable forms; itinerary: clear activity hierarchy and responsive tables/cards. Apply only to routes that actually exist.

## Accessibility and responsive behavior
- Target WCAG AA: at least 4.5:1 for normal text, 3:1 for large text and required non-text UI boundaries. Verify actual rendered combinations; do not rely on contrast numbers in earlier image mockups.
- Use white on navy, ruby and indigo; navy on gold and ivory. Avoid gold text on white and navy text on ruby. Never communicate attendance, errors or selection by color alone.
- Preserve keyboard navigation, semantic HTML, accessible names, labels and visible focus indicators. Respect prefers-reduced-motion. Use approximately 44px touch targets where practical.
- Check layouts at 320, 375, 768, 1024 and 1440px. Avoid horizontal page overflow, clipped titles and overlapping controls. Stack cards and forms on mobile; preserve existing functional navigation.

## Acceptance checklist
- [ ] Exact approved brand hex codes centralized and consistently applied.
- [ ] Shared buttons, inputs, cards, navigation and typography follow the guide.
- [ ] Existing functionality and data flows unchanged.
- [ ] Responsive layouts and keyboard interactions checked.
- [ ] Contrast and focus states verified; no decorative pattern behind body text.
- [ ] Existing build/lint/tests run where available, results reported accurately.
- [ ] Final summary lists modified files, decisions, unresolved issues and manual verification steps.

## Scope note
This guide is based on the approved TripsQueen palette and design discussion, not a live repository audit. Supporting neutrals, component dimensions and spacing are recommendations. Adapt to the actual codebase and ask before making material departures.
