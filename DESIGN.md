---
name: RC General Contracting Inc
description: Architectural portfolio for a Kincardine general contractor.
colors:
  ink: "#172f3c"
  body: "#42535b"
  background: "#f9f7f1"
  surface: "#fffdf7"
  soft: "#efede6"
  action: "#a53d29"
  hover: "#8f321c"
  on-action: "#ffffff"
  control-border: "#687b82"
  divider: "#d7d6ce"
  error: "#a43120"
  navy: "#122e3e"
  footer-action: "#ffb197"
  dark-background: "#122530"
  dark-surface: "#203b49"
  dark-soft: "#192f3b"
  dark-ink: "#f9f7f1"
  dark-body: "#d3dedf"
  dark-action: "#ffa589"
  dark-hover: "#ffc1ad"
  dark-on-action: "#122530"
  dark-control-border: "#95aab2"
  dark-divider: "#3f5863"
  dark-error: "#ffb4a2"
typography:
  display:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "min(6.35vw, 6.875rem)"
    fontWeight: 400
    lineHeight: 1.005
    letterSpacing: "-0.038em"
  interior-heading:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(3.75rem, 5.25vw, 6.75rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.038em"
  mobile-heading:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(3.25rem, 11.9vw, 4.5rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.038em"
  headline:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(2.75rem, 4.1vw, 4.75rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.038em"
  mobile-headline:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(2.25rem, 8.9vw, 3.125rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.038em"
  detail:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(2.5rem, 3.5vw, 4rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.038em"
  contact:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(1.75rem, 2.5vw, 2.5rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "clamp(1.5625rem, 2.08vw, 2.125rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.026em"
  mobile-title:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "1.6875rem"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.026em"
  introduction:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "clamp(1.1875rem, 1.52vw, 1.5625rem)"
    fontWeight: 400
    lineHeight: 1.42
  interior-introduction:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.5
  brand:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1.3125rem"
    fontWeight: 600
    lineHeight: 1.2
  navigation:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.5
  row:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.35
  location:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.25
  label:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.35
  score:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: 1.5
  mobile-score:
    fontFamily: "Source Sans 3, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 600
    lineHeight: 1.5
rounded:
  square: "0"
  control: "8px"
spacing:
  1: "0.25rem"
  2: "0.5rem"
  3: "0.75rem"
  4: "1rem"
  6: "1.5rem"
  8: "2rem"
  12: "3rem"
  14: "3.5rem"
  16: "4rem"
  24: "6rem"
  32: "8rem"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    rounded: "{rounded.control}"
    padding: "12px 24px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
---

# Architectural portfolio

The owner selected Direction A on 13 December 2026. The first screen pairs the finished Kincardine kitchen with the work RC offers, the town and a direct way to start a project. The earlier September composition is recorded in [the first design study](docs/design-directions.md).

## Layout and images

Use a 42/58 split for the home introduction and gallery. At 840px and below, put the actions before the photograph. Keep the composition within 1760px including gutters. Major sections use 64–112px of vertical padding on desktop and 48px on mobile. The services and area guides use a left index that stays visible on tall screens and moves above the content on phones.

Use the approved roofline mark beside the company name. Repeat the roof angle in the gallery caption. Keep photos unfiltered, square at the corners and free of overlaid text. Only the completed kitchen has a confirmed location. The framing photograph and the rendering are separate examples. The kitchen project section shows the full composition.

## Typography and colour

Use sentence case. Set headings in Newsreader and keep paragraphs, captions and controls in Source Sans 3. Self-host the fonts and their licences in `public/fonts/`. The display file comes from `@fontsource-variable/newsreader` 5.3.1, Latin standard, normal. FontTools 4.60.2 pinned the weight to 400 and retained the optical size axis.

Use warm ivory for the page, navy for text and the footer, and brick red for primary actions. Respect the system dark preference with the dark palette above and an inverted logo.

## Controls and content

Keep a visible focus outline, at least 44px targets, 8px button corners and round gallery controls. The gallery advances on demand. Remove transitions and smooth scrolling for reduced motion. Without JavaScript the photo, menu links, service and town indexes, selected quotes, linked review snapshot and social contact options remain available.

Keep the Google score, total and check date together, separate from the selected client quotes. Preserve the old `/#contact` anchor. Leave direct contact values on the server until Turnstile verification succeeds. Retain retry and social links. Keep the unavailable enquiry form off the public pages.

Design review followed [Unslop by Damir Sokolovsky (@heydamir)](https://heydamir.design/unslop), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
