# Feature: Accounts, consent, and sessions

**Status: Planned — the underlying decision is OPEN (ADR-007)**
Spec refs: `02-privacy-legal.md` §6–§8, `04-data-model.md` §4, `03-architecture.md` `SEC-004`

## Goal

Decide and implement how users are identified (if at all) so that health
data can be protected per-user, consent can be proven and withdrawn, and
rights (access/deletion) can be honoured — without blocking anonymous,
one-off orientation more than the law requires.

## Options under consideration (pick one with counsel — ADR-007)

| Option | Description | Consequences |
|---|---|---|
| A. Ephemeral | No accounts, nothing stored server-side; chat/consultation data discarded after the session | Simplest privacy story; breaks safety logging (`SAF-AI-012`) and history; rights satisfied by non-retention |
| B. Account required for saving | Anonymous one-off use allowed; account (email or phone) only to save history | Two-tier complexity; saved data gets full rights handling |
| C. Account required always | Sign-in before any consultation | Strongest data control; friction; excludes users without email/phone |

## User stories

- As a patient, I can get orientation without creating an account
  (if Option A/B) — or with a minimal sign-in (Option C).
- As a patient, I can see and delete everything stored about me.
- As a guardian, I manage a child's data under the minors rules
  (`02-privacy-legal.md` §6, To verify).

## Flow (target, Option B shown; adjust per ADR-007 outcome)

1. First health-data action → consent screen (specific purposes listed,
   including LLM transfer) → `consent_records` row.
2. Optional account creation (email link or phone OTP — channel To confirm)
   → Supabase `auth.users`; app session via Supabase client (today's
   `frontend/lib/supabase.ts` is unused and would be adopted here).
3. All health rows carry `user_id`; RLS enforces owner-only access
   (migration-002 pattern, `04-data-model.md` §4).
4. Settings: export my data; delete my account and data (propagates to
   storage objects and, within one cycle, backups — `02-privacy-legal.md` §8).
5. Withdraw consent → processing stops; stored data deleted per retention.

## Inputs and outputs

- **Inputs:** email or phone, OTP/link proof, consent choices, deletion/
  export requests.
- **Outputs:** authenticated session; `consent_records`; deletion receipt
  (plain-language confirmation).

## API and data used

- Supabase Auth (hosted today; self-hosted per ADR-002 if adopted).
- Tables: `auth.users` (Supabase-managed), `consent_records`, audit log.
- Existing-but-unused code: `frontend/lib/supabase.ts` typed client.

## Error and safety cases

- Expired/replayed OTP or link → safe error, no session.
- Deletion while a consultation is in flight → cancel + purge path.
- Minor accounts: blocked or guardian-linked per counsel's rules (§6 of 02)
  — mechanism TBD, never silently allowed.
- `service_role` key never exposed to the browser (`SEC-001` analog).
- Account enumeration: generic messages on sign-in endpoints.

## Acceptance criteria

- [ ] ADR-007 decided with counsel input recorded.
- [ ] RLS tests: user A cannot read user B's consultations/messages/images.
- [ ] Consent recorded before first health-data processing/LLM send.
- [ ] Export + delete implemented and tested end-to-end (incl. storage).
- [ ] Session expiry and logout tested on mobile browsers.

## Limitations / open items

- Phone vs. email identity in Morocco (cost, deliverability, SIM-swap risk)
  — Open question for ADR-007.
- Anonymous-mode data limits must be re-checked against §7 of
  `02-privacy-legal.md` whichever option wins.
