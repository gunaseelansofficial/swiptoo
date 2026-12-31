# Updated Production Blockers Register (Post-Wave 03)

| Category | Total | Resolved Locally | Deferred / Pending |
| --- | ---: | ---: | --- |
| **P0 Findings** | 9 | 8 code fixes + `ws` patched | Live PG 18.7, EC2 IAM S3, Socket.IO origin test |
| **P1 Findings** | 10 | 9 resolved & verified | `SEC-010` pending owner same-site domain decision |
| **P2 Findings** | 8 | 8 addressed (`DB-004`, `AUTH-006/007/008/009`, `SEC-011`, `BIZ-004`, `PAY-006`) | — |
| **P3 Findings** | 4 | 2 implemented (`P3-03` logging/configs, `P3-04` seed guard) | 2 deferred to Phase 2 (`P3-01` CloudFront OAC, `P3-02` auto-refunds) |
| **Dependency Exceptions** | — | `ws` patched cleanly | Owner approval for `prisma`/`zod`/`next` major versions |
