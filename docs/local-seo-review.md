# Local SEO review for RC General Contracting Inc

11 December 2026 · Pre-deployment review of the [live site](https://rcgcinc.ca/) and local production build

At the time of review, the live home, services and contact pages passed the automated SEO checks, but all three described a contractor serving only Kincardine. The updated build gives visitors in all ten confirmed Ontario locations a way to check coverage, see relevant services and find their municipal building department.

## Local coverage

The owner supplied the service areas. One [service-area guide](../src/pages/service-areas/index.astro) groups them by the resource a property owner would use. All five official links returned HTTP 200 during this review.

| Service area | What a visitor can check |
| --- | --- |
| Kincardine, Tiverton and Inverhuron | [Municipality of Kincardine](https://www.kincardine.ca/big/building-and-renovating/building-permits/) site plans, drawings and approvals |
| Saugeen Shores, including Port Elgin and Southampton | [Town of Saugeen Shores](https://www.saugeenshores.ca/town-hall/applications-licences-and-permits/building-permits/) permit fees and downtown renovation policy |
| Ripley and Point Clark | [Township of Huron-Kinloss](https://www.huronkinloss.com/build-invest-and-grow/building-services/permits-inspections-and-fees/) plans for decks, renovations and new homes |
| Paisley | [Arran-Elderslie](https://www.arran-elderslie.ca/building-and-economic-development/building-services/) building guides and appointments |
| Huron County | [County directory](https://www.huroncounty.ca/explore/) of the nine local municipalities |

The home, services and contact pages link to the relevant section of the guide. Place names and resources work without JavaScript. A single guide avoids publishing near-identical pages that lead to the same contact form, a risk described in [Google’s guidance on doorway pages](https://developers.google.com/search/docs/essentials/spam-policies#doorway-abuse). Future project pages should use approved photos, the actual town, scope of work and outcome. The existing photos have no confirmed project locations.

## Page review

| Page | Finding and change in the build |
| --- | --- |
| Home | Preserved the tagline, company history, service scope and testimonials. The introduction now distinguishes the Kincardine base from the wider service area. The previous review attribution linked to an unresolved hostname. Its text and historical rating remain visible. |
| Services | The detail page repeated the homepage summaries. It now explains how drawings, renovations and finishing work apply to specific projects. Existing service links and all listed services remain available. |
| Service areas | Added `/service-areas/` to navigation, the URL map and the generated sitemap. A permanent redirect normalizes the slashless URL. The guide leads back to services and direct contact. |
| Contact | The page now asks for the project location and describes how to call or email. Protected contact details and social links still precede the form. The form cannot deliver messages yet. |
| Missing pages | A nonexistent live URL returned HTTP 404. The build keeps the error page out of the sitemap and retains `noindex`. It omits the previous canonical pointing to `/404/` and the contractor markup on errors. |

## Crawl and structured data

- The live home, services and contact pages returned 200. HTTP and www checks returned 301 to the HTTPS apex with the path and query intact. Slashless services and contact requests returned 301. The [live robots file](https://rcgcinc.ca/robots.txt) allows public pages, excludes the API and names the [sitemap index](https://rcgcinc.ca/sitemap-index.xml).
- The production build has four distinct titles and descriptions, one H1 per page, sequential headings, matching canonical and Open Graph URLs, and four sitemap entries. Descriptions are 132, 136, 141 and 135 characters for home, services, service areas and contact respectively. The image alternatives, responsive formats, eager hero images, deferred offscreen images and locally hosted fonts remain in place.
- The visible location groups and [Schema.org areaServed](https://schema.org/areaServed) share a single source. Each place is identified within Ontario, Canada. Huron County is an administrative area. The contractor’s three service categories link to their respective sections. Guelph appears only in the company history.
- The business has no supplied public street address. The build omits invented offices, coordinates, hours, private contact details and self-reported review markup. Google requires an address for its [LocalBusiness result](https://developers.google.com/search/docs/appearance/structured-data/local-business). Eligibility for that result remains unverified.
- A separate build using a non-production HTTPS origin emitted `noindex` on all four pages and omitted the sitemap from robots.txt. Crawlers can access those pages to [read the directive](https://developers.google.com/search/docs/crawling-indexing/block-indexing). Local HTTP builds retain their crawl block. The change only affects newly built previews configured with their own URL.

## Mobile lab results

Lighthouse 13.5.0 with mobile defaults. The homepage baseline uses the median of three live runs. The other figures are individual runs. LCP measures when the largest visible content appears. CLS measures unexpected layout movement.

| Site and page | Performance | Accessibility | Best practices | SEO | LCP | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Live home | 100 | 100 | 100 | 100 | 1.6 s | 0 |
| Live services | 100 | 100 | 100 | 100 | 1.2 s | 0 |
| Live contact | 99 | 100 | 100 | 100 | 1.6 s | 0.007 |
| Local production build, home | 100 | 100 | 100 | 100 | 1.5 s | 0 |
| Local production build, services | 100 | 100 | 100 | 100 | 1.7 s | 0 |
| Local production build, service areas | 100 | 100 | 100 | 100 | 1.3 s | 0 |
| Local production build, contact | 100 | 100 | 100 | 100 | 1.3 s | 0.007 |

The first live homepage run scored 82 for performance with a 4.0 s LCP. The two repeats scored 100 with LCPs of 1.1 s and 1.6 s. Check real-user measurements before drawing conclusions about speed. The local Worker lacks production analytics injection and the full production verification flow. Lab scores cannot establish Google rankings, field Core Web Vitals or accessibility conformance.

## Verification

Astro check, lint, formatting, the production build, the contact-value scan and the repository’s design detector passed. Playwright passed 38 tests with the optional reference screenshot skipped. Three focused tests also passed against the production configuration. The browser review checked 82 internal link occurrences and their targets, including project and community fragments. The layout review covered 320 to 1920 pixels and the suite checked both colour schemes at five widths. At 768 pixels the new navigation initially wrapped the contact link. Reducing the tablet gaps kept all four links on one row and a regression test now checks this.

## Follow-up in external accounts

| Priority | Evidence | Next action |
| --- | --- | --- |
| High | The [former Worker](https://rc-general-contracting.egarcea.workers.dev/) still responds with 200, points its canonical to itself and allows crawling. | Set a [permanent redirect](https://developers.google.com/search/docs/crawling-indexing/301-redirects) from the old deployment to the same path on rcgcinc.ca. If the preview must remain, publish it with its own preview URL and check for `noindex`. |
| High | The old apex homepage redirects through www.rcgcinc.ca to rcgcinc.ca. The original www.royalcitygeneralcontractinginc.ca host failed DNS resolution. | Restore the old www host and its HTTPS certificate at the domain provider. Redirect both old homepage variants straight to the current HTTPS homepage. Recheck with and without www. |
| High | The enquiry form still returns 503 after successful verification. | Keep directing visitors to phone, email and social links until a sending provider and verified sender are configured and a message reaches the intended inbox. |
| After publication | The public search sample surfaced the [homepage](https://rcgcinc.ca/) and [services page](https://rcgcinc.ca/services/). Only account reports can confirm coverage and visitor queries. | [Submit the sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) in Search Console. Inspect all four URLs. Compare impressions, clicks and enquiries for town names combined with contractor, renovation and new-build searches across equivalent periods. |
| After publication | No Google Business Profile account data was available for this review. | Check the existing profile’s site link and [service areas](https://support.google.com/business/answer/9157481) against the ten confirmed names. Use the matching local areas available in Google’s picker. |

The review did not change any domain, hosting, search account, business listing or delivery configuration.
