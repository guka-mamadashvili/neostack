# NEOSTACK

Trilingual engineering website and content administration for a Georgian ELV systems integrator. The public site defaults to Georgian and dark mode. EN and RU share the same route structure, and the color theme follows the visitor’s saved preference.

## Local development

```powershell
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed
pnpm admin:create
pnpm dev
```

The website is at [localhost:3000](http://localhost:3000/) and administration is at [localhost:3000/admin](http://localhost:3000/admin). This workspace has a gitignored `.env.local` with development infrastructure settings. For a fresh checkout, use `.env.example` and provide the pooled database URL, direct migration URL, strong Better Auth secret and an isolated R2 configuration. Use localhost consistently when signing in and testing uploads.

`pnpm admin:create` creates a development super administrator and writes the one-time password to `.local/admin-credentials.txt`. Sign in locally, choose a new password when prompted, and remove the temporary file after confirming access. The development script is idempotent and does not run against a production environment. Production administrator provisioning requires the approved email and a secure operator-side bootstrap against the production database.

## Managing content

- Each record has three translation panels and independent draft, featured and display-order controls. Publishing requires titles and summaries in all three languages.
- Upload images in **Media library**, add localized alternative text, then select them in a record’s gallery. The first image is the cover. Reorder with drag and drop or the arrow controls. Removing an image from its galleries allows it to be deleted.
- Set a page override in **Pages** with an existing route slug such as `about`, `contact` or `privacy`. Set **SEO** overrides with the page slug or a key such as `services-structured-cabling`. Catalog records also have their own localized SEO fields.
- Set **Homepage** overrides with `hero`, `capabilities`, `industries` or `methodology`. Homepage project, service and partner selections use the corresponding catalog entries’ publication and featured flags.
- For **Navigation**, publish the desired links in order. Use internal URLs like `/services` to retain the visitor’s locale. Use **Settings** for contact details and **Social links** for confirmed profiles.
- Inquiry messages can be assigned, annotated, archived, restored to an active status and exported as CSV. The app records timestamps in UTC and displays them in Tbilisi time.

## Verification

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build
```

The Playwright suite uses real development data with isolated QA records. It removes its temporary users, content, inquiries and media after running. Use `TEST_BASE_URL` to point the tests at an already running local instance. The test reports and screenshots are gitignored under `test-results`.

## Deployment

Vercel project `capo11/neostack` uses Frankfurt and Vercel Authentication. Preview uses the Neon development branch and production variables point to the separate Neon production branch. The Cloudflare R2 bucket remains private. Preview and production have separate scoped access keys and object prefixes. Previews use the Vercel deployment origin unless a site or auth origin is explicitly configured.

Before launch, supply approved business contact information and privacy copy, verified project and partner records and imagery, the production administrator email, and an approved production domain. Apply migrations using the direct production URL, provision the named administrator securely, and import approved content. Set the production site and Better Auth origins together. Enable indexing and domain access only as part of the approved launch.

## Visual assets

The scaled logo assets are in [public/brand](public/brand). Their custom three-layer geometry was reconstructed from the supplied NEOSTACK reference. The homepage uses an original isometric SVG building section.

[architecture.webp](public/illustrations/architecture.webp) is supporting illustration generated with the built-in ImageGen tool. The prompt requested anonymous modern Tbilisi office architecture at dusk, charcoal aluminum, stone and glass, sparse planting and restrained red entrance lighting, graded as a neutral architecture editorial photograph. The image is used for the About page and the clearly labeled development case study.
