# RC General Contracting Inc website

Astro 7 with strict TypeScript, plain CSS, static pages and Cloudflare Workers API routes. The public pages cover home, services, service areas, project guides and contact, with a separate 404 page. The site is live at [rcgcinc.ca](https://rcgcinc.ca). See [deployment history](docs/quality.md) and the [local SEO review](docs/local-seo-review.md) for the differences between the live site and the December build.

The production site runs in the business Cloudflare account on Worker Custom Domains. HTTP and `www.rcgcinc.ca` redirect to `https://rcgcinc.ca`, preserving paths and query strings. The earlier workers.dev preview remains in its original account. Email sending awaits the owner's provider selection and verified sender. The contact page and homepage offer direct phone, email and social links. The form stays off both pages until verified email delivery works. Its retained handler returns 503 after validation so older copies cannot indicate a false success. Both email and phone reveal were verified on the new live domain with production Turnstile. No real email has been sent.

## Local setup

Use Node 22.12 or later and npm.

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run dev
```

The example file uses Cloudflare's documented dummy pass keys and synthetic contact values. Never copy these to production. Real contact values belong only in Worker secrets. `.dev.vars` is ignored by Git.

For a stable preview of the built Worker:

```sh
PUBLIC_SITE_URL=http://localhost:8797 PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA PUBLIC_TURNSTILE_REVEAL_SITE_KEY=1x00000000000000000000AA npm run build
node scripts/preview-test.mjs
```

Restart Wrangler after rebuilding so its static asset index reflects the new output. Stop it with Ctrl+C. Astro's background development server can be managed with `npx astro dev --background`, `npx astro dev status`, and `npx astro dev stop`. Avoid running `astro check` and builds against an active dev preview; dependency re-optimization can leave its browser session stale.

Routine implementation checks:

```sh
npm run generate-types
npm run check
npm run lint
npm run format:check
npm run build
```

`npm run test:e2e` runs the Playwright security and browser suite using the built Worker. First build with `PUBLIC_SITE_URL=http://localhost:8797`, `PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA`, and `PUBLIC_TURNSTILE_REVEAL_SITE_KEY=1x00000000000000000000AA`. Tests use synthetic secrets from `.dev.vars.example` in an ignored configuration outside `dist`. Set `CAPTURE_SCREENSHOTS=1` to refresh the five-width light/dark evidence. `node scripts/check-contact-secrets.mjs` scans tracked files and the entire build. These checks do not replace the open Phase 6 gates in [docs/quality.md](docs/quality.md).

## Editing content

### Dashboard

Open `/admin/` on the built Worker. The local preview above creates a private password in `.wrangler/test/admin-password.txt` on first start. Local changes stay in local Worker storage. Playwright exercises publishing on a separate port with its own disposable database.

Sign in, choose an article or page, or use **Edit page** on the site while signed in. **New article** creates a guide. The web address becomes permanent on the first save. Use **Heading 2** to add sections to the article's table of contents. Add photos with the Photo button and a short description. The listing photo appears on the guide index.

**Save draft** keeps changes private. **Preview** saves any changes and opens a private view. **Publish** immediately replaces the public version on that Worker, including the guide listing and sitemap. The article date is a display date. The editor has no scheduling or version history. If another tab has saved changes, copy any unsaved work before reloading. Sign out when finished.

The dashboard edits article content, headings, metadata and selected text sections on the five main pages. Layout, navigation, verified reviews, company data, original image galleries and contact controls remain in code. Dashboard changes and uploads live in the `SiteContent` SQLite Durable Object. They survive deployments and are separate from Git. Published overrides take precedence over the built-in content below. Keep the object binding and migration history when updating the Worker. Retain at least one built-in Markdown guide as the article template. Published photo URLs remain accessible after a photo is removed from the text.

### Source files

- `src/content/site.json`: shared labels, page copy, metadata, image descriptions and supported company facts. Edit `areas.groups` to change the public guide, service-area links and contractor markup together. Keep group IDs stable for existing links.
- `src/content/services.json` contains the service scope, questions and local links, validated by Zod.
- Each Markdown file in [src/content/guides](src/content/guides) creates a page at `/guides/<filename>/`. Follow the first guide’s front matter and use second-level headings for the section links. The index lists the newest guides first. Add the page and its redirects to [docs/url-map.json](docs/url-map.json) for build and browser checks.
- [Kincardine kitchen project](src/content/project.json) contains the editable project story, caption, alt text and link labels. Keep location details consistent across the story and the area guide.
- `src/content/testimonials.json`: exact source testimonials, names, dates and ratings. Preserve quotations unless the owner approves a change.
- The homepage displays the Google rating as five stars beside the reviews link. It renders the last release's verified figures in HTML, then requests `/api/google-rating` on load. The site reads the latest verified figures from a private Cloudflare Worker. The [release snapshot](src/content/google-rating.json) supplies the initial HTML and offline fallback. If a request fails, the HTML and reviews link remain usable. The visible verification date, link title, rating and count refresh together. Visitors make no request to Google Maps unless they follow the link.
- `src/content/messages.json`: form and contact-reveal states, validation and errors.
- `src/assets/`: approved original company imagery, processed through Astro Image/Picture.
- `src/styles/global.css`: selected light/dark tokens, layout and interaction styling.

Every new public statement must have a source. Review new prose through the installed Humanizer skill in file mode and update [docs/copy-review.md](docs/copy-review.md). The original source archive remains unchanged. [DESIGN.md](DESIGN.md) governs typography, colors, spacing and motion.

The workflow uses Node 24 and pins GitHub’s official actions to release commits. The scoped npm override for SVGO 4.1.0 selects the patched CSS selector parser. Remove it when SVGO supports the fixed version directly, then check the dependency tree with `npm ls css-what` and rerun the build and tests.

## Refreshing the Google rating

The private `rcgcinc-rating` Worker runs on Cloudflare without a local computer, Google login, GitHub write access or a public route. Its [Cron Trigger](wrangler.rating.jsonc) covers 14:00, 15:00 and 16:00 UTC. The handler checks at 10 a.m. Toronto time year-round and retries at 11 a.m. if needed. A new store initializes on its first event. Once the Toronto date has a verified reading, further events that day skip the browser.

Cloudflare Browser Run opens the [Google listing](https://www.google.com/maps?hl=en&cid=172015792540609456). It reads only the business identity and the overall score and count in the listing header. A missing field, different business or disagreement between the visible count and its label fails the event without replacing the stored reading. The SQLite-backed Durable Object keeps one summary and its verification timestamp. The date updates after successful checks even when the figures stay the same. The job then checks the live feed, score, stars, count and date on the rendered homepage. A display failure records a Worker error and leaves the verified summary intact. Google's public layout can change. Check the private Worker's scheduled invocations and errors in Cloudflare Workers Logs after a failure.

Deploy the private Worker before the site, using the rcgcinc account. The service binding only reads the stored result. The public endpoint cannot initiate Google requests.

```sh
npx wrangler deploy --config wrangler.rating.jsonc --profile rcgcinc
npm run build
npx wrangler deploy --profile rcgcinc
node scripts/check-google-rating.mjs
```

The checker verifies the [feed](https://rcgcinc.ca/api/google-rating) and the rendered [homepage](https://rcgcinc.ca/#reviews) on mobile and desktop using Playwright Chromium. To compare an independent Google reading, append the origin, rating and total as arguments. A valid feed returns `X-Rating-Source: cloudflare-browser` and an ISO `X-Rating-Verified-At`. A reading older than 27 hours returns `cloudflare-stale` with its real date. A missing or invalid store returns `release-fallback`. Both conditions fail the checker, even with HTTP 200. The offline test preview intentionally uses the fallback.

To update the HTML fallback for a future release, use `node scripts/record-google-rating.mjs <rating> <review-count>` only with freshly verified values. Daily updates need no commits or redeployments.

## Adding a page

Write an Impeccable surface brief within the approved system. Create reusable components and a composition-only route under `src/pages/`. Use `Base.astro` with a title and description under 155 characters. Add the approved route or redirect to `docs/url-map.json`. Run the page critique and Taste preflight, then the applicable quality checks. Public pages prerender by default. The Worker applies saved content to those templates. The dashboard and API routes run on the server.

## Configuration and secrets

Only builds targeting the HTTPS origin in `wrangler.jsonc` advertise their sitemap and allow indexing. Set `PUBLIC_SITE_URL` to the preview's own origin when building a separate preview. Reusing production files on another hostname also reuses their production metadata.

Root `wrangler.jsonc` pins the business account, custom domains, public Turnstile keys, canonical hostname, hostname allowlist, asset routing and rate-limit bindings. Cloudflare Web Analytics uses automatic snippet installation for this zone; `PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN` is deliberately empty to avoid injecting a second beacon. Astro reads only explicitly allowed `PUBLIC_*` settings. Non-local builds reject absent or dummy Turnstile site keys. Static `_redirects` and robots rules are generated at build time; the build adds CSP hashes for its inline metadata scripts. The Cloudflare adapter emits its deployment configuration under `dist/server/`, pointing to `dist/client/` assets. Use Wrangler from the repository root so it follows this generated configuration.

Required secret names currently declared in Wrangler:

- `TURNSTILE_SECRET_KEY`: Managed form widget.
- `TURNSTILE_REVEAL_SECRET_KEY`: Non-Interactive reveal widget.
- `CONTACT_EMAIL` and `CONTACT_PHONE`: original public contact details.
- `FORM_DESTINATION`: owner-supplied recipient, kept separate from the public email.
- `ADMIN_PASSWORD_SHA256` stores the digest of a generated 256-bit admin credential.

Before the first production dashboard deployment, run `npm run admin:password -- --production` from the repository root. Re-run only to rotate the password. This updates the live Worker secret through the rcgcinc profile and invalidates prior sessions. The command writes the password once to a private, Git-ignored file under `.wrangler/private/` and sends only the digest to Wrangler. Move the password to the owner's password manager and remove the local copy after verifying sign-in. Use only generated credentials. Without the secret sign-in is disabled. Sessions expire after eight hours and sign-in is limited to five attempts per minute per IP at each Cloudflare location.

`EMAIL_FROM` and any provider API key will be added after a provider and verified sender are selected. Mirror the appropriate secrets in Workers Builds production/preview settings when that integration is connected. Never place them in public build variables, content, source, logs or GitHub workflow text.

To set or rotate a configured secret, use the interactive prompt:

```sh
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put TURNSTILE_REVEAL_SECRET_KEY
npx wrangler secret put CONTACT_EMAIL
npx wrangler secret put CONTACT_PHONE
npx wrangler secret put FORM_DESTINATION
```

Rotate widget keys through Cloudflare's supported rotation flow, update Worker/Builds secrets together, then verify both actions. If a public site key changes, rebuild the static site as well. Rotate the selected delivery credential at its provider and update all active environments before revoking the previous credential. Keep staging secrets separate when previews need different recipients.

The API limits are 20 requests/minute/IP overall and 3 submissions/minute/IP, per Cloudflare location. All responses use `no-store`. Form bodies are capped at 32 KiB; reveal bodies at 4 KiB. Production verification checks success, exact hostname and action. The narrow local-only dummy-key exception is documented in [docs/decisions.md](docs/decisions.md).

Direct contact details are checked automatically as the contact section approaches the viewport. This avoids downloading a challenge on the homepage before the visitor reaches the contact section. The Non-Interactive reveal widget stays out of view during this attempt. One verified request returns both email and phone; neither value is embedded in the page or bundle. A failed or stalled attempt shows “Verify with Cloudflare Turnstile” for a fresh, visible retry. Automatic completion never moves keyboard focus. Visitors without JavaScript retain the social contact links.

## Remaining release work

1. Complete delivery-provider setup, implement sending, and verify an approved test reaches the intended inbox and can receive replies. Only then restore ContactForm, retire its delivery warning and verify keyboard, failure and success paths.
2. Complete the remaining Phase 6 checks documented in [docs/quality.md](docs/quality.md), including the actual screen-reader walkthrough and successful email-submission coverage.
3. Connect Workers Builds and configure production/preview settings and secrets. The current deployment was published with Wrangler after GitHub CI passed.
4. Owner reviews the site on the new custom domain. The requested account/domain migration is complete; remaining features are tracked separately.

The owner explicitly requested deployment after the delivery and screen-reader limitations were disclosed. That release authorization does not mark the complete original brief as finished.

## Private source evidence

`old-site/`, `docs/source-copy/`, `docs/screenshots/old/`, raw evidence and `docs/contact-details.local.md` contain original contact values. They remain local and gitignored to honor the requirement that contact details never enter the repository or shipped output. Preserve a private backup before moving workspaces; a Git clone will not include them.

The reproducible crawl is `python3 scripts/audit-site.py`. A later crawl replaces exported evidence, so back up the dated archive first. Browser-rendered and conditional content supplements the crawler.

See [the audit](docs/audit.md), [asset inventory](docs/assets.md), [asset provenance](docs/asset-provenance.md), [skill setup](docs/skills.md), [decisions](docs/decisions.md) and [copy review](docs/copy-review.md).

## Repository and release status

Source: https://github.com/redwood-egarcea/rc-general-contracting. The owner approved public visibility. `main` requires a pull request and a successful `quality` check; administrator bypass, force pushes and deletion are disabled.

The live host is `https://rcgcinc.ca`. Production Turnstile widgets, Worker secrets and Cloudflare Web Analytics belong to the business account. The Worker Custom Domains and canonical redirect are configured; the existing email DNS records were preserved. Cloudflare's dashboard reports that Email Sending requires a Workers Paid plan. A sending provider and verified sender still need to be configured.

The post-build script removes credential files copied by the adapter. Astro uses Sharp for static images and a separate passthrough service for the Worker. Every build verifies decoded formats and declared widths. After deployment, run `node scripts/check-images.mjs --live` against that production build to compare all hosted images and response types. Error page aliases run through `src/worker.ts` to return the branded page with HTTP 404. Use `node scripts/preview-test.mjs` for a local preview with synthetic credentials. Keep real values in Worker secrets only. Workers Builds integration and secret mirroring remain pending; GitHub CI currently checks changes but does not publish them to Cloudflare.

For production updates, use the `rcgcinc` Wrangler profile and run from the repository root after the PR and required checks pass:

```sh
npm run build
node scripts/check-contact-secrets.mjs
npx wrangler deploy --profile rcgcinc
```

The profile is local to this workstation. On another machine, authorize that account with a new profile before deploying; credentials are not in Git. See [the domain migration record](docs/domain-migration.md) for the target account, redirect rule, analytics mode and live checks.
