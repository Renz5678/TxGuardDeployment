# Decision register

Updated on 25 November 2026. APPROVED means the user explicitly chose the option. PENDING means the user has not approved it. Planning, D01–D07, D08 (measure-first limit policy), D09 (Studio TypeScript implementation direction with academic-conformance blocker retained), D10, D11 (toolchain and delivery setup), D12, D13, and Phase P1 (T01 scaffold, package installation, and shared engine contracts on a task branch via PR to dev) are approved. Phases P2–P5 require phase-gate authorization.

## D01 - Application architecture

- Question. Which application architecture governs the Studio?
- Options. React + Vite + strict TypeScript, or Next.js static export.
- Advantages and disadvantages. Vite matches audited §8 and gives a small static build. Next.js adds framework concepts that this single-workspace app does not require.
- Consequences and dependencies. The planned application build uses Vite. Earlier Next.js planning is superseded. All UI and tooling tasks depend on this choice.
- Recommendation. React + Vite + strict TypeScript.
- Status. APPROVED.
- Approval reference. The user requested “Replace Next.js with React + Vite + strict TypeScript” in the PDF revision directive on 19 November 2026.

## D02 - UI and verification libraries

- Question. Which UI and test libraries should the plan use?
- Options. The audited package, or smaller native controls and React state.
- Advantages and disadvantages. The audited package supports an editor and interactive diagram with established primitives. It adds dependency and offline-bundling work. Native controls reduce that work but require an approved departure from the earlier selection.
- Consequences and dependencies. Plan Monaco, React Flow, Zustand, Tailwind, shadcn/ui, Motion, Vitest, Testing Library, and Playwright. Add only the primitives the UI uses. Exact compatible versions will be checked at authorized setup.
- Recommendation. Retain the audited selection.
- Status. APPROVED.
- Approval reference. The user chose “Audited UI and tests” during the planning conversation. The later Vite correction changed the application framework.

## D03 - Review and tracking policy

- Question. How much orchestration is required?
- Options. Two full integration audits, or a full audit for each task. One local task list, or duplicated issue systems.
- Advantages and disadvantages. Two audits reduce repeated review work and keep formal gates. Per-task double audits increase coordination cost. One task source avoids drift.
- Consequences and dependencies. Keep Neon and Astra audits at M1 and M2. Retain teammate approval. Use docs/PLAN.md task headings as the local tracker. Use brain/PHASE.md and brain/TRACKER.md for current state. The uppercase pair supersedes the earlier lowercase tracker/history layout and 400-word-only limit. Keep TRACKER within both 200 lines and 400 words.
- Recommendation. One durable plan and two operational brain files.
- Status. APPROVED.
- Approval reference. The user chose “Engine and release” and “Use project gates” earlier. The latest directive explicitly requires docs and the uppercase brain files.

- Routing revision. The user assigned the lead to Neon in direct Antigravity sessions and to Astra in Codex sessions that use Astra. Neon performs the first milestone audit. Astra performs the independent second audit.

## D04 - Workhorse coding discipline

- Question. Which practices must each coding workhorse apply?
- Options. Apply the four required skills with project checks, or add every auxiliary UB-mode tool as a new project gate.
- Advantages and disadvantages. Project checks provide direct evidence. Unavailable auxiliary tools can delay work without establishing an additional project requirement.
- Consequences and dependencies. Activate UB-mode, Ponytail Ultra, TypeScript best practices, and effect-ts before coding. Follow the pseudocode-first file workflow. Record unavailable auxiliary tools. Existing project-gate approval waives skill-only tools, extra logs, and automatic push requirements. Required tests and reviews remain binding.
- Recommendation. Apply the required skills with the approved project gates.
- Status. APPROVED.
- Approval reference. Latest “Strict Rule for Workhorses,” earlier Ponytail Ultra requirement, and the explicit “Use project gates” choice.

## D05 - Effect adoption

