# Engineering Portfolio — Pramit Maity

A live engineering portfolio built with Next.js (App Router), TypeScript and Tailwind CSS. Every project, statistic, biography fact and link comes from the GitHub profile and its profile README. Nothing is written by hand.

## Features

- **Live GitHub sync** — profile, public repositories, README, verified social links, contributors and statistics come from the GitHub API. Data is cached with ISR (default 6 hours).
- **Repository pictures in the helix** — the README of each repository is parsed for its own pictures. The helix shows repositories that include a picture, names the repository, shows the picture and its own caption (README alt text), and skips repositories without a relevant picture.
- **Scroll helix** — a scroll-driven Three.js scene where each repository card rotates to the centre in order. Small glowing pulses leave the centre of the helix and enter each card.
- **Unified 3D depth carousel** — a curved-glass ring that shows each repository's first paragraph in full, with drag, swipe, keyboard and auto-rotation support.
- **Fluid, theme-aware background** — mesh gradients, drifting glowing particles, interactive WebGL fluid trails on pointer devices, and light and dark palettes. Dark mode uses high-contrast text and darker glass.
- **Liquid glass surfaces** — layered translucent fills, saturated blur, bright rims and soft shadows across cards, buttons, chips, navbar, drawers and toasts.
- **Light and dark themes** — saved in `localStorage`, defaulting to the system setting, switched with a radial View Transition wipe.
- **Interactive repository grid** — live search, language/topic filter chips, sorting, fork toggle, local hiding with undo, copy URL, swipe actions and a cursor-following preview.
- **Accessible contact form** — wired to a real API route (Resend or Formspree). It never fakes a sent state. A configuration notice appears in development when keys are missing.
- **Reduced-motion and touch support** — animation, WebGL and pointer effects are disabled or replaced with clean fallbacks when needed.

## Quick start

Requirements: Node.js 20 or newer (tested on Node 26) and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### Set your GitHub username

Edit `.env.local`:

```dotenv
GITHUB_USERNAME=pramit-maity
```

The username controls the profile fetch, repository list, README fetch, social links and API routes. To use another account, change this value (and make sure the profile README link parsing still applies).

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `GITHUB_USERNAME` | No (defaults to `pramit-maity`) | GitHub account used for all live content. |
| `GITHUB_TOKEN` | Recommended in production | Raises the GitHub API limit from 60 to 5,000 requests per hour. A fine-grained token with read-only public access is enough. |
| `GITHUB_REVALIDATE_SECONDS` | No | Cache lifetime in seconds, clamped to 3600–21600. Default `21600` (6 hours). |
| `GITHUB_WEBHOOK_SECRET` | No | Shared secret for `/api/webhook/github`. |
| `RESEND_API_KEY` | Contact option A | Resend API key. |
| `CONTACT_FROM_EMAIL` | With Resend | Verified sender, for example `Portfolio <hello@yourdomain.com>`. Defaults to `Portfolio Contact <onboarding@resend.dev>`. |
| `CONTACT_TO_EMAIL` | No | Where messages go. If empty, the email address found in the profile README is used. |
| `FORMSPREE_ID` | Contact option B | Form ID from `https://formspree.io/f/<FORMSPREE_ID>`. |

The contact form uses **one** provider. If both are set, Resend is used. If neither is configured, the API returns `503 NOT_CONFIGURED`, development shows the missing variable names, and production shows a graceful notice instead of a false success.

### Contact form setup

**Resend**

