# Pramana (प्रमाण): verifiable evidence and judgments

> *Pramana* is Sanskrit for **proof**. Built by **Team Rocket** on **Sethu**.

**Live demo:** https://praman-gold.vercel.app (the hosted demo is behind a site password; ask the team)

---

## The problem, in one paragraph

In a court case, evidence passes through many hands: the police collect it, an investigating
agency adds to it, a lower court reviews it, a higher court rules on it. Today each office keeps
its own records, and everyone else has to **trust** that those records weren't changed, lost or
quietly swapped. Witnesses who fear retaliation have no safe way to come forward, and the
public can't check what actually happened.

## What Pramana does

Every office **signs** its part of the case as a digital credential on Sethu. Anyone can then
**check** the whole trail themselves, without trusting the office that produced it.

| In plain words | How it works |
|---|---|
| Every step of a case is signed by whoever did it | Each action is a verifiable credential (SD-JWT) issued by that office's DID |
| Evidence thrown out by a court stops being valid everywhere, instantly | The credential is **revoked** on Sethu; every verifier sees it fail |
| A witness can submit evidence without being named | **Selective disclosure** hides the `filedby` field from everyone, including the court |
| A minor's name and age are never shown | The disclosure policy withholds them from every viewer |
| Proof given to one court can't be reused at another | **Holder binding**: replaying it fails the `holder_binding` check |
| Nobody can secretly change an evidence file | Files are SHA-256 hashed; the hash is inside the signed credential |
| Who holds the disputed property is publicly recorded | The item is a Sethu **asset**; custody moves on chain with each ruling |
| Anyone can double-check all of the above | **"Audit in my browser"** re-verifies everything from Sethu's own documents |

---

## Who uses it

Pramana has three separate portals. Each has its own sign-in and only shows what that role is
allowed to see.

| Portal | Sign in at | Who | What they can do |
|---|---|---|---|
| **Citizen** | `/citizen/login` | Parties, witnesses | See their own cases and evidence; file evidence, optionally hiding their name |
| **Law enforcement** | `/agency/login` | Local Police, CBI | Open cases, file and re-file evidence, register people |
| **Court** | `/court/login` | Local Court, High Court | View the docket, review evidence, sign orders, refer cases, give judgment |

Anyone can also use these pages **without logging in**:

- **Public record** (`/cases`): case status, court and judgment, with the parties hidden
- **Anonymous tip** (`/anonymous`): submit evidence with no account at all
- **Network** (`/sethu`): the issuer registry, the chain and live activity on Sethu

---

## The demo story

The demo case is **Davy Jones v Capt. Jack Sparrow**: who owns the ship *Black Pearl*?

1. **Police** open case `PRM-001`. The Black Pearl is registered on chain in the Local Court's custody, and Sparrow is notified in his wallet.
2. **Davy** (a citizen) files a bill of sale. It is stored in the vault, hashed, signed and presented to the court.
3. **CBI** files a photo showing a 14-year-old deckhand. The court only learns "minor involved", never the child's name.
4. **Sparrow** opens the case and sees the opposing-party view: no names, no locations, no filer.
5. The **Local Court** issues one order: admit the photo with redaction, reject the bill of sale (revoked for everyone), and send a statement back for correction.
6. **CBI** re-files the corrected statement. Version 2 replaces version 1, and version 1 is revoked.
7. The **Local Court** refers the case to the **High Court**. Custody of every evidence item moves on chain.
8. **Will Turner** submits a sketch anonymously. Nobody, not even the court, can see who sent it.
9. The **High Court** shows tampering being caught: an altered file fails its integrity check, and a replayed proof fails `holder_binding`.
10. The **High Court** gives judgment for Sparrow. The Black Pearl is released to him on chain.
11. **Anyone** presses "Audit in my browser" and re-checks every signature, hash and status themselves.

The full click-by-click script, including what to check at each step, is in [`DEMO.md`](DEMO.md).
The home page also lists every step with links.

---

## Run it locally

You need **Node.js 20+**.

```bash
cd praman
npm install
cp .env.example .env.local     # SETHU_MOCK=1 works with no API key
npm run dev                    # open http://localhost:3000
```

On first run, a password is generated for every demo user and written once to
`demo-logins.local.md`. That file is gitignored and never committed. Each portal's sign-in page
can also list its demo accounts (`SHOW_DEMO_LOGINS=1`): click one to fill it in.

| Role | User names |
|---|---|
| Citizens | `davy`, `sparrow`, `will`, `sherlock`, `moriarty` |
| Law enforcement | `police`, `cbi` |
| Courts | `localcourt`, `highcourt` |

**Tip:** open each portal in a different browser profile or private window so you don't have
to keep signing out. Every screen updates live.

### Environment variables (`.env.local`)

| Variable | What it does |
|---|---|
| `SETHU_API` | Sethu API base URL |
| `SETHU_API_KEY` | Team API key. Leave blank to run in mock mode |
| `SETHU_MOCK` | `1` = local fake Sethu, `0` = live Sethu |
| `IPFS_API` | Optional Kubo node (e.g. `http://127.0.0.1:5001`). Blank = local file store |
| `SESSION_SECRET` | Secret used to sign login sessions |
| `SHOW_DEMO_LOGINS` | `1` lists demo accounts on the login pages (demo only) |

Never commit a real API key.

---

## Going live on Sethu