- Question. Where should Effect be used?
- Options. External-data boundaries, or an Effect program for the complete engine and UI.
- Advantages and disadvantages. Schema decoding gives the library a defined boundary role and preserves simple transition functions. Using Effect throughout can add indirection to synchronous rules.
- Consequences and dependencies. Install Effect only during authorized setup. Keep configuration literal when it is compiled code. If configuration later becomes external data, decode it once. Keep formal engine contracts as plain TypeScript data. Bundled example JSON and its Schema decoder are the proposed first use under D10. T01 and T06 must follow installed-version guidance.
- Recommendation. Effect at external-data boundaries.
- Status. APPROVED.
- Approval reference. The user selected “Use Effect at external-data boundaries” in this planning turn.
- Technical reference. Effect Schema supports data decoding and inferred types. The API must match the locked version. [Effect Schema documentation](https://effect.website/docs/v3/schema/introduction)

## D06 - Finite identifiers

- Question. Which finite ID set should the demo accept?
- Options. The audited a–e set, or another explicitly enumerated finite set.
- Advantages and disadvantages. a–e matches the examples and yields 12 formal states. Another set can fit course needs but changes fixtures, displayed alphabets, and state count.
- Consequences and dependencies. Blocks final config, named-operation parsing, diagram enumeration, and alphabet coverage expectations. A changed set requires approved fixture mapping under the policy in VERIFICATION.md.
- Recommendation. ID = {a,b,c,d,e}.
- Status. APPROVED.
- Approval reference. On 25 November 2026, the user approved the recommended ID = {a,b,c,d,e} ("Finalize everything and push to the dev branch").

## D07 - Editor grammar

- Question. Is source §4 the exact editor grammar?
- Options. Case-sensitive commands, one per physical line, or a more permissive grammar with explicitly listed additions.
- Advantages and disadvantages. The strict grammar is small and matches P01–P08. Additional syntax needs approved expectations and help text.
- Consequences and dependencies. Blocks tokenizer acceptance, parser fixtures, and editor help. The baseline allows surrounding spaces/tabs, blank lines, LF/CRLF, and a final line without a newline. Semicolons and lowercase commands produce input errors. Any departure requires approved revised expectations while preserving the source corpus.
- Recommendation. Adopt source §4 as written.
- Status. APPROVED.
- Approval reference. On 25 November 2026, the user approved adopting audited source §4 as written ("Finalize everything and push to the dev branch").

## D08 - Application limits

- Question. What limits protect the traced browser demo?
- Options. Approve a fixed demo cap now, or approve one after measuring snapshot memory and navigation.
- Advantages and disadvantages. A fixed cap is predictable. Measurement provides evidence for the selected number. Both require explicit limit handling and boundary tests.
- Consequences and dependencies. Blocks final limit configuration and release tests. The theoretical stack remains unbounded. A defensive limit produces an application-limit message. It cannot produce a DPDA rejection.
- Recommendation. Measure 100-statement use and larger inputs, then approve a documented cap before release.
- Status. APPROVED (measure-first policy; final numeric cap pending measurement).
- Approval reference. On 25 November 2026, the user approved measuring 100-statement runs first and locking a documented cap before T07 limit enforcement and release, using 1,000 statements and 1,000 stack entries as the provisional starting baseline ("Finalize everything and push to the dev branch").

## D09 - Governing academic proposal

- Question. Which proposal version governs academic conformance?
- Options. Ratify audited Studio behavior, or approve an amendment after comparison with the course proposal.
- Advantages and disadvantages. The audited behavior has explicit tests. The available 17-page PDF contains conflicting objectives and rules. Its approval status is unverified.
- Consequences and dependencies. Studio currently plans R2b/G04, one TypeScript engine, and full-sequence validation. The 17-page PDF allows SAVE(a) on Z₀ and names Python and whole-log/streaming deliverables. Playback does not establish a streaming API. Faculty conformance claims require reconciliation. Preserve the audited file.
- Recommendation. Obtain the exact governing course version and record the instructor/team resolution.
- Status. APPROVED for Studio implementation direction; PENDING for academic conformance (explicit blocker retained).
- Approval reference. The user chose “Website in TypeScript” and later reaffirmed alignment with audited v1.0.1. That choice superseded the earlier request to include PDF objectives. On 25 November 2026, the user ratified keeping audited v1.0.1 TypeScript rules for implementation while retaining the academic-conformance blocker until instructor review of the 17-page proposal PDF before final grading.
- Comparison reference. The local comparison used /Users/macbook/Downloads/[Automata] Proposal Paper 1.pdf, pp. 5, 10, 13–15. The baseline cites a different seven-page file. The local path is provenance, not a repository dependency.

## D10 - Source layout and task contracts

- Question. Should the proposed file contracts and task breakdown be used for implementation?
- Options. Approve docs/MODULES.md and docs/PLAN.md, or revise their boundaries first.
- Advantages and disadvantages. Defined file ownership supports parallel work and human navigation. Too many small helpers would increase reading cost.
- Consequences and dependencies. Gates implementation dispatch and shared contract creation. The current documents are concrete proposals. The directory tree and human-only `<FOLDER_NAME_UPPERCASE>.md` guides are scaffolded under D12, while all application, test, and configuration files remain uncreated.
- Recommendation. Approve after reviewing the engine boundary and task size. Merge adjacent helpers if they cannot justify an independent responsibility.
- Status. APPROVED.
- Approval reference. On 25 November 2026, the user approved docs/MODULES.md and docs/PLAN.md file contracts and task ownership as written ("Finalize everything and push to the dev branch").

## D11 - Setup, ownership, and delivery

- Question. Which package manager, runtime version, human owners, and delivery target should be used?
- Options. npm with one lockfile and a local static demo, or an explicitly selected alternative and hosting target. Assign named groupmates or confirm the source's proposed split.
- Advantages and disadvantages. npm follows source examples. Alternatives can fit team tools but change commands. A local static demo supports the classroom requirement. Hosted publication needs a separate target and authorization.
- Consequences and dependencies. T01 requires the package manager and a compatible runtime major. Source §11 suggests engine owners and leaves UI/release roles open. Current deadlines and teammate availability remain unverified. Git initialization and remote operations need the applicable authorization.
- Recommendation. Use npm, pin a supported Node major at setup, and confirm one human owner per workstream. Keep the local demo as the required fallback.
- Status. APPROVED for P1 toolchain and delivery; teammate name-to-role mapping pending confirmation.
- Approval reference. On 25 November 2026, the user approved npm with one package-lock.json, pinning Node 26 in .nvmrc (verified locally at Node v26.0.0 and npm 11.12.1; verify Vite, Vitest, and Playwright compatibility in T01 or switch to a shared LTS major if required), and a local static classroom demo (npm run build and npm run preview) alongside the existing GitHub dev/main PR workflow ("Finalize everything and push to the dev branch"). Role slots Dev A–Dev D in FOR-DEVS.md govern tasks; exact person-to-letter mapping across Castillo, Carag, Garcia, and Tanting remains to be confirmed by teammates and does not block T01.

## D12 - Folder scaffold and per-folder documentation rule

- Question. Should the codebase directory tree be scaffolded now with a mandatory ASD-STE100 `<FOLDER_NAME_UPPERCASE>.md` human guide in every folder, and should AI agents strictly ignore those files by default?
- Options. Scaffold all codebase folders with human-only `<FOLDER_NAME_UPPERCASE>.md` guides enforced under an AI-ignore rule, or keep `README.md` guides loaded during ordinary AI coding.
- Advantages and disadvantages. Naming each folder guide after its folder in uppercase letters (`TXGUARD.md`, `brain/BRAIN.md`, `docs/DOCS.md`, `src/SRC.md`, and peers) and enforcing an AI-ignore rule in `AGENTS.md` keeps human onboarding readable without spending extra AI context tokens. It preserves `docs/README.md` as the central documentation index. Updates to uppercase guides occur only when explicitly instructed or during an authorized documentation sync.
- Consequences and dependencies. Creates the 21-folder directory structure with `<FOLDER_NAME_UPPERCASE>.md` guides and zero code files. Adds the strict folder-guide and AI-ignore rules to `AGENTS.md`, `docs/MODULES.md`, `docs/WORKFLOW.md`, `docs/PLAN.md`, and `docs/VERIFICATION.md`. Does not authorize code implementation, package installation, or `.github/` creation.
- Recommendation. Scaffold all 21 project folders with uppercase `<FOLDER_NAME_UPPERCASE>.md` human guides and strictly ignore them in AI agent workflows unless explicitly instructed.
- Status. APPROVED.
- Approval reference. On 23 November 2026, the user approved scaffolding and ASD-STE100 folder guides with no code implementation, then instructed renaming folder guides to uppercase folder names and adding a strict rule for AI agents to ignore them unless explicitly instructed to read them.

## D13 - Developer delegation guide and cross-developer dependency rule

- Question. How should tasks be delegated across 4 developers with equal difficulty and overlapping dependencies, and how should cross-developer task blockers be enforced?
- Options. Create a standalone `FOR-DEVS.md` delegation and dependency guide with strict AI warning rules in `AGENTS.md`, or inline developer assignments into `docs/PLAN.md`.
- Trade-off. A short owner table gives each developer one place to check handoffs. Keep detailed acceptance criteria in PLAN.md.
- Dependencies. D11 assigns names. A missing prerequisite blocks only the action that needs it.
- Recommendation. Keep one owner per shared file. Check integration with the real engine and fixtures.
- Status. APPROVED.
- Approval reference. On 23 November 2026, the user requested explicit task dependency sections, overlapping-dependency equal-difficulty assignments across 4 developers, a separate `FOR-DEVS.md` delegation file, tagged dependencies and independent tasks, and a strict rule requiring AI agents to warn a developer before continuing a task blocked by another developer's incomplete task.
- Revision approval. The user requested “Proceed with those changes” after the delegation review. This revises task sequencing and the dependency warning. D06 through D11 and P1 authorization remain pending.
- Branch workflow approval. On 23 November 2026, the user approved task branches from `dev`, reviewed PRs to `dev`, and a release PR to `main` after verification. See FOR-DEVS.md.
