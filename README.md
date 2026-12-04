# Praman: verifiable evidence and judgments on Sethu

Police, investigators and courts each sign their part of a case as Sethu credentials. Anyone
can check the trail without trusting the office that produced it.

- **Multi-issuer:** one case carries credentials from Local Police or CBI (opening the case,
  filing evidence), the Local Court (referral) and the High Court (rulings, judgment). Each
  status change is a new Case credential signed by the court hearing it; the previous one is
  revoked, so only the newest verifies.
- **Revocation:** evidence ruled inadmissible is revoked on Sethu, so it fails for everyone.
- **Selective disclosure:** evidence reaches the court with `filedby` withheld when the filer
  asks (and always for anonymous tips). The public case record discloses the judgment and
  hides the parties.
- **Holder binding:** each evidence proof is bound to the court it was filed with; replaying
  it at the other court fails `holder_binding`.
- **On-chain custody:** the disputed item (the Black Pearl) is a Sethu asset, held by the
  Local Court, then the High Court, then released to the winner.
- **Files:** evidence and judgments are SHA-256 hashed and pinned to IPFS; the court re-hashes
  the file to catch tampering.

## Audit on Sethu, in the browser

Every credential and presentation has **Audit in my browser**. The browser re-checks it from
Sethu's own documents, without trusting Praman's server:

1. Issuer's Ed25519 signature, against the key in the DID document (`/v1/resolve/{did}`)
2. Every disclosure re-hashed and found in the signed `_sd` list; hidden claims stay digests
3. Key-binding JWT: holder key, `sd_hash`, nonce and audience
4. Revocation and suspension bits, read from Sethu's signed status lists (`/status/{list}`)
5. Schema document hash against the `schema_hash` committed on chain
6. Issuer accreditation for that schema
7. Vault file SHA-256 against the signed `documents_hash`
8. Custody events from Sethu's chain (`/v1/assets/{id}/history`)

Sethu sends no CORS headers, so `/api/sethu-raw` passes its read-only documents through byte
for byte; each step shows the original Sethu URL and a `curl` to repeat it.

## Evidence model

- **Vault (mock of e-Sakshya):** every item gets an `ESK-…` ID, a content hash, a type-specific
  metadata record (canonical JSON, hashed), a BSA 2023 s.63 certificate for electronic records,
  and a hash-chained custody log. Nine types: document, photo, video, audio, digital record,
  physical object, forensic report, witness statement, expert opinion.
- **Credential (`praman-evidence-v2`):** one envelope for all types. Always visible: IDs, type,
  title, capture time and the three hashes. Selectively disclosable: description, vault URI,
  location, filer, subject name, age and minor flag.
- **Disclosure policy** (`lib/policy.ts`): court, opposing party and public each get a different
  presentation. A minor's name and age go to nobody; an anonymous filer is named to nobody;
  a redaction order hides the description from everyone but the court.
- **Court orders (`praman-ruling-v1`):** one signed order per set of evidence, a decision per
  item: admitted, rejected (revoked), redaction ordered, correction ordered (the agency re-files
  a new version that supersedes and revokes the old one).

## Run

```bash
npm install
cp .env.example .env.local        # SETHU_MOCK=1 runs with no key
npm run dev                       # http://localhost:3000
```

Three separate portals, each with its own sign-in and menu:

| Portal | Sign in at | Who | Can |
|---|---|---|---|
| Citizen | `/citizen/login` | parties, witnesses | see their cases and evidence, file evidence (optionally hiding their identity) |
| Law enforcement | `/agency/login` | police, cbi | open cases, file and re-file evidence, register people |
| Court | `/court/login` | localcourt, highcourt | docket, review evidence, sign orders, refer, judge |

`proxy.ts` enforces this on the server for every portal page (wrong role → own portal; no
session → that portal's login), and every API checks the role again. Public pages: the case
record, anonymous tips, the network view.

Every person has their own login. Passwords are generated on first run (scrypt-hashed in
`data/users.json`) and written once to `demo-logins.local.md`, which is gitignored. Agencies can
register more people; each gets a new DID on Sethu and a one-time password. Demo auth only.

| Role | User names |
|---|---|
| People | davy, sparrow, will, sherlock, moriarty |
| Agency | police, cbi |
| Court | localcourt, highcourt |

The home page has the step-by-step demo script.

## Going live

1. `SETHU_API_KEY` in `.env.local`, `SETHU_MOCK=0`.
2. `npm run setup` creates the DIDs (saved to `identities.json`, committed; DIDs aren't
   secret) and registers `praman-evidence-v2`, `praman-case-v1` and `praman-ruling-v1`.
3. When an organiser approves the schemas, run `npm run setup` again to request the six issuer
   approvals (evidence: Local Police, CBI; case: all four; ruling: both courts).
   The Sethu screen shows each approval.
4. Optional: run a Kubo node (`ipfs daemon`) and set `IPFS_API=http://127.0.0.1:5001`.
   Without it, files are kept locally under mock CIDs.

The team's issuer-DID quota is 4, lifetime. The CBI, Local Court and High Court DIDs reuse
the team's earlier issuer DIDs (relabelled).

## Limits to state

- The Sethu PoC holds every key and revocation is per team, so the High Court can revoke a
  police-issued credential. In reality inadmissibility should be a court-issued ruling.
- A public IPFS CID is readable by anyone; real evidence must be encrypted before pinning.
- Moving the asset is a symbolic record of the ruling, not a transfer of property.