1. Put your `SETHU_API_KEY` in `.env.local` and set `SETHU_MOCK=0`.
2. Run `npm run setup`. This creates the DIDs (saved to `identities.json`; DIDs aren't secret)
   and registers three schemas: `praman-evidence-v2`, `praman-case-v1` and `praman-ruling-v1`.
3. Once an organiser approves the schemas, run `npm run setup` again to request the issuer
   approvals. The **Network** page shows each approval as it arrives.
4. Optional: run `ipfs daemon` and set `IPFS_API` so files are pinned to IPFS.

The team's issuer-DID quota is 4 for its lifetime. The CBI, Local Court and High Court DIDs
reuse the team's earlier issuer DIDs, relabelled.

## Deploying (Vercel)

The app is deployed on Vercel as the project `praman`. Storage uses Upstash Redis on Vercel
and local files during development.

```bash
vercel deploy --prod
```

---

## How the in-browser audit works

Every credential and presentation has an **Audit in my browser** button. Your browser re-checks
the credential using Sethu's own public documents, without trusting Pramana's server:

1. **Signature:** the issuer's Ed25519 signature, checked against the key in its DID document (`/v1/resolve/{did}`)
2. **Disclosures:** every revealed claim is re-hashed and found in the signed `_sd` list; hidden claims stay as digests
3. **Key binding:** the holder key, `sd_hash`, nonce and audience
4. **Status:** revocation and suspension bits, read from Sethu's signed status lists (`/status/{list}`)
5. **Schema:** the schema document's hash against the `schema_hash` committed on chain
6. **Accreditation:** the issuer is approved for that schema
7. **File integrity:** the vault file's SHA-256 against the signed `documents_hash`
8. **Custody:** custody events from Sethu's chain (`/v1/assets/{id}/history`)

Sethu sends no CORS headers, so `/api/sethu-raw` passes its read-only documents through byte for
byte. Each step shows the original Sethu URL and a `curl` command so you can repeat it yourself.

## Evidence model

- **Vault** (a mock of the government's e-Sakshya store): every item gets an `ESK-…` ID, a
  content hash, a metadata record for its type, a BSA 2023 section 63 certificate for electronic
  records, and a hash-chained custody log. Nine types are supported: document, photo, video,
  audio, digital record, physical object, forensic report, witness statement and expert opinion.
- **Evidence credential** (`praman-evidence-v2`): IDs, type, title, capture time and the three
  hashes are always visible. Description, vault link, location, filer, subject name, age and the
  minor flag can be hidden selectively.
- **Disclosure policy** (`lib/policy.ts`): the court, the opposing party and the public each get
  a different view. A minor's name and age go to nobody; an anonymous filer is named to nobody;
  a redaction order hides the description from everyone except the court.
- **Court orders** (`praman-ruling-v1`): one signed order covers a set of evidence, with a
  decision per item: *admitted*, *rejected* (revoked), *redaction ordered* or *correction
  ordered* (the agency re-files a new version that replaces and revokes the old one).
- **Case history:** Sethu has no "supersede" state, so each status change issues a new Case
  credential and revokes the old one. Only the newest version verifies.

---

## Tech stack

| Layer | Used |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Typography | Newsreader (headings), IBM Plex Sans and Mono (body, hashes), Tiro Devanagari Hindi (प्रमाण) |
| Trust layer | Sethu: `did:sethu` DIDs, SD-JWT credentials, status lists, on-chain assets |
| Files | SHA-256 hashing and IPFS (Kubo), with a local fallback |
| Hosting | Vercel, with Upstash Redis for storage |

**Design.** A midnight-navy and antique-brass palette on warm ivory, kept light because the demo
runs on projectors. Each role has its own colour: cobalt for law enforcement, oxblood for
courts, copper for citizens and teal for the public.

## Project layout

```
praman/
├── app/
│   ├── page.tsx            Landing page and demo script
│   ├── login/              Portal chooser
│   ├── citizen/            Citizen portal (wallet, file evidence)
│   ├── agency/             Law enforcement portal (cases, evidence, people)
│   ├── court/              Court portal (docket, evidence, orders, judgment)
│   ├── cases/              Public record and case detail pages
│   ├── anonymous/          Anonymous tip form
│   ├── sethu/              Network view: registry, chain, activity
│   ├── vault/              Evidence vault viewer
│   ├── api/                Server routes (auth, cases, evidence, audit, Sethu proxy)
│   └── _ui/                Shared components: nav, cards, forms, audit panel
├── lib/
│   ├── praman.ts           Core case and evidence logic
│   ├── sethu.ts            Sethu API client (live and mock)
│   ├── policy.ts           Who sees which fields
│   ├── vault.ts            e-Sakshya-style vault
│   ├── auth.ts             Demo sign-in and sessions
│   └── schemas.mjs         Credential schemas
├── scripts/setup.mjs       Creates DIDs and registers schemas on Sethu
├── proxy.ts                Server-side portal access control
└── DEMO.md                 Full demo walkthrough
```

**Access control:** `proxy.ts` guards every portal page on the server. A user with the wrong
role is sent to their own portal, and a user with no session is sent to that portal's login.
Every API route checks the role again.

---

## Known limits

- In this Sethu proof of concept, Sethu holds every key and revocation works per team, so the
  High Court could technically revoke a police-issued credential. In a real system,
  inadmissibility should be a separate court-issued ruling.
- A public IPFS CID can be read by anyone. Real evidence must be encrypted before it is pinned.
- Moving the asset on chain is a symbolic record of the ruling, not a legal transfer of property.
- Sign-in is for the demo only and is not production authentication.

---

**Team Rocket** · Pramana (प्रमाण) · proof that anyone can check
