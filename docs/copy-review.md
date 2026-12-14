# Copy review

## 13 December 2026 portfolio redesign

The owner selected the architectural portfolio. The Humanizer pass covered the homepage, services, area guide, contact page and shared navigation. The heading and introduction describe the existing scope. Kincardine appears beside the location pin and on the kitchen caption. The other images describe framing and a concept rendering without attributing either to the kitchen project.

The homepage now summarizes each service in prose. The detailed lists and answers remain in Services. The full kitchen photograph and description are available from the project link under How we work. The five area groups still cover all ten locations and link to their municipal resources. The service descriptions also supply the structured offer catalogue.

The contact prompt still leads to verified details and social links. The Google profile link, date, attributed client quotations, copyright line and existing metadata remain intact.

## 12 December 2026 release

The owner requested the SEO and answer engine changes and confirmed Kincardine for the featured kitchen. The editable [project description](../src/content/project.json) describes the photographed layout and the walking space between the island and dining area. No cost, construction date, client identity, before condition or performance claim was supplied. The separate framing photo and rendering do not document this kitchen.

The Humanizer review kept questions in the language of prospective customers. The service answers use the approved scope, existing trade practices and five municipal resources. The titles distinguish contractor, service, area and contact intent. The company history connects the original name to the current Kincardine business. Client quotations and the legal footer remain unchanged.

The contact page now omits the unavailable form. Phone and email still require verification. The homepage and contact page link to the approved social accounts independently of JavaScript. The Google aggregate includes its verification date and is separated from selected testimonials.

## Original review

The complete draft is ready for owner review. This is not approval to deploy or a claim that the final quality gates have passed. Email-provider selection and a verified sender are still required; a valid form currently returns an honest delivery-unavailable response.

Read the site in the local built Worker preview, or review [all proposed public copy](copy-for-review.md). Authoritative content files are `src/content/site.json`, `services.json`, `testimonials.json` and `messages.json`. The unchanged fact source remains in the ignored `docs/source-copy/home.md` archive.

| Page / content | What changed and why | Source and preserved facts | Unresolved `TODO(fact):` |
| --- | --- | --- | --- |
| Home introduction | Source tagline uses sentence case and commas. Added confirmed location and a descriptive enquiry action. | Existing Design/Renovate/Build tagline; residential/commercial scope; owner-confirmed name and Kincardine. | None. |
| Home services | Service paragraph becomes three visible groups with full item lists. Added a detailed services route. | Complete design, drawings, 3D renderings, engineering, permits, turnkey renovations large or small, new builds, residential/commercial work and all nine finishing/construction services. | None. |
| Home company history | Split a long paragraph into readable paragraphs. Retained the original registered-name spelling in the history. | Founder Joshua Newbigging; Guelph, Ontario; 2017 founding; Kincardine, Ontario; 2026 move; almost two decades' experience; Red Seal certification; licence across Canada; licensed/insured/incorporated company; experienced trained staff. | None. No extra location, award or credential added. |
| Home working practices | Corrected grammar and separated collaboration, site protection and trade coordination. Removed body exclamation marks. | Client involvement, clean sites, floor protection, dust/mess barriers, most work in-house, trusted licensed plumbing/electrical professionals, source claim about rarely being held up by a trade, quality control and proper finished work. | None. |
| Home reviews | More direct heading and clear attribution/date layout. The aggregate is explicitly described as displayed on the previous website. | All three quotations, names, initials, dates and five-star values preserved exactly; original 5.0/13 aggregate retained. | Review-platform identity is unknown, so no platform or fresh verification is claimed. No new fact is needed for the archive-qualified wording. |
| Home contact anchor | Retains `/#contact`, adds form navigation and protected email/phone controls. | Original public email and phone remain available only through Worker secrets and successful verification. | None. Values intentionally absent from this document and the repository. |
| Services | Open index and descriptions use the existing service scope. Added Kincardine for direct arrivals. Four grouped finishing bullets retain all nine names. | Same source services; no pricing, schedule, guarantee, process stages or project story added. Full framing photo available through its caption link. | None. Image locations and whether images depict the same job are unknown; neither is claimed. |
| Contact | Three labelled fields, input guidance, verification messages, direct contact and approved social fallback. | Existing name/email/message form intent; supplied delivery destination stored privately; existing Facebook/Instagram. | Sender/provider setup is `TODO(setup)`, not a public business claim. |
| Contact errors and success | Replaced vague dormant source strings with specific errors and retries. Inputs stay visible on failure. Success wording requires actual delivery acceptance before it can appear. | Technical behavior required by the brief. No promised response time, quote or availability. | None. Success path implementation is blocked on provider setup. |
| 404 | Plain missing-page explanation and useful home/services links. | The old missing-page behavior becomes a real HTTP 404; no company facts added. | None. |
| Metadata | One consistent title/description/canonical set per page. Company schema excludes protected contact values. | Supported name, area, founder, founding year and social URLs. Meta description lengths: home 141, services 154, contact 140, 404 111. | Production hostname is configured; local builds are noindex. |
| Image alternatives | Literal descriptions replace inaccurate legacy descriptions, including the “company van” asset that is actually a kitchen. Rendering is explicitly labelled as such. | Inspected original images. Linked logo is decorative within its labelled company-home link; other images have descriptive alt text. | None. |
| Legal / consent | The obsolete reCAPTCHA notice and generic cookie banner have approved replacements/removal. | New Turnstile notice is exactly owner-approved; copyright remains verbatim, including 2025 and the original company name. | None. No new privacy policy has been invented. |

## Humanizer file-mode pass

