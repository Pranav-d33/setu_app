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

## Run

```bash
npm install
cp .env.example .env.local        # SETHU_MOCK=1 runs with no key
npm run dev                       # http://localhost:3000
```

Demo login: pick People / Agency / Court, a user name, and the `DEMO_PASSWORD` from
`.env.local`. This is not real authentication.

| Role | User names |
|---|---|
| People | davy, sparrow, will, sherlock, moriarty |
| Agency | police, cbi |
| Court | localcourt, highcourt |

The home page has the step-by-step demo script.

## Going live

1. `SETHU_API_KEY` in `.env.local`, `SETHU_MOCK=0`.
2. `npm run setup` creates the DIDs (saved to `identities.json`, committed; DIDs aren't
   secret) and registers `praman-evidence-v1` and `praman-case-v1`.
3. When an organiser approves the schemas, run `npm run setup` again to request the six issuer
   approvals (evidence: Local Police, CBI; case: Local Police, CBI, Local Court, High Court).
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
