# ADR-003: No Kafka / event streaming for now

- **Status:** Accepted
- **Context:** Kafka was considered for future data flows. Current load is
  one developer and (initially) tiny traffic; synchronous request/response
  via Edge Functions and FastAPI suffices.
- **Decision:** No Kafka. Revisit only if a concrete async need appears
  (e.g., image-processing queue at scale), via a new ADR.
- **Consequences:** Simpler operations; backpressure handled by rate limits
  and timeouts (`SEC-005`) instead.