Reviewed `src/content/site.json`, `src/content/services.json`, `src/content/testimonials.json` and `src/content/messages.json` against the archive. The review covered headings, paragraphs, metadata, captions, alt text, labels, no-script copy and all error/success messages. Final prose was written back to those files. No code, data identifiers, link targets, legal line or quotation was rewritten by this pass.

The revised prose removes hype, vague closers, unnecessary technical detail and speculative promises. It retains the source's actual three-verb tagline and factual claims. Exclamation marks and an em dash inside exact customer quotations remain deliberately unchanged; preservation overrides style rules. No exclamation marks appear in newly written body prose. Headlines use sentence case.

## Explicit replacements for this copy approval

The owner already approved the Turnstile notice, removal of the GoDaddy-related generic cookie banner, duplicate metadata consolidation, replacement of the empty footer link, and the social fallback. The owner’s “Commit and deploy” instruction approved the ordinary copy restructuring shown above: new section headings, grouped service text, descriptive image alternatives, and replacing the dormant generic form messages with the complete messages in the review file. The source archive remains unchanged. No business fact, service, testimonial or social destination is proposed for removal.

## Outstanding setup and validation

- Select and enable the delivery provider; verify a sender. No live delivery has occurred.
- Provision the real Turnstile widgets, hostname and Cloudflare Analytics token before production build/deploy.
- Copy approved by “Commit and deploy” on 2026-09-23. Phase 6 evidence is recorded in docs/quality.md; release remains gated by unresolved delivery and final checks.

## Authorized deployment with email sending pending

After being told that email delivery and final acceptance remained incomplete, the owner explicitly instructed “Please deploy it.” The contact form now says “This form cannot send messages yet.” before the fields and links to the existing direct contact options. Humanizer file-mode review of these two added strings in `src/content/site.json` retained their plain factual wording. This operational notice adds no business claim and removes no archived content.

## Logo and SEO review, 2026-09-25

Humanizer file-mode review of the changed strings in `src/content/site.json` retained their plain wording. The changes add no business facts or service areas. All descriptions remain under 155 characters.

| Page | Change and reason | Unresolved facts |
| --- | --- | --- |
| Home | Title names the general-contractor service and confirmed Kincardine location. The bottom contact link now says “Contact us”, which covers the currently working contact options. | None introduced. |
| Services | Title includes the confirmed Kincardine location. | None introduced. |
| Contact | Description points to the protected email/phone links and removes the invitation to send through the unavailable form. | Email delivery still needs provider setup; no promise of delivery added. |

Page headings, service descriptions, testimonials, image alternatives, error messages, and legal/copyright wording remain as previously approved.

## Automatic contact reveal, 2026-09-25

The owner requested verification on initial load and a retry button only after failure. Humanizer file-mode review covered the changed direct-contact introduction and retry label in `src/content/site.json`, plus the success and connection-error strings in `src/content/messages.json`. The final copy describes the automatic check, names the retry action, and confirms that both details are available. The separate “Show email” and “Show phone” labels are replaced as requested. No business facts, legal text or source archive changed; no unresolved `TODO(fact):` was introduced.

The owner subsequently requested that the introduction disappear after the details load and that the success sentence no longer be shown. Successful verification now leaves only the email and phone links visible beneath the heading. The existing success announcement remains available to screen readers; verification errors and retry guidance remain visible when needed. This changes display behavior without rewriting any copy or business facts.

## Ontario service areas, 2026-12-11

Reviewed the home, services, service areas and contact copy in `src/content/site.json` and the three service descriptions in `src/content/services.json` using Humanizer in file mode. The owner supplied all ten locations. The permit references come from the [five public resources in the review](local-seo-review.md#local-coverage). Project examples describe services already offered. They make no claim about work completed in any particular town. Kincardine remains the base and Guelph appears only in the company history.

The old review website no longer resolves at its linked address. The rating, attribution and all three quotations remain unchanged. No new street address, office, project outcome, delivery promise, review score or credential was added. The legal and consent copy is unchanged.

## Google reviews, 2026-12-11

The [public Kincardine listing](https://www.google.com/maps?cid=172015792540609456) links to rcgcinc.ca and showed a 5.0 rating from 18 reviews on 11 December 2026. The homepage now links directly to its Reviews tab. The score and count in `src/content/site.json` are a snapshot. Check both against the listing when refreshing this section.

The Humanizer review covered the homepage review summary and link. The three testimonials retain their original website wording, names, dates and ratings. The Google rating refers to the profile as a whole. The site does not label the testimonials as Google quotations or include review scores in structured data.

## Automatic Google rating, 2026-12-11

The owner requested automatic updates. Google now supplies the rating and count through the verified Kincardine listing’s embedded map. This replaces the snapshot described above. The Humanizer review covered the map title and “Read our Google reviews” link in `src/content/site.json`. The link opens the listing’s Reviews tab even if the embedded map is unavailable. The original website testimonials remain unchanged.

## Restored Google stars, 2026-12-11

The owner requested the previous five-star display without the map. The Kincardine Google Business Profile showed 5.0 stars from 18 reviews at verification. The numeric score, star fills, accessible description and reviews link use the same summary. A singular count reads “Read 1 Google review”. The original three website testimonials remain unchanged.

## Saugeen Shores project guide, 2026-12-14

The Humanizer review covered the guide index and all four sections of the [article](../src/content/guides/saugeen-shores-community-improvement-plan.md). The [Town’s program page](https://www.saugeenshores.ca/business-and-development/planning-and-development-services/planning-and-development-applications/community-improvement-plan/) and its linked plan, section 5.1 and Schedules E through G, supplied the grant amounts, eligibility and payment terms. The guide links to the Town’s application form, its housing designs and Ontario’s second unit guide.

The $90,000 additional cost and $800 monthly net rent are hypothetical. The example compares two layouts at their respective grant limits. The framing photo carries no location or funding claim.