1. Create an API key at [resend.com](https://resend.com).
2. Verify a sending domain (or use `onboarding@resend.dev` for testing).
3. Set `RESEND_API_KEY`, `CONTACT_FROM_EMAIL` and, if needed, `CONTACT_TO_EMAIL`.

**Formspree**

1. Create a form at [formspree.io](https://formspree.io).
2. Set `FORMSPREE_ID` to the ID in the form endpoint URL.

## GitHub data flow

1. `lib/github.ts` fetches the profile, public repositories (`?sort=updated&per_page=100`), the profile `README.md` (tries `main`, then `master`) and contributors for a few forked repositories.
2. Each non-fork repository's own `README.md` is fetched from `raw.githubusercontent.com`. Pictures that live inside the repository are extracted, badges and trackers are ignored, and the README alt text becomes the picture caption.
3. `lib/readme.ts` parses profile facts, skills, tagline and social links. Links are restricted to known HTTPS domains plus `mailto:` addresses, then deduplicated against profile fields.
4. Results are typed in `lib/types.ts`.
5. Fetches use Next.js cache tags and `revalidate` (`GITHUB_REVALIDATE_SECONDS`). The home page is statically generated and revalidated every 6 hours.

### Manual refresh

The **Sync GitHub** button in the Repositories section calls `POST /api/github/refresh`.

- It bypasses the fetch cache, builds a fresh payload and invalidates the cache tag and the home page.
- It allows one refresh every 5 seconds and returns `429` during the cooldown.
- Errors are reported in a toast; cached data is kept when GitHub is unreachable.

You can also call it from the terminal:

```bash
curl -X POST http://localhost:3000/api/github/refresh
```

### Instant updates with a webhook

The webhook route is `POST /api/webhook/github`. It verifies `X-Hub-Signature-256` with `GITHUB_WEBHOOK_SECRET` (HMAC SHA-256) and invalidates the GitHub cache and home page.

On GitHub:

1. Open the profile repository (or your organisation) → **Settings → Webhooks → Add webhook**.
2. **Payload URL:** `https://<your-domain>/api/webhook/github`.
3. **Content type:** `application/json`.
4. **Secret:** the same value as `GITHUB_WEBHOOK_SECRET`.
5. Choose the events: repository pushes, repository creation/deletion, star/fork changes and profile README pushes (for example "Send me everything", or select push, repository, watch and fork events).
6. Save. GitHub sends a `ping`; the route replies `{ "ok": true, "pong": true }`.

On Vercel:

1. Import the repository and deploy it.
2. Add the environment variables above in **Project Settings → Environment Variables**.
3. Add the webhook URL after the deployment has a public domain.
4. If the project is deployed to a Vercel production URL and ISR is used, Vercel's Deployment Protection must allow webhook requests to reach the route. Alternatively, use a Vercel Deploy Hook and call it from an automation with `GITHUB_WEBHOOK_SECRET` removed from the public path.

## Host on GitHub Pages

This project is ready for GitHub Pages. GitHub Pages serves static files only, so the Pages workflow exports the site to HTML with `output: 'export'`. `npm run dev`, `npm run build` and `npm run start` keep the server features (API routes, ISR, manual refresh) for a Node.js host.

1. Create a public GitHub repository named `<username>.github.io` (for example `pramit-maity.github.io`). A project repository (for example `portfolio`) also works: the workflow reads the base path from GitHub Pages automatically.
2. Push this project to the `main` branch.
3. In **Settings → Pages**, set **Source** to **GitHub Actions** if it is not set yet. The workflow tries to enable Pages itself.
4. The **Deploy to GitHub Pages** workflow builds `out/` and publishes it at `https://<username>.github.io/`. It runs on every push to `main`, on manual dispatch, and every 6 hours so the GitHub data stays fresh.

How the static build differs from the server build:

- `npm run build:pages` copies the source into `.pages-build/` without `app/api`, builds with `output: 'export'` and writes `out/`. The source tree is not changed.
- **Sync GitHub** reloads the newest published build instead of calling `/api/github/refresh`.
- The contact form posts straight to Formspree from the browser. Set the repository variable `NEXT_PUBLIC_FORMSPREE_ID` (Settings → Secrets and variables → Actions → Variables) to the form ID. Resend needs a server, so it is not used on Pages. Without the variable, the form shows the honest "not connected" notice.
- Optional repository variables: `GITHUB_USERNAME` (defaults to `pramit-maity`) and `NEXT_PUBLIC_FORMSPREE_ID`. The workflow passes `GITHUB_TOKEN` automatically, which raises the GitHub API limit during the build.

## Design and architecture

```
app/
  layout.tsx            Fonts, theme boot script, persistent background, providers
  page.tsx              Server-rendered home page with revalidate + metadata
  loading.tsx           Glass skeleton for route loading
  globals.css           Design tokens, liquid glass, background, responsive rules
  api/github/           Cached GitHub payload
  api/github/refresh/   Manual refresh with cooldown
  api/webhook/github/   Signed GitHub webhook invalidation
  api/contact/          Contact form validation and delivery
components/
  background/           AmbientBackground, ParticleField, FluidCanvas (WebGL2 fluid)
  providers/            ThemeProvider (view transition wipe), RepoPreviewProvider
  ui/                   DecodeText, Odometer, HalftoneAvatar, CheckmarkDraw, Magnetic,
                        ScrollReveal, RippleSurface, AvatarFanOut, BrandIcon
  Navbar.tsx            Glass pill navigation, progress bar, active section tracker
  Hero.tsx              Profile hero with halftone avatar
  StatsStrip.tsx        Live counters with rolling digits
  AboutSection.tsx      README facts, skills, profile links, contributors
  RepoGrid.tsx / RepoCard.tsx   Search, filters, sorting, swipe actions
  CarouselSection.tsx   3D depth carousel with full first-paragraph descriptions
  SpiralSection.tsx     Picks repositories with README pictures for the helix
  SpiralScene.tsx       Three.js helix, guide rings, pulses, cards
  SpiralFallback.tsx    Static grid for reduced motion or missing WebGL
  ContactSection.tsx    Verified links and real contact form
  Footer.tsx            Links, credits and elastic end stretch
hooks/                  Reduced-motion and pointer detection, in-view, magnetic buttons
lib/                    GitHub client, README parser, types, formatters, contact config
```

### Repository pictures: rules

- Only pictures that belong to the repository are used: relative paths from the README resolved to `raw.githubusercontent.com/<owner>/<repo>/<branch>/...`, or absolute URLs already on `raw.githubusercontent.com` for that same repository.
- Badges, shields, visitor counters, tracker images, external GIFs and profile decoration are ignored.
- A repository is included in the helix only when it has at least one valid picture. Repositories without a picture are skipped, and the helix HUD states how many were skipped.
- Raster screenshots and examples are shown before SVG diagrams. The README alt text is displayed as "In the picture" and in the HUD as the picture description. If a picture cannot load, the card says so instead of inventing a preview.

### Helix

- The helix lists repositories with README pictures. Scroll progress maps linearly across the card count, so card `i` is at the front centre at progress `i / (n - 1)`; every card reaches the centre in order.
- The hero halftone avatar and repo card media use a reworked water effect: pointer motion drops travelling wave crests with bright highlights and dark troughs, shrinks the halftone dots under the wave, and a click sends a larger ring with trailing crests.
- Small glowing pulses leave the centre of the helix and enter each repository card as it orbits.
- The active tab has a glass pointer that slides to the clicked tab and stays aligned on resize and orientation change.
- The helix section grows with the number of cards so each card gets enough scroll distance.
- `ResizeObserver` recalculates the camera fit, radius and guides. Reduced motion and failed WebGL fall back to a static grid that still shows each repository's picture and caption.

### Assets and dependencies

- Next.js 16, React 19, TypeScript 5, Tailwind CSS 4.
- Motion (`framer-motion`), GSAP with ScrollTrigger, Three.js (loaded with `next/dynamic` and `ssr: false`), Sonner and Lucide icons.
- Brand icons are embedded as Simple Icons CC0 SVG paths in `components/ui/BrandIcon.tsx`.
- Fonts (Sora, DM Sans, JetBrains Mono) are loaded with `next/font/google`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Create the production build. |
| `npm run build:pages` | Build the static site for GitHub Pages into `out/`. |
| `npm run start` | Run the production build. |
| `npm run typecheck` | Run TypeScript with no emit. |

## Notes

- The site does not create fake projects, testimonials, metrics, descriptions or links. Missing fields show an honest empty state, such as "No description provided."
- Repository pictures are cached together with the GitHub payload. Press **Sync GitHub** after adding a new picture to a repository README.
- The WebGL fluid trail is enabled only for fine pointers and when reduced motion is off. The 2D particle field and CSS gradients remain active on all devices with a static fallback for reduced motion.
