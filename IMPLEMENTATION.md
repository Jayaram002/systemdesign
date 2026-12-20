# Implementation status

| Phase | Delivered | Limits |
|---|---|---|
| 1 · Dashboard, identity and foundational lessons | Dashboard, full navigation, global search, dark/light, local guest state, optional Supabase accounts | Live account registration and cloud restore require Supabase credentials |
| 2 · Curriculum and visualizations | 14 modules / 256 lessons; 12 built-in real 3D scenario templates and custom graphs; 2D view; 25 LLD lessons with paired code and UML source | Lessons reuse scenarios, not a bespoke model per concept; advanced scenarios are simplified |
| 3 · Playground | Graph add/connect/configure, failure simulation, metrics, persistence, comparison, JSON and SVG exports | Estimates use a deterministic teaching model, not a distributed load-test engine |
| 4 · Interviews | 50 HLD and 20 LLD studies, 22 sections, graph and paired code per case; company filters | Company tags are representative only; code demonstrates individual patterns or lifecycle models |
| 5 · Tutor and mock interviews | Offline tutoring and design heuristics, server route for optional Gemini/OpenAI-compatible calls, five-round mocks and exportable rubric reports | Live providers need credentials; AI-free score is a term-coverage heuristic |
| 6 · Delivery | Source, npm lockfile, documentation, PostgreSQL/RLS SQL, Dockerfile, Vitest and Playwright specs | See delivered verification status for which browser, hardware and cloud configurations were actually tested |

For a production rollout, review lesson content, add objective-specific problem banks, validate provider quotas and Supabase policies with test accounts, and test WebGL and accessibility on representative devices.


## Optional paid edition
The full Next.js source adds verified-email admin authorization, a server-checked full-access catalog and tutor, fixed/percentage and full-access promo codes, and an admin-controlled manual UPI QR workflow. Supabase is required for live enrollment, promotion redemption, and payment review. No real merchant QR, payment record, or password is present. This implementation does not connect to a live payment gateway.
