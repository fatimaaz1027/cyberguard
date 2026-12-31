# Cyber Guard

Structured frontend project migrated directly from the original single-file HTML prototype without redesigning or changing visual layout, styling, content, animations, 3D network visualization, or behavior.

## Project Structure

```text
cyberguard/
├── index.html          # Main HTML shell and ordered asset/script imports
├── css/
│   ├── base.css        # Base tokens, reset, typography, nav, tables, buttons, forms
│   ├── layout.css      # Panels, sidebar layout, hero, 3D stack, radar, donut, details
│   ├── theme.css       # Dark glassmorphic overrides, #world, #hud, .story, .steps, .pipe
│   └── dashboard.css   # Final polish, .dash 6-column grid, KPI cards, axis, breakpoints
├── js/
│   ├── state.js        # Selectors, shared state, routes, and sample alert dataset
│   ├── helpers.js      # Reusable UI builders (table, section, forms, radar/why helpers)
│   ├── dashboard.js    # Live traffic replay renderer (KPIs, SVG chart, radar, donut, timeline)
│   ├── views.js        # All page views and supplemental console sections
│   ├── scene3d.js      # Three.js r128 3D network background & raycasting host inspection
│   ├── router.js       # Client-side hash router, navigation renderer, scroll dim effect
│   └── events.js       # Event listeners, replay interval loop, and initial render
├── assets/             # Reserved for static local assets (images, icons, fonts)
└── README.md
```

## External Dependencies

Loaded from the exact same CDNs as the original HTML file:
- Google Fonts (`Space Grotesk`, `Inter`, `JetBrains Mono`)
- Three.js `r128` (`https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`)

## Running Locally

Because classic scripts are used (no bundler or ES module CORS requirement), you can either:
1. Open `index.html` directly in a browser, or
2. Serve locally with Python:

```bash
cd cyberguard
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.
