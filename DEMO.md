# Praman: full demo and test walkthrough

Every step says **who signs in**, **what to do**, and **what to check**. Logins are on each
portal's sign-in page (click an account to fill it) and in `demo-logins.local.md`.

## Hosted demo (https://praman-gold.vercel.app)

- A **Hosted demo** page asks for the **site password** first (remembered for 7 days); it's at
  the bottom of `demo-logins.local.md`.
- Each portal's sign-in page lists its demo accounts: click one to fill it.
- Already signed in? A login page jumps to your portal. Sign out (top right) or use a
  separate browser profile / private window per teammate.
- Before presenting: sign in as a court or agency account → **Network** → **Reset demo**.
- Files on the hosted store must be under ~700 KB.

## 0. Before you start

- **Mode.** Evidence and court orders run live only once the four issuer approvals are granted
  (Local Police + CBI on `praman-evidence-v2`; Local Court + High Court on `praman-ruling-v1`).
  Check the **Network** page → *Multi-issuer registry*: every row must read **Approved**.
  Until then rehearse in mock mode:
  `cd praman && SETHU_MOCK=1 npm run dev -- -p 3472` (the nav shows "Sethu (mock)").
  Live: `npm run dev -- -p 3472` (nav shows "● Sethu"). The in-browser audit needs live mode.
- **Files.** Have 5 small files ready (any PDF/JPG/TXT): `bill-of-sale`, `hull-photo`,
  `crew-statement`, `crew-statement-corrected`, `sketch`, and one `judgment.pdf`.
- **Reset.** Open http://localhost:3472/sethu → **Reset demo** → **Reset**. The activity feed
  empties. (Accounts are kept.)
- Use one browser window per portal if you can (e.g. normal + incognito + another profile),
  so you don't have to sign out between steps.

## 1. Law enforcement opens the case (issuer #1)

**Sign in:** http://localhost:3472/agency/login as **police**

1. **Open case**. Case ID `PRM-001`, title `Jones v Sparrow: ownership of the Black Pearl`,
   plaintiff **Davy Jones**, defendant **Capt Jack Sparrow**, disputed item `Black Pearl`
   → **Sign & open case**.
2. On the case page, check:
   - Credential trail: **v1 "Case opened by Local Police"**, status Ongoing, **current**.
   - Right side: **Black Pearl: custody on chain**, *Registered with Local Court*.
3. Optional: **People** → register `Elizabeth Swann`. A DID is created on Sethu; the
   user name and one-time password are shown with copy buttons.

## 2. Citizen files evidence (signed by the police on their behalf)

**Sign in:** http://localhost:3472/citizen/login as **davy**

1. **File evidence**. Case `PRM-001`, type **Document**, title `Bill of sale, 1720`,
   description `Bill of sale for the Black Pearl signed by D. Jones`, pages `1`,
   person concerned `Davy Jones`, age `45`, attach `bill-of-sale` → **Deposit, sign & file**.
2. Check the receipt: an `ESK-2026-…` vault ID.
3. **My cases & evidence**: the bill appears under *Evidence I filed* with view
   **Holder (your credential)**. You see every claim, because you hold the full credential.

## 3. A second agency files evidence about a minor (issuer #2)

**Sign in:** http://localhost:3472/agency/login as **cbi**

1. **File evidence**. Case `PRM-001`, type **Photograph**, title `Photo of the hull carving`,
   description `Carving names the ship's owner; a deckhand is pictured`, device `Nikon`,
   location `Port Royal`, person concerned `Young deckhand`, age **14**, attach `hull-photo`.
   The form warns: *Minor: name and age will never be disclosed.*
2. File a second item: type **Witness statement (BNSS s.180)**, title
   `Statement of a crew member`, description `Saw Sparrow command the ship`,
   recorded by `SI Norrington`, attach `crew-statement`.
3. **Evidence register**: the photo's **Disclosure policy** tab shows, per claim, what the
   Court, Opposing party and Public get, and why. For the minor: name and age are hidden
   from all three; the court only gets *minor: yes*.
4. **Open vault record** on the photo: content hash, metadata record and its hash, the
   **s.63 BSA certificate** (electronic record), and the hash-chained custody log
   (*captured → credential issued → handed to court*, "✓ chain intact"). Press both
   **Re-hash in my browser** buttons; both match.

## 4. The defendant is notified and sees only what a party may see

**Sign in:** http://localhost:3472/citizen/login as **sparrow**

1. **My cases & evidence**: *"You have been named as defendant by Davy Jones."*
2. Open the case → **Evidence**. Each item shows view **Opposing party**:
   *What you received* has the description and vault reference only. No location,
   no filer, no names.
3. On any item → **Audit on Sethu** → **Audit in my browser** (live mode). Check the
   *Hidden claims* step: e.g. "4 signed claim(s) withheld from you. Only their digests are
   visible."

## 5. The court rules on a set of evidence (issuer #3)

**Sign in:** http://localhost:3472/court/login as **localcourt**

1. **Docket** → PRM-001. In **Evidence**, each item shows view **Court**: the minor's
   photo reveals *minor: yes* but no name or age; the bill shows Davy as filer.
2. **Court orders on evidence → Make an order**:
   - Photo → **Admit with redaction**
   - Bill of sale → **Reject (revoke)**
   - Statement → **Send back for correction**
   - Order text: `Photo admitted with redaction; bill rejected as forged; statement to be re-recorded with the date.`
   → **Sign order on 3 item(s)**.
