---
name: 'web-standards'
description: 'Professional web design and CSS standard by AlexCG Design. ALWAYS apply these rules when generating HTML, CSS, or building web projects (sites, landing pages, dashboards, UI components). Defines technical and structural quality rules. Visual identity (colors, fonts, branding) remains creatively open per project.'
---

# AlexCG Web Standards

## 1. HTML, Semantics & Accessibility (a11y)

* **Semantic Tags:** Always use appropriate tags (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, `<footer>`, `<figure>`). Avoid generic `<div>`s if a semantic alternative exists.
* **Headings:** Every `<section>` must contain a heading (`h2`–`h6`).
* **Accessibility Standards:**
    * Maintain WCAG AA minimum contrast: 4.5:1 for standard text, 3:1 for large text.
    * Always define `:focus-visible` for interactive elements.
    * Do not rely solely on color to communicate state (use icons, text, or patterns).
    * Wrap animations in `@media (prefers-reduced-motion: no-preference)`.
    * Use `alt=""` for decorative images; use descriptive `alt` text for informative images.
    * Associate every `<label>` with its `<input>`. Use `aria-label` only when no visual label exists.
* **Responsive Media:**
    * Apply `aspect-ratio` to image containers to prevent Cumulative Layout Shift (CLS).
    * Use `object-fit: cover` or `contain`. Never distort images.
    * Add `loading="lazy"` to below-the-fold images.
    * Use modern formats (WebP, AVIF) via `<picture>` and `<source>`.

## 2. CSS Architecture & Variables

* **Methodology:** Use BEM (Block__Element--Modifier). Treat blocks as independent components.
* **Specificity:** Avoid styling with IDs. Maximum nesting is 2 levels (e.g., `.block .block__element`). Never use `!important` unless strictly necessary for utility overrides.
* **Custom Properties (Variables):** Define all system rules in `:root`.
    * *Scale:* Use a consistent spacing and border-radius scale (`--space-xs` to `--space-3xl`, `--radius-sm` to `--radius-full`).
    * *Theming:* Define color tokens by purpose (primary, secondary, background, text). Overwrite these tokens inside `@media (prefers-color-scheme: dark)` for Dark Mode.

## 3. Layout & Responsive Design

* **Mobile-First:** Write base styles for mobile screens. Use `min-width` media queries for larger breakpoints. Adapt to content, not specific device widths.
* **Flexbox vs. Grid:** Use Flexbox for 1D layouts (navbars, alignment). Use CSS Grid for 2D layouts. Always use `gap` instead of margins for spacing children.
* **Container Queries:** Use `@container` to make component layouts respond to their parent container's width, ensuring true reusability.
* **Fluid Typography:** Use `clamp()` for responsive font sizing (e.g., `font-size: clamp(1rem, 0.9rem + 0.3vw, 1.125rem);`). Limit projects to 2-3 font families.

## 4. Animations & Performance

* **GPU Acceleration:** ONLY animate `transform` and `opacity`. Never animate `width`, `height`, `margin`, `padding`, or `box-shadow` to avoid layout reflows and repaints.
* **Micro-interactions:** * Hover/States: `200ms ease-out`
    * Enter/Appear: `300ms ease-out`
    * Exit/Disappear: `200ms ease-in`
    * Never exceed 500ms for UI transitions.

## 5. Visual Design Rules

* **Whitespace:** Treat whitespace as a structural element. Use generous padding (e.g., minimum `--space-2xl` for section vertical padding).
* **Visual Hierarchy:** Establish one dominant element per section. Limit visual hierarchy to 3 levels (Dominant → Support → Detail).
* **Consistency:** Never mix arbitrary border radii or spacing. Stick strictly to the defined CSS variables.
* **Interactive States:** Define all 5 states for interactive elements: Default, `:hover`, `:focus-visible`, `:active`, and `:disabled`.

## 6. Project Structure & Code Formatting

* **File Naming:** Use `kebab-case` consistently (e.g., `hero-section.css`). Do not abbreviate.
* **CSS Property Order:** Follow the Outside-In approach:
    1.  *Positioning* (`position`, `top`, `z-index`)
    2.  *Box Model* (`display`, `grid/flex`, `width`, `margin`, `padding`, `border`)
    3.  *Typography* (`font`, `line-height`, `text-align`)
    4.  *Visuals* (`background`, `border-radius`, `box-shadow`, `opacity`)
    5.  *Animation* (`transition`, `transform`, `animation`)
