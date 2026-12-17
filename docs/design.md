# Design: self-host the site on the Z240 with a private CMS

## Your setup checklist

### Before any coding (the only blocker)

- [x] Node 24.24.0 is installed on this Mac. Run `nvm use` in the repo once `.nvmrc` exists.

Phases 1 to 3 run entirely on your Mac, so you can start building now and do the rest alongside.

### Before deploying (Phase 4)

- [ ] **Confirm the Z240 runs Proxmox.** On TrueNAS or Unraid, create the VM with its own tools instead.
- [ ] **Create a VM:** current Debian stable, about 2 cores, 4 GB RAM, 40 GB disk, "Start at boot" on, SSH server selected in the installer. Use a VM, not an LXC container.
- [ ] **Add your SSH key to the VM:** `ssh-copy-id <user>@<vm-ip>`.
- [ ] **Install Docker in the VM** from Docker's official Debian instructions, including the compose plugin.
- [ ] **Join Tailscale:** turn it on on this Mac, install it in the VM and run `sudo tailscale up`, and install it on your phone.
- [ ] **In the Tailscale admin console:** enable MagicDNS and HTTPS certificates, and disable key expiry for the VM so it doesn't drop off later.
- [ ] **Set the Z240's BIOS to power on after a power cut.**

### Before going live (Phase 5)

- [ ] **Find where `jaredschulz.dev` is registered** and make sure you can log in and change its nameservers.
- [ ] **Create a free Cloudflare account** and add the domain. Compare the imported DNS records with your current ones, especially any email (MX/TXT) records. If DNSSEC is on at the registrar, turn it off first, or the domain can stop resolving.
- [ ] **Switch the nameservers** with the site records still pointing at Vercel. Nothing changes for visitors, and it can take a while to take effect, so do it early.
- [ ] **Choose where off-machine backups go.** I suggest Cloudflare R2. Keep the backup passphrase in your password manager, because the backups can't be opened without it.

### Don't do yet

- Don't open any router ports. The tunnel doesn't need them.
- Don't merge to `main`, disconnect Vercel, or point DNS at the Z240.

## Context

The `archive` branch adds content by running `npm run add -- <url>`, hand-editing a markdown file, committing, and redeploying on Vercel. You want to stop doing that. You want to write blog posts, photos, reading, music reviews and archive entries from a private web UI, and to run the whole site on the Z240.

Your choices: Proxmox/NAS OS host, Cloudflare Tunnel for the public site, Tailscale-only admin, and a CMS that manages everything on the personal (`/stuff`) side. The professional page at `/` stays hardcoded.

There is nothing to migrate, because `content/archive/` holds only `_template.md`.

## How it works

```
visitor ── jaredschulz.dev ── Cloudflare ── tunnel ──┐
                                                     ├── one Next.js app ── SQLite file + uploads folder
you ── https://site.<tailnet>.ts.net/admin ─ Tailscale ┘     (Debian VM on the Z240)
```

- **Payload CMS runs inside the existing Next.js app.** It is one codebase and one process. It supplies the admin UI, login, editor, drafts and uploads, so we don't build those.
- **SQLite, not Postgres.** There is one author and one process, so the database is one file to back up.
- **Publishing is instant.** `/stuff` pages read the database per request. There is no rebuild, commit or cache to clear. `/` stays static.
- **Daily use:** open `/admin` on your laptop or phone with Tailscale on, paste a link, click Save Draft, and the title, author, description and cover fill in. Add your thoughts and click Publish.

**Tradeoff:** if your home power or internet drops, the whole site goes down, including the professional page.

## Content model

Shared fields, defined once in `src/cms/fields.ts`: `title`, `slug` (auto from title), `date`, `description`, `tags`, `body` (rich text), and draft/published status.

| Collection | Extra fields | Public page |
|---|---|---|
| `archive` | `type` (video/article/photo), `url`, `by`, `cover` | `/stuff/archive` (exists) |
| `posts` | `cover` | `/stuff/blog` |
| `photos` | `image` (required), `location` | `/stuff/photos` |
| `reading` | `url`, `by`, `cover`, `status` (want/reading/finished), `rating` | `/stuff/reading` |
| `music` | `url`, `by`, `cover`, `rating` | `/stuff/music` (new tab) |
| `now` (single page) | `body` only | `/stuff/now` |
| `media`, `users` | uploads with resized versions; your login | none |

A new section later means one collection file, one page and one nav entry.

## Phase 1: upgrade and make room (no visible change)

Work on `selfhost-phase-1`. **Do not merge to `main` until cutover**, because Vercel deploys `main` and can't persist a SQLite file. Commits carry no Claude co-author line.

First, record a baseline of the current production build. Then make one commit per step:

| # | Commit | Check |
|---|---|---|
| 1 | Save this doc as `docs/design.md` | Read it back |
| 2 | Pin Node 24 in `.nvmrc` and `engines` (Payload needs 24.22.3+) | Build passes on the old dependencies |
| 3 | Remove the unused `webpack` block from `next.config.ts` | Comparison passes |
| 4 | Upgrade to Next 16.5.3 and React 19.3.1 | Comparison passes |
| 5 | Upgrade TypeScript to 6.0.x (lint tooling doesn't support 6.1+) and `eslint-config-next` to 16.5.3, and update `eslint.config.mjs`. ESLint stays on 9 | Typecheck and lint have no errors |
| 6 | Move `src/app/*` into `src/app/(site)/`, because Payload needs its own root layout. Fix six imports in `MainPage.tsx` and the CSS path in `components.json`. Add `src/app/global-not-found.tsx`, because no layout sits above the route groups to give 404 pages the site's title and favicon | Comparison passes |

**Comparison:** a scratch Playwright script checks `/`, `/stuff`, `/stuff/archive`, an archive entry and a 404 at desktop and phone widths, covering text, status codes, screenshots, the sidebar and the archive filters. It fixes the random seed and clock, because the beams and activity text are random. It uses temporary sample entries that are never committed.

## Phase 2: CMS and the archive, end to end

1. Add Payload, its SQLite adapter, the Lexical editor and `sharp`. Wrap `next.config.ts` with `withPayload`, and switch the project to ES modules, which Payload's command-line tool needs. Copy the `(payload)` route files from Payload's blank template.
2. Add `src/payload.config.ts`, `src/cms/fields.ts` and `src/cms/collections/*`. Commit migrations and run them at startup through `prodMigrations`. Development runs the same migrations, so after changing a collection run `npm run payload migrate:create <name>`, `npm run payload generate:types` and `npm run payload migrate`. Turn on SQLite's WAL mode so page reads don't block while a save is in progress, and confirm it with `PRAGMA journal_mode`. Anonymous reads return published items only.
3. Add `src/cms/link-details.ts` by porting `fetchMeta`, `decode` and the type detection from `scripts/add-archive.mjs`. Run it as a save hook on `archive`, `reading` and `music`. It fills only blank fields, has a short timeout, never blocks a save, and stores the cover in `media` so it survives the original going away.
4. Replace `src/lib/archive.ts` with `src/lib/content.ts`, the only module pages use to read content. It always queries with `overrideAccess: false`, because Payload's local API otherwise **skips access rules and would leak drafts**. Keep `videoEmbed` from the old file.
5. Point the archive list and entry pages at it. Drop `generateStaticParams` and `dynamicParams = false`, and render `body` with Payload's `RichText`. Unknown slugs return an uncached 404. It's blank with JavaScript off, which we accept.
6. Add `src/proxy.ts`: only `ADMIN_HOST` can reach the CMS, and if it isn't set nobody can. Every other host gets a 404 for `/admin` and `/api`, apart from images under `/api/media/file/`, and can only send GET and HEAD requests. Blocking paths alone isn't enough, because Next accepts the admin's server actions on any page. Images are public even when the post using them is a draft, so uploads get unguessable names. They are also re-encoded, which removes location data.
7. Delete `scripts/add-archive.mjs`, the `add` script, `content/`, `gray-matter`, `marked`, and `zod` if nothing else uses it.

**Check:** paste a YouTube link, save a draft, confirm it autofills and is not public, publish, and see it on `/stuff/archive` without a restart.

## Phase 3: the other sections

Build blog, photos, reading, music and now. Reuse `StuffShell`, `shortDate` and the styles in `Archive.module.css` and `Entry.module.css`. Pull the list row and entry body out of the archive pages once the blog needs them too. Enable each tab in `src/app/(site)/stuff/nav.ts` as its page lands, and add `music`.

## Phase 4: deploy to the Z240

**In the repo**
- `Dockerfile`: multi-stage, non-root user, with `output: "standalone"` added to `next.config.ts`.
- `deploy/compose.yml`: `app` (bound to `127.0.0.1:3000`, with a `/data` volume for the database and uploads) and `cloudflared`.
- `deploy/cloudflared.yml`, rules in order: `/api/media/file/` → app, `/admin` and `/api` → 404, everything else → app, then the catch-all 404. This is a second lock behind `proxy.ts`.
- `deploy/deploy.sh`: snapshot the database, pull, build, restart, then run the smoke check.
- `deploy/backup.sh` and a nightly timer.

**On the Z240**
1. Start from the VM in the setup checklist. It is a VM because Proxmox staff advise against Docker inside LXC.
2. Run `tailscale serve` to give the admin a private HTTPS address.
3. Put `PAYLOAD_SECRET` and `ADMIN_HOST` in an `.env` on the VM. The GitHub repo is public, so neither these nor the tunnel credentials get committed.
4. Create your admin user over Tailscale before connecting the tunnel.

**Backups:** a nightly Proxmox VM backup, plus an encrypted off-machine copy of the database and uploads with `restic`. I suggest Cloudflare R2. Do one test restore before cutover.

## Phase 5: cutover

1. Confirm the nameserver switch from the setup checklist is live and the site still loads from Vercel.
2. Route `new.jaredschulz.dev` through the tunnel and run the full verification there.
3. Point the apex and `www` at the tunnel, then merge to `main`.
4. Leave the last Vercel deployment up for about two weeks. **Rollback is switching those DNS records back.** Disconnect Vercel's Git integration before the merge so that it doesn't try to build the new app.

I pause for your go-ahead before the DNS change, the merge and disconnecting Vercel.

## Verification

- **Each phase:** build, lint and typecheck pass, and I click through the affected pages in a browser at desktop and phone widths.
- **`npm run smoke`** starts the last build on a throwaway database, creates drafts, and checks that the public can reach the site but not the CMS, drafts or unpublished edits. `npm run smoke -- <url>` sends only harmless requests, so run that against `new.` and the live domain.
- **Tailscale:** `/admin` works from your laptop and phone with it on, and is unreachable with it off.
- **Durability:** content survives a container rebuild and a VM reboot, and the backup restores into a clean container.

## Not in this version

Private-only notes, draft preview on the real page, comments, RSS, and auto-deploy on push. Each can be added later without changing this design.
