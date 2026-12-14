# 02 — Privacy and legal (Morocco)

> ⚠️ **NOT LEGAL ADVICE.** Every point below is an item **to confirm with a
> qualified Moroccan legal professional** (and, where stated, with the
> regulator) before real patients use ElaraMed. Nothing here is a settled
> conclusion about what the law requires. Where the current code is
> described, it is described factually.

## 1. What personal and health data exists today

From the code audit:

- **No user accounts.** The browser uses a public anon key; there is no
  sign-in, no profile, no saved history in the UI.
- **Chat text** typed by the user is sent to an external LLM API
  (Anthropic Claude) unless that API is unconfigured, in which case canned
  responses are used. Chat text may contain health information the user
  chose to type.
- **Symptom selections and body zone** are sent to the prediction Edge
  Function and onward to the FastAPI service. Today the zone is dropped and
  replaced by a hardcoded value before the API call (bug, but the *intent*
  and the data path are as described).
- **Uploaded images** (MRI tab placeholder) are sent to the Edge Function,
  inspected only by filename, and discarded; they are not stored.
- **Database tables** for chat sessions, predictions, and MRI analyses are
  defined in migrations but **no code writes to them today**.
- **Server logs** on the hosting providers (Netlify/Supabase/FastAPI host)
  may contain request data — scope **to verify** per provider.

Health data is sensitive data. Even anonymous-feeling symptom + chat text
must be treated as health data for this project.

## 2. Morocco Law 09-08 (personal data protection) — to confirm

Items to confirm with counsel:

- [ ] Controller/processor roles for each component (who is responsible for
      the website, the database, the LLM call, hosting).
- [ ] Lawful basis for processing health-related data in this app
      (consent? other basis?). Explicit consent is the working assumption
      of this spec; **to confirm**.
- [ ] Sensitive-data conditions for health data and any heightened duties
      that follow.
- [ ] Data-subject rights handling: information, access, rectification,
      opposition, and deletion — and how a user exercises them when there
      are no accounts (§7).
- [ ] Security duties (access control, traceability) and breach
      notification duties, if any, and to whom.
- [ ] Whether a data-protection officer or equivalent contact must be
      designated.

## 3. CNDP authorisation — to confirm

- [ ] Whether the planned processing (especially health data) requires a
      declaration or prior authorisation from the CNDP (Commission Nationale
      de contrôle de la protection des données à caractère personnel), and
      which form.
- [ ] Whether health-data processing creates additional CNDP formalities
      beyond the general regime.
- [ ] Timelines: authorisation must precede launch, not follow it — plan
      the roadmap accordingly (`05-roadmap.md`, Stage 3).

## 4. Transfers abroad — to confirm

- [ ] Chat text currently goes to the Anthropic Claude API (outside
      Morocco). Confirm: lawful mechanism for transfer, provider terms on
      retention/reuse of submitted data, and whether health data may be sent
      at all.
- [ ] Alternative: a Morocco-hosted or contractually ring-fenced LLM
      provider, or self-hosted model — decision deferred to
      `specs/decisions/` (Stage 3) and counsel.
- [ ] Hosting regions for the web app, API, and database count as transfers
      too. The under-consideration option — **self-hosted Supabase on
      Oracle Cloud Casablanca with Docker Compose** — is noted here because
      data residency is one of its motivations; the region of the actual
      tenancy must be verified, not assumed.
- [ ] Rule for this project until counsel advises otherwise: minimise what
      leaves Morocco; send de-identified/minimal prompts where the feature
      allows; never send more than the feature needs.

## 5. Medical-device status: Law 84-12 / AMMPS — to confirm

- [ ] Whether symptom-orientation / possible-causes software (and later the
      pneumonia X-ray check) qualifies as a medical device under Law 84-12
      and AMMPS (Agence Marocaine du Médicament et des Produits de Santé)
      rules, and what registration, conformity, or vigilance duties follow.
- [ ] Whether intended-purpose wording ("information only, never a
      diagnosis") changes that analysis — **to confirm**, not assumed.
- [ ] The X-ray pneumonia check is the highest-risk item: likely needs a
      separate, explicit regulatory assessment before any build commitment.

## 6. Consent, terms, privacy policy, minors — to confirm

- [ ] Consent UX: clear, specific, given **before** health data is processed
      or sent to the LLM; withdrawable; recorded.
- [ ] Published terms of use and privacy policy (Arabic/French/English as
      counsel advises), covering: what is collected, why, where it goes
      (including the LLM), retention (§8), rights (§7), emergency disclaimer
      (`01-safety.md` §1).
- [ ] Minors: age from which a user may consent alone; parental/guardian
      consent mechanics; whether children use the app only through a
      guardian account/session. All **to confirm** — and the answer shapes
      the auth spec (`specs/features/auth.md`, Stage 3).
- [ ] No marketing use of health data. No sale of health data. Ever, unless
      a future reviewed decision says otherwise (default: never).

## 7. Data-subject rights without accounts — design constraint

Because today there are no accounts, the app cannot link a person's data to
them afterwards. Options to decide with counsel (Stage 3, `auth.md`):

1. Keep processing purely ephemeral (nothing stored server-side) — rights
   are satisfied by non-retention, but chat/prediction cannot be reviewed;
   tension with safety logging (`01-safety.md` `SAF-AI-012`) to resolve.
2. Introduce accounts (email or phone) with per-user data and full rights
   handling (access/export/delete).
3. Hybrid: ephemeral by default; optional account for saved history.

Deletion must be real (including backups within their cycle — §8) and
testable, whichever option wins.

## 8. Retention and deletion (draft — periods to confirm)

| Data | Draft rule | Period |
|---|---|---|
| Chat messages sent to LLM | Send minimum context; rely on provider terms | **To confirm** with provider terms + counsel |
| Chat/prediction records in DB (future) | Store only if a feature needs it; link to user or session | **To confirm** |
| Uploaded images (future X-ray) | Store only with explicit consent for a stated purpose; delete after processing unless follow-up needs it | **To confirm** |
| Security/incident logs (`01-safety.md` §7) | Keep the minimum needed for safety review | **To confirm** |
| Backups | Encrypted, access-logged, rotated; deletion propagates within one rotation cycle | **To confirm** |
| Local browser data | Session-only where possible; clear on demand | Draft |

## 9. Security duties feeding legal compliance (summary)

Detail belongs to `03-architecture.md` (Stage 3). Legal-relevant minimums
assumed for planning, **to confirm**: encryption in transit and at rest;
per-user access control (the migration-002 direction); secrets only in
secret stores (true today); audit logs of access to health data; breach
response path (who is notified, how fast) defined before launch.

## 10. Open questions

1. Who is the Moroccan legal counsel / privacy advisor, and has any item in
   §2–§6 been confirmed already?
2. Is CNDP declaration/authorisation required before a closed beta, and what
   is the realistic timeline?
3. Does Law 84-12/AMMPS treat the symptom tool (and separately the X-ray
   tool) as a medical device? What evidence would counsel need?
4. LLM transfer: is sending chat text to the current provider acceptable,
   must prompts be de-identified first, or must the model be self-hosted in
   Morocco (e.g., alongside the under-consideration Oracle Cloud Casablanca
   hosting)?
5. Accounts vs. ephemeral (§7): which option, and what identity proof is
   acceptable in Morocco (email, phone/OTP)?
6. Retention periods in §8: what values will counsel set?
7. Minors: legal age of consent for this service, and guardian mechanics?
8. Languages required for legally binding texts (Arabic/French/English)?
