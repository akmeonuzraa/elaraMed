# ADR-006: LLM provider — external API vs. self-hosted model

- **Status:** Open — blocked on legal input (`02-privacy-legal.md` §4)
- **Context:** Chat today calls the Anthropic Claude API
  (`claude-sonnet-4-20250514`) with user text, which may contain health
  data leaving Morocco. Lawfulness, provider retention terms, and
  de-identification duties are To verify.
- **Options:** (a) external API with minimal/de-identified prompts;
  (b) Morocco-hosted provider; (c) self-hosted open model next to the
  database (pairs with ADR-002).
- **Decision needed before:** any real-patient chat release. Until then,
  chat stays a demonstration with the §1-style safe fallbacks.
