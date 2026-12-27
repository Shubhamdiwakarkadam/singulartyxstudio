# Singularity X Studio: Coming Soon

A single-page "Coming Soon" site with a live, animated black hole rendered in the browser (WebGL, custom GLSL shader). No build step and no dependencies. Plain HTML, CSS and JavaScript.

## Run it

- **Quick look:** double-click `index.html`.
- **Local server (recommended):** `python3 -m http.server 8000` in this folder, then open http://localhost:8000.

## Deploy

It is a static site. Upload the whole folder to any static host (Hostinger, Netlify, Vercel, Cloudflare Pages, GitHub Pages, or your current server). Keep the folder structure as it is.

## Files

```
index.html        Markup, copy, and the shader source (inside <script type="x-shader/...">)
css/styles.css    Brand colours, layout, responsive rules, reduced-motion rules
js/main.js        Nav toggle, scroll reveals, hero parallax, shooting stars, lazy-loads the renderer
js/blackhole.js   WebGL setup, adaptive quality, pause when off-screen, reduced-motion still frame
assets/           Put your original logo and brand files here
```

## Before you launch: things to set

1. **Logo.** The header and footer use a text wordmark as a placeholder. Replace the `.logo` block in `index.html` with your original logo file, for example `<img src="assets/logo.svg" alt="Singularity X Studio">`. Keep the orange X.
2. **Links.** Confirm these are correct, and change them if not:
   - Instagram: `https://www.instagram.com/singularityxstudio`
   - Email: `hello@singularityxstudio.in`
   - Website: `https://singularityxstudio.in`
   They appear in the header, the nav and the footer. Search the file for `instagram.com` and `hello@` to update them all.
3. **Fonts.** The page loads Space Grotesk from Google Fonts. If you self-host it, download the font files into `assets/` and swap the `<link>` for an `@font-face` rule.

## How the black hole works

- A full-screen fragment shader raymarches each pixel. Light is bent toward the hole with a simplified general-relativity term, so the stars and the disk behind it get warped.
- The accretion disk uses Keplerian differential rotation (inner orbits move faster), domain-warped noise for fluid motion, relativistic beaming (one side brighter), and a slow flicker.
- Colours come from the brand palette: `#FFFFFF`, `#FF791F`, `#7957FF`, `#477BFF`, and the `#050609` base.
- The camera drifts slowly. The hole leans toward the mouse on desktop and eases back as you scroll.

To tune it, edit the constants at the top of the `bh-frag` block in `index.html`:

| Constant | What it changes |
| --- | --- |
| `RIN`, `ROUT` | Inner and outer radius of the disk |
| `STEPS` | Ray steps per pixel. More is smoother but costs GPU time |
| `0.165` in `rd = ...` | Field of view. Lower zooms in |
| `starLayer(...)` calls | Star density and size |
| `mid`, `hot`, `outer` | Disk colours |

## Performance and accessibility

- The renderer loads after the browser is idle, so the text paints first.
- It stops when the hero is off-screen or the tab is hidden.
- If frames run slow, the render resolution steps down automatically (down to 50%). Touch devices start at 75%.
- `prefers-reduced-motion`: no loop, no drift, no shooting stars, no reveal animation. The black hole shows as one still frame.
- Without WebGL, a CSS-only glowing ring appears in its place.
- Contrast: body text `#A3A3A3` on `#050609` is about 8:1. Orange on black is about 7.8:1. Keyboard focus rings are visible.
- The black hole canvas is `aria-hidden` because it is decoration. Everything meaningful is real text.

## Browser support

Chrome, Edge, Firefox, Safari (desktop and iOS 15+). It needs WebGL 1, which all of these support.

## Notes

- Services section, footer and copy follow the brief. "Our capabilities" is a small label I added above the services grid. Change or delete it in `index.html`.
- No custom cursor. The brief said to add one only if it helped usability, so it is left out.