3. Check:
   - The order **ORD-PRM-001-1** appears, signed by the Local Court; **Audit ORD-…** (live).
   - Bill of sale: **Rejected**, struck through. **Ask Sethu to verify** shows
     ✗ `revocation_status`.
   - Photo: **Redaction ordered**. Statement: **Correction ordered**.
4. Switch to **sparrow** and reload the case: the photo's description is now hidden from
   him (redaction applies to everyone except the court).

## 6. The agency corrects the statement

**Sign in:** as **cbi**

1. **Dashboard** shows *Corrections due: 1* → **Re-file →**.
2. **Evidence register** → the statement → **Re-file corrected version**. Title
   `Statement of a crew member (re-recorded)`, description `Saw Sparrow command the ship on 3 May 1719`,
   attach `crew-statement-corrected`.
3. Check: the old item becomes **Superseded** (revoked); a new item at **v2** appears.

## 7. Referral to the High Court (custody moves on chain)

**Sign in:** as **localcourt**

1. Case page → **Court actions → Refer to High Court**.
2. Check:
   - Trail: **v2 "Referred to the High Court"** signed by the **Local Court**; v1 is
     **superseded · revoked**.
   - Black Pearl custody: *Local Court → High Court*.
   - Any evidence → **Open vault record**: a new custody entry *transferred · High Court*.
3. Audit v1 (live): *Revocation status* fails with the exact status-list bit; audit v2: all pass.
4. The Local Court's action buttons are gone: only the court hearing the case can act.

## 8. An anonymous witness (selective disclosure of identity)

**No sign-in:** http://localhost:3472/anonymous

1. Case `PRM-001`, type **Photograph** or **Document**, title `Sketch of the Pearl`,
   description `Sketch showing Sparrow at the helm`, attach `sketch`.
   Optionally expand *keep a copy in your Praman wallet* and use **will**'s login.
2. **Submit anonymously** → receipt with credential ID and content hash.
3. (If you used will's login) sign in as **will** → his wallet shows the item:
   *your identity was withheld*.

## 9. The High Court examines the evidence (issuer #4)

**Sign in:** http://localhost:3472/court/login as **highcourt**

1. **Evidence before the court**: the sketch shows **anonymous filer**, filed by 🔒 hidden.
   **Audit on Sethu** (live): the issuer signature is valid, there's no `filedby`
   disclosure, and *holder binding* is valid for the High Court's challenge.
2. **Attack: replay at the other court** → rejected, ✗ `holder_binding`.
3. **Demo: alter the vault copy** on the photo, then **Audit on Sethu** →
   *Vault file integrity: ALTERED* (computed vs signed hash, both copyable). Or open the
   vault record → **Re-hash in my browser** → ✗.
4. Optional: another **Make an order** (e.g. admit the sketch and the corrected statement).

## 10. Judgment (custody released on chain)

**Sign in:** as **highcourt**

1. Case page → **Give judgment** → **For the defendant (Capt Jack Sparrow)**, attach
   `judgment.pdf` → **Sign & deliver judgment**.
2. Check:
   - Trail: **v3 "Judgment in favour of the defendant"** signed by the **High Court**.
     Issuers on this case: Local Police, Local Court, High Court (+ evidence by Local Police and CBI).
   - Black Pearl custody: *Local Court → High Court → Capt Jack Sparrow (current holder)*.
   - Sign in as **sparrow**: *Judgment in your favour*. As **davy**: *against you*.

## 11. Public record (no login)

Sign out → **Public record** → PRM-001 → **Verify public record**:
judgment shown, *Plaintiff and defendant hidden by selective disclosure*, all checks green.

## 12. The network view and the audit trail

http://localhost:3472/sethu

- **Multi-issuer registry**: 4 issuers × 3 schemas, each approval read live from Sethu.
- **Identities**: all DIDs, full and copyable.
- **Network activity**: every issue, revoke, presentation, verification and custody move,
  by actor, with Sethu's check chips.
- **Simulate Sethu outage** → try **Ask Sethu to verify** anywhere: "Sethu is
  unreachable. Nothing was changed." → **Restore Sethu**.

## What the in-browser audit proves (say this to judges)

Each **Audit in my browser** re-checks, without trusting Praman's server:

| Step | Proof shown |
|---|---|
| Issuer signature | Ed25519 check against the key in the issuer's DID document on Sethu |
| Disclosures | each revealed claim re-hashed and found in the signed `_sd` list |
| Hidden claims | count of claims withheld from you (digests only) |
| Holder binding | key-binding JWT: holder key, `sd_hash`, nonce, audience |
| Revocation / suspension | the exact bit in Sethu's signed status list |
| Schema | sha256 of the schema document = `schema_hash` on chain |
| Accreditation | issuer is *Approved* for that schema |
| Vault file | sha256 of the stored file = signed `documents_hash` |
| Custody | signed custody events from Sethu's chain |

Every value is copyable, with the Sethu URL and a `curl` command to repeat it.

## Quick pass/fail checklist

- [ ] Each portal only accepts its own accounts; police can't open `/court`
- [ ] Case trail shows 4 different issuers by the end
- [ ] Minor's name/age hidden from everyone; court sees *minor: yes*
- [ ] Opposing party sees less than the court; public sees nothing identifying
- [ ] One order with 3 decisions; rejected item fails `revocation_status`
- [ ] Redaction hides the description from the opposing party
- [ ] Correction re-filed as v2; v1 superseded and revoked
- [ ] Referral revokes v1 and moves custody on chain
- [ ] Anonymous filer hidden even from the court; replay fails `holder_binding`
- [ ] Altered vault file detected by re-hash
- [ ] Judgment moves the Black Pearl to the winner
- [ ] Public record verifies with parties hidden
- [ ] Outage changes nothing
