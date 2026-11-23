# TxGuard Studio — Source of Truth

**Product requirements · Formal specification · Software architecture · Implementation plan · Quality gates**

| Document field | Value |
|---|---|
| Project | **TxGuard Studio: Interactive DPDA Transaction & Savepoint Validator** |
| Academic basis | *TxGuard: A Deterministic Pushdown Automaton for Transaction and Savepoint Integrity Validation* (Proposal 1, September 19, 2026) |
| Course | COSC 302 — Automata and Language Theory, PUP Manila, A.Y. 2026–2027 |
| Project team | Beatrice R. Carag; Joemarc Jr. D. Castillo; Lawrenz Matthew Garcia; Ali L. Tanting |
| Document version | **1.0.1** |
| Status | **Proposed implementation baseline — team approval required** |
| Prepared | November 16, 2026; last reviewed November 18, 2026 |
| Intended readers | Developers, testers, project lead, course evaluator |
| Suggested repository file | `docs/SOURCE_OF_TRUTH.md` |

> **Read this first:** TxGuard Studio is a *visual, pre-execution validator for an abstract transaction-control language*. It is **not** a SQL parser, SQL executor, database transaction manager, or guarantee of real-world database integrity. The theoretical automaton and its exact behavior take precedence over interface polish and convenience features.

---

## Table of contents

1. [Purpose, authority, and decisions](#1-purpose-authority-and-decisions)
2. [Product definition and scope](#2-product-definition-and-scope)
3. [Non-negotiable formal specification](#3-non-negotiable-formal-specification)
4. [Canonical input language](#4-canonical-input-language)
5. [System architecture](#5-system-architecture)
6. [Core engine design and interfaces](#6-core-engine-design-and-interfaces)
7. [UI/UX specification](#7-uiux-specification)
8. [Repository, development environment, and dependencies](#8-repository-development-environment-and-dependencies)
9. [Implementation roadmap and work breakdown](#9-implementation-roadmap-and-work-breakdown)
10. [Automated test strategy and reference cases](#10-automated-test-strategy-and-reference-cases)
11. [Team ownership and collaboration](#11-team-ownership-and-collaboration)
12. [Quality, accessibility, security, and performance](#12-quality-accessibility-security-and-performance)
13. [Acceptance criteria and definition of done](#13-acceptance-criteria-and-definition-of-done)
14. [Risks, assumptions, and decision log](#14-risks-assumptions-and-decision-log)
15. [Demonstration and handoff checklist](#15-demonstration-and-handoff-checklist)
16. [Immediate next steps](#16-immediate-next-steps)
17. [Source traceability](#17-source-traceability)

---

## 1. Purpose, authority, and decisions

### 1.1 Why this document exists

This file is the team's **single implementation reference** for what to build, what *not* to build, how the parts interact, which behaviors are correct, and what must be proven before submission. It should live in the repository, be reviewed in pull requests, and be updated when decisions change.

Its objectives are to:

- Translate the **original DPDA proposal** and any documented faculty-approved amendments into testable, code-level requirements.
- Prevent inconsistent interpretations of `ROLLBACK`, `RELEASE`, `COMMIT`, and nested `BEGIN`.
- Define a modest web application that is demonstrable within the course schedule.
- Keep the validation engine **separate from the React interface**.
- Provide explicit owner assignments, dependencies, test fixtures, and delivery gates.

### 1.2 Authority hierarchy

When requirements conflict, resolve them in this order:

1. **Original TxGuard proposal and any confirmed faculty-approved revisions** — authority for the formal language, transition rules, objectives, scope, and limitations. Do not assume the uploaded proposal has been formally approved solely because it was submitted.
2. **Approved amendments/ADRs** in `docs/adr/` — decisions explicitly reconciled with the proposal and, when necessary, approved by the instructor.
3. **This source-of-truth document** — engineering implementation and delivery details.
4. **Automated tests and code** — must conform to the above, not redefine them.
5. **UI copy and visual mockups** — presentation only; never redefine semantic rules.

If an edge case is not explicit in the proposal, document the proposed interpretation as an **implementation decision** and seek team agreement. Do not silently claim it is an original formal requirement.

### 1.3 Decision categories

Throughout this document:

- **[PROPOSAL]** means directly specified by the source PDF.
- **[IMPLEMENTATION DECISION]** means a concrete choice made to implement or present the proposal.
- **[OPTIONAL]** means outside the required first release and safe to defer.

### 1.4 One-sentence product pitch

**TxGuard Studio lets students type abstract transaction-control statements, validate them using a deterministic pushdown automaton, and step through every state transition and stack mutation to see why a sequence is accepted or rejected.**

---

## 2. Product definition and scope

### 2.1 Users and use cases

| User | Need | Expected workflow |
|---|---|---|
| Student / presenter | Demonstrate pushdown-automaton behavior | Open a sample → step through transitions → explain stack and final state |
| Instructor / evaluator | Verify that formal rules are correctly implemented | Enter edge cases → inspect rule IDs and trace → compare with proposal |
| Developer / tester | Debug an implementation change | Run fixture → inspect deterministic trace → compare expected state and stack |
| Curious learner | Understand transaction nesting and savepoints | Edit example → observe rejection reason → correct the sequence |

### 2.2 MVP: must ship

1. Input editor for the five abstract statement types.
2. Deterministic tokenizer for the supported notation.
3. Pure TypeScript DPDA engine implementing **R1–R14**.
4. Frame-stack representation with `Z₀`, `B`, and `S(x)`.
5. A trace for **input-consuming and epsilon transitions**.
6. Acceptance/rejection result with statement line, rule, reason, and final stack.
7. Step-forward/back and reset using trace snapshots.
8. A clear visual stack and a state-transition diagram.
9. Curated accepted/rejected test examples.
10. Unit tests, integration tests, a small E2E suite, and a reproducible build.

### 2.3 Explicitly out of scope for MVP

- Real SQL parsing (including `SAVEPOINT name` or `ROLLBACK TO SAVEPOINT name`).
- Real database execution or transactions against PostgreSQL/MySQL/SQLite.
- Database schema migration, query evaluation, or persistence guarantees.
- ORM annotation analysis or static analysis of application source code.
- User accounts, organization workspaces, cloud storage, collaborative editing.
- A backend API, server database, or remote AI service.
- A general-purpose PDA designer or a SQL IDE.

### 2.4 Deferred enhancements

- Downloadable JSON/CSV traces and shareable read-only example links.
- More sophisticated teaching overlays, keyboard shortcuts, autoplay speeds.
- Browser-local autosave of input text (not required for correctness).
- A **separately labeled** real-DB comparison sandbox, only after the theoretical tool is complete; its semantics must never be presented as identical to TxGuard's custom rules.

### 2.5 Product success criteria

The project succeeds when an evaluator can use it to establish **which rule fired, what stack changed, why a statement is invalid, and whether the complete sequence reaches `q₀`**, including accepted prefixes with open scopes.

---

## 3. Non-negotiable formal specification

This section is normative. Implement it **exactly**, not approximately.

### 3.1 The septuple [PROPOSAL]

`M = (Q, Σ, Γ, δ, q₀, Z₀, F)` where `ID` is a **predefined finite set** of legal savepoint identifiers.

| Component | Definition |
|---|---|
| `Q` | `{q₀, qreject} ∪ {qRB(x), qRL(x) : x ∈ ID}` |
| `Σ` | `{BEGIN, COMMIT} ∪ {SAVE(x), RELEASE(x), ROLLBACK(x) : x ∈ ID}` |
| `Γ` | `{Z₀, B} ∪ {S(x) : x ∈ ID}` |
| `δ` | Partial function `Q × (Σ ∪ {ε}) × Γ → Q × Γ*`, as specified by R1–R14 |
| Start state | `q₀` |
| Stack bottom | `Z₀`, **never popped** |
| Accepting states | `F = {q₀}` |
| State count | `|Q| = 2 + 2|ID|` |

**State meanings:**

- `q₀` — normal statement processing / accepting state.
- `qRB(x)` — epsilon-search state for rollback to named savepoint `x`.
- `qRL(x)` — epsilon-search state for release of named savepoint `x`.
- `qreject` — absorbing rejection state.

**Stack representation:** array from **bottom to top**, e.g. `[Z₀, B, S(a), S(b)]`; the rightmost element is the top.

### 3.2 Transition table [PROPOSAL + FORMAL CLARIFICATION]

`X` is any stack symbol; `S(y)` is any savepoint symbol. "None" means the stack is unchanged. A search state consumes only epsilon (`ε`) moves.

| Rule | Current state | Input | Top | Next state | Stack action / meaning |
|---|---|---|---|---|---|
| R1 | `q₀` | `BEGIN` | `X` | `q₀` | Push `B` |
| R2a | `q₀` | `SAVE(x)` | `B` or `S(y)` | `q₀` | Push `S(x)` |
| R2b | `q₀` | `SAVE(x)` | `Z₀` | `qreject` | None: no active transaction |
| R3 | `q₀` | `COMMIT` | `B` | `q₀` | Pop `B` |
| R4 | `q₀` | `COMMIT` | `S(y)` | `qreject` | None: savepoint still open |
| R5 | `q₀` | `COMMIT` | `Z₀` | `qreject` | None: no active transaction |
| R6 | `q₀` | `ROLLBACK(x)` | `X` | `qRB(x)` | None; begin epsilon search |
| R7 | `q₀` | `RELEASE(x)` | `X` | `qRL(x)` | None; begin epsilon search |
| R8 | `qRB(x)` | `ε` | `S(x)` | `q₀` | None: **retain** target savepoint |
| R9 | `qRB(x)` | `ε` | `S(y), y ≠ x` | `qRB(x)` | Pop newer savepoint |
| R10 | `qRL(x)` | `ε` | `S(x)` | `q₀` | Pop **target** savepoint |
| R11 | `qRL(x)` | `ε` | `S(y), y ≠ x` | `qRL(x)` | Pop newer savepoint |
| R12 | `qRB(x)` | `ε` | `B` or `Z₀` | `qreject` | None: target not in current scope |
| R13 | `qRL(x)` | `ε` | `B` or `Z₀` | `qreject` | None: target not in current scope |
| R14 | `qreject` | a ∈ Σ (any input symbol) | `X` | `qreject` | None: trap / absorbing rejection |

**Source-fidelity clarification:** The original proposal labels R14 input as `any`. This document spells that out as an actual input symbol `a ∈ Σ`, not `ε`, so the rejecting state remains input-consuming and DPDA-deterministic. The explanatory mapping below is also an implementation clarification rather than a verbatim quotation from the proposal.

**Formal Γ* replacement mapping (rightmost-top convention):** Under bottom-to-top stack array notation `[..., X]` where `X` is the top symbol, textbook PDA replacement `δ(q, a, X) = (p, γ)` maps to the table's operational verbs as follows: **Push `Y`** ⇔ `γ = XY` (pop `X`, push `X` then `Y`); **None** ⇔ `γ = X` (pop `X`, push `X` back); **Pop** ⇔ `γ = ε` (pop `X`, push nothing). These replacement strings use the explicitly stated **rightmost-is-top** convention; books that write the stack top on the left may write the replacement string in the opposite order.

### 3.3 Semantic invariants [PROPOSAL]

1. `BEGIN` adds a transaction boundary `B` to the stack; **nested `BEGIN` is allowed as an abstract nested scope**.
2. `SAVE(x)` requires an active transaction (in normal state its top is `B` or `S(y)`).
3. `ROLLBACK(x)` searches **downward only within the nearest transaction boundary**; pops newer savepoints but **keeps** the matching `S(x)`.
4. `RELEASE(x)` searches the same way; pops newer savepoints **and the matching** `S(x)`.
5. A search **never crosses `B`**; encountering `B` or `Z₀` first is rejection.
6. `COMMIT` is allowed **only if `B` is the top symbol**. All savepoints in the current transaction must already be released.
7. **Acceptance is by final state `q₀` after consuming all symbols**, not by an empty stack. Valid prefixes with unclosed scopes **are accepted**.
8. Rejection is **terminal**. If epsilon-search already popped symbols before a rejection, **do not restore them**.
9. The original model is abstract; its custom nested-transaction and strict-commit rules **must not be replaced by native SQL semantics**.
10. A search transition may take multiple epsilon moves for one input statement. Every one must be traceable.

### 3.4 Accepted prefix is NOT the same as a completed transaction

The interface shall distinguish:

- `ACCEPTED / CLOSED` — no rejection; final state `q₀`; stack `[Z₀]`.
- `ACCEPTED / OPEN SCOPES` — no rejection; final state `q₀`; stack contains `B` and/or `S(x)`.
- `REJECTED` — model entered `qreject`.
- `INPUT ERROR` — text did not map to the defined alphabet. This is a tokenizer/editor error, **not** a DPDA transition or proof of formal rejection.

Both accepted variants are mathematically accepted by the proposal. Do not make open scopes red or label them "invalid" merely because work is unfinished.

**Automata theory justification (Prefix-Closure vs. Empty Stack):** A DPDA using acceptance by empty stack `N(M)` can recognize only **prefix-free** languages. TxGuard's language is not prefix-free: the accepted word `BEGIN; COMMIT` is a proper prefix of the also-accepted `BEGIN; COMMIT; BEGIN; COMMIT`. Therefore empty-stack acceptance is unsuitable for the specified language. Acceptance by final state `F = {q₀}` supports sequential transactions and accepted unfinished scopes. **Final-state acceptance alone does not imply prefix-closure for arbitrary DPDAs**; TxGuard's language is prefix-closed because, after each successfully consumed abstract input symbol and all forced ε-search steps, the automaton is back in accepting state `q₀`. The post-run reporter distinguishes `ACCEPTED / CLOSED` (`stack == [Z₀]`) from `ACCEPTED / OPEN SCOPES` (`stack.length > 1`).

### 3.5 Subtleties that must not be 'corrected' [PROPOSAL]

- **Real SQL may allow committing with savepoints**; TxGuard intentionally rejects that case.
- Real DB engines typically handle nested transactions differently; TxGuard intentionally allows abstract nested `BEGIN` boundaries.
- **No automatic rollback** happens after rejection; it is a *structural validator*, not a transaction executor.
- The formal model has a finite `ID`, even though the **stack depth** is unbounded in the theoretical definition.

### 3.6 Derived implementation interpretations [IMPLEMENTATION DECISION]

These are not extra formal rules; they make the written model executable and visible:

- **Duplicate names:** If `S(a)` appears twice within one scope, search from top reaches the **nearest** one first; that is the match. This follows the deterministic R8–R11 top-down behavior. Add a dedicated test.
- **No match:** Popping intervening savepoints before reaching `B` and then rejecting **preserves the already-mutated stack** as stated by the proposal.
- **Trap visualization and result-preserving early halting:** Formally, R14 consumes any remaining input symbol `a ∈ Σ` in `qreject` while staying in `qreject`, without changing the stack. The overall transition function remains **partial**; R14 does not make the entire DPDA total. Because `qreject` is an inescapable nonaccepting state (`F = {q₀}`), the simulator halts playback upon the first transition into `qreject`, shows R14 as the absorbing trap rule in the diagram, and never processes subsequent lines as valid. This optimization preserves the acceptance/rejection result, but not the complete transition trace of an R14-consuming run.
- **Empty sequence:** Initial `q₀` is accepting, therefore the zero-token input is accepted with stack `[Z₀]`.
- **Display state:** `qRB(a)` and `qRL(a)` are parameterized members of the finite state set, not one generic unlabeled search state.

---

## 4. Canonical input language

### 4.1 Input notation [PROPOSAL + IMPLEMENTATION DECISION]

The proposal defines **abstract statement symbols**, not SQL grammar. The editor will use one statement per nonblank line:

```text
BEGIN
SAVE(a)
SAVE(b)
ROLLBACK(a)
RELEASE(a)
COMMIT
```

Supported forms:

```ebnf
statement   = "BEGIN" | "COMMIT" | save | release | rollback ;
save        = "SAVE(", identifier, ")" ;
release     = "RELEASE(", identifier, ")" ;
rollback    = "ROLLBACK(", identifier, ")" ;
identifier  = one of the configured finite set ID ;
program     = { line, newline }, [ line ] ;
line        = { horizontal_space }, [ statement ], { horizontal_space } ;
newline     = "\n" | "\r\n" ;
horizontal_space = " " | "\t" ;
```

**MVP formatting decision:** accept leading/trailing whitespace on a line, but canonicalize the recognized operation for display. Do **not** introduce SQL semicolon handling or full SQL syntax unless explicitly approved. Blank lines are editor whitespace, not DPDA input symbols. The application should document that input is **not executable SQL**.

**Identifier configuration decision:** use `ID = {a, b, c, d, e}` for the initial demonstrator, centralized in `src/engine/config.ts`; list it in the interface. Changing this finite set is an explicit versioned configuration change requiring updated tests and state diagrams. The proposal requires a predefined finite set but does **not** enumerate its members.

### 4.2 Parsing / tokenization rules

1. Preserve **physical source line numbers** for diagnostics.
2. Split into physical lines; ignore only blank lines.
3. Match each trimmed line against the five canonical statement patterns using strict case-sensitive matching (uppercase keywords `BEGIN`, `COMMIT`, `SAVE`, `RELEASE`, `ROLLBACK`, and exact configured identifiers in `ID`; the default identifiers `a`–`e` are lowercase) to reflect the formal alphabet symbols in `Σ`.
4. Check each savepoint identifier against the configured finite `ID`.
5. Produce typed `Operation` tokens with `line`, `raw`, and sequence `index`.
6. If any line is malformed or uses an out-of-set identifier, return `INPUT ERROR` and **do not run DPDA validation** on a partially parsed program.
7. Report a helpful example of the expected notation; do not implicitly translate SQL syntax.

Examples of input errors: `SAVEPOINT a`, `SAVE(z)` (when `z ∉ ID`), `COMMIT;`, `BEGIN TRANSACTION`, `begin`, `SAVE(A)`, and malformed parentheses.

### 4.3 Example snippets

**Accepted and closed:**

```text
BEGIN
SAVE(a)
SAVE(b)
ROLLBACK(a)
RELEASE(a)
COMMIT
```

**Accepted with open scopes (valid prefix):**

```text
BEGIN
SAVE(a)
```

**Rejected (open savepoint at COMMIT):**

```text
BEGIN
SAVE(a)
COMMIT
```

**Rejected (scope crossing forbidden):**

```text
BEGIN
SAVE(a)
BEGIN
ROLLBACK(a)
```

---

## 5. System architecture

### 5.1 Deployment architecture

**Architecture style:** client-only single-page application (SPA). The MVP is intentionally **backend-free** and database-free because its central operation is deterministic in-memory validation.

```mermaid
flowchart TD
    U[User / Instructor] --> UI[React + TypeScript SPA]
    UI --> E[Monaco sequence editor]
    E --> P[Tokenizer / canonical operations]
    P -->|Well-formed input| V[Pure DPDA engine]
    P -->|Input error| ERR[Input diagnostics]
    V --> T[Immutable transition trace]
    V --> R[Acceptance / rejection result]
    T --> Z[Zustand simulation controller]
    Z --> S[Stack visualizer]
    Z --> D[React Flow state diagram]
    Z --> H[Transition history panel]
    R --> UI
    ERR --> UI
```

**Design constraint:** `engine/` must not import React, Zustand, Monaco, React Flow, DOM APIs, or networking APIs.

### 5.2 Logical layers

| Layer | Responsibility | Depends on | Must NOT do |
|---|---|---|---|
| Editor/presentation | Render input and simulation | App/store interfaces | Decide formal validity |
| Tokenizer | Convert lines into abstract symbols | Finite ID configuration | Execute SQL, edit stack |
| DPDA engine | Apply exactly R1–R14 | Pure types, stack operations | Access UI, browser, database |
| Trace generation | Record transitions and snapshots | Engine events | Recompute validation differently |
| Simulation controller | Play/pause/seek trace | Immutable result | Invent missing transitions |
| UI visualizations | Display events, stack, diagram | Current trace snapshot | Alter engine state |
| Tests | Assert correctness/UX | Public module APIs | Substitute for source specification |

### 5.3 Main execution sequence

```mermaid
sequenceDiagram
    actor User
    participant Editor
    participant Tokenizer
    participant DPDA
    participant Store
    participant Visuals
    User->>Editor: Enter or select sequence
    User->>Editor: Validate
    Editor->>Tokenizer: tokenize(source, ID)
    alt Invalid notation
        Tokenizer-->>Editor: INPUT ERROR + source line(s)
    else Valid notation
        Tokenizer->>DPDA: validate(operations)
        loop Each consumed symbol and each forced epsilon move
            DPDA->>DPDA: Apply exactly one formal rule
            DPDA->>DPDA: Capture immutable transition event (UI frame 0 is implicit)
        end
        DPDA-->>Store: ValidationResult (including events[])
        Store-->>Visuals: Display frame at selected index
        User->>Store: Next / Previous / Reset / Play
        Store-->>Visuals: Render chosen snapshot
    end
```

### 5.4 State of the application

Keep **two distinct kinds of state**:

1. **Engine state (pure data):** current automaton state, stack, input cursor, trace frames, formal result.
2. **Presentation state (Zustand):** editor text, loaded sample, selected trace index, playback mode/speed, panel layout, validation input/output.

A UI "Previous" action **does not reverse-execute the automaton**. It selects an earlier immutable snapshot. This matters because the proposal intentionally leaves partially unwound stacks intact after rejection.

### 5.5 No backend in the MVP

A backend adds auth, networking, deployment failure modes, and security risk with little benefit to an in-memory DPDA. Host the static app on Vercel or a comparable static host. Add an API **only** if a later independently approved requirement genuinely needs a server.

---

## 6. Core engine design and interfaces

### 6.1 Recommended module boundaries

```text
src/engine/
  config.ts           # Predefined finite ID, optional UI/demo limits
  types.ts            # Discriminated unions, result/trace contracts
  tokenizer.ts        # Text -> abstract operations or input diagnostics
  stack.ts            # Immutable push/top/pop helpers and invariants
  transitions.ts      # Exactly R1–R14, one transition at a time
  validator.ts        # Drive input consumption + forced epsilon moves
  trace.ts            # Immutable trace snapshot builder
  diagnostics.ts      # Error-code-to-human-message mapping
  index.ts            # Public API; no UI dependencies
```

### 6.2 Typed contracts (illustrative, not an alternative automaton)

```ts
export const SAVEPOINT_IDS = ['a', 'b', 'c', 'd', 'e'] as const;
export type SavepointId = (typeof SAVEPOINT_IDS)[number];

export type Operation =
  | { kind: 'BEGIN'; line: number; index: number; raw: string }
  | { kind: 'COMMIT'; line: number; index: number; raw: string }
  | { kind: 'SAVE' | 'ROLLBACK' | 'RELEASE'; id: SavepointId;
      line: number; index: number; raw: string };

export type StackSymbol =
  | { kind: 'BOTTOM' }       // Z₀
  | { kind: 'BOUNDARY' }     // B
  | { kind: 'SAVEPOINT'; id: SavepointId }; // S(x)

export type AutomatonState =
  | { kind: 'NORMAL' }       // q₀
  | { kind: 'ROLLBACK_SEARCH'; id: SavepointId } // qRB(x)
  | { kind: 'RELEASE_SEARCH'; id: SavepointId }  // qRL(x)
  | { kind: 'REJECT' };     // qreject

export type RuleId =
  | 'R1' | 'R2a' | 'R2b' | 'R3' | 'R4' | 'R5' | 'R6'
  | 'R7' | 'R8' | 'R9' | 'R10' | 'R11' | 'R12' | 'R13' | 'R14';

export type TransitionEvent = {
  step: number;
  rule: RuleId;
  input: Operation | null;   // null means epsilon transition
  consumedInput: boolean;
  triggeringLine: number | null;
  beforeState: AutomatonState;
  afterState: AutomatonState;
  beforeStack: readonly StackSymbol[];
  afterStack: readonly StackSymbol[];
  explanationCode: string;
};

export type ValidationResult = {
  status: 'ACCEPTED' | 'REJECTED';
  closure: 'CLOSED' | 'OPEN_SCOPES' | null;
  finalState: AutomatonState;
  finalStack: readonly StackSymbol[];
  processedInputCount: number;
  events: readonly TransitionEvent[];
  rejection: null | { rule: RuleId; line: number; code: string };
};

export type ParseOutcome =
  | { ok: true; operations: readonly Operation[] }
  | { ok: false; diagnostics: readonly {
      line: number; code: string; message: string;
    }[] };
```

**Notes:**

- `INPUT ERROR` belongs to `ParseOutcome`, not `ValidationResult`. Avoid creating fake rejection rules for malformed input.
- **Indexing and source attribution:** `Operation.index` is zero-based among nonblank input statements; `TransitionEvent.step` is one-based among fired transitions. `processedInputCount` is the number of input symbols actually consumed, **including the input symbol that initiated a terminal rejection**. Every input-consuming event has `input` set to its operation and `triggeringLine` set to that operation’s physical line. Every epsilon event has `input = null`, `consumedInput = false`, and `triggeringLine` set to the physical line of the initiating `ROLLBACK(x)` or `RELEASE(x)`. This ensures R12/R13 diagnostics and per-statement navigation remain attributable to the correct line. A playback input cursor can be derived by counting consumed-input events; it is not a separate mutable validator timeline.
- **Frame indexing contract:** Playback frame `0` always represents the initial configuration `(state = q₀, stack = [Z₀])` prior to any transition firing. Playback frame `k` (`1 <= k <= events.length`) corresponds to `events[k - 1]` and renders `events[k - 1].afterState` and `events[k - 1].afterStack`. Consequently, a validation run with `N` fired transitions exposes `N + 1` seekable UI frames (`0..N`), and an empty input (`G01`, `events.length === 0`) cleanly renders Frame `0`. Events end at the first rejection in the normal validator; R14 is exercised separately through direct transition tests, not appended to the standard UI trace.

### 6.3 Core algorithm: event by event

Pseudocode (semantics must correspond to the exact rules above):

```text
validate(operations):
    state = q₀
    stack = [Z₀]
    events = []  // Frame 0 is implicit initial configuration (q₀, [Z₀])

    for operation in operations:
        assert state == q₀ (unless already rejected)
        apply the single input-consuming rule R1..R7
        append event to events (step = events.length + 1) with rule ID and immutable before/after snapshots

        while state is qRB(x) or qRL(x):
            inspect top(stack)
            apply exactly one forced ε-rule R8..R13
            append event to events (step = events.length + 1) with rule ID and immutable snapshots

            if state == qreject:
                return REJECTED (do not restore stack)

        if state == qreject:
            return REJECTED

    assert state == q₀
    if stack == [Z₀]: return ACCEPTED / CLOSED
    else: return ACCEPTED / OPEN_SCOPES
```

**Important implementation detail:** A `ROLLBACK(a)` on stack `[Z₀, B, S(a), S(b)]` yields a separate trace for `R6`, `R9`, and `R8`; do not compress these into a single opaque jump. A `RELEASE(a)` on the same stack yields `R7`, `R11`, and `R10`.

### 6.4 Determinism and epsilon processing

- Only one transition should be applicable for the current `(state, next input or ε, top)` under the specified rule partition.
- When in `qRB(x)`/`qRL(x)`, resolve **forced epsilon transitions before reading another input symbol**.
- The current target `x` is part of the current state.
- Preserve each epsilon event; the number of transitions can exceed the number of input statements.
- A missing or contradictory rule is a **developer bug**, not an excuse to improvise a semantic fallback.

### 6.5 Stack implementation

Use simple arrays of discriminated symbols, but restrict mutation to engine helpers. Prefer fresh arrays for event snapshots. Enforce:

- `Z₀` appears exactly once, at index `0`.
- `Z₀` cannot be popped.
- `B` is pushed on `BEGIN`, popped on valid `COMMIT`, and is never popped by search states.
- Searches can pop only `S(y)` symbols.
- Trace snapshot arrays cannot be mutated by subsequent transitions.

### 6.6 Rule-aligned diagnostic catalog

| Code | Rule(s) | Human-readable message |
|---|---|---|
| `NO_ACTIVE_TRANSACTION_FOR_SAVE` | R2b | `SAVE(x)` requires an open transaction scope. |
| `OPEN_SAVEPOINT_BLOCKS_COMMIT` | R4 | Release savepoints in the current scope before committing. |
| `NO_ACTIVE_TRANSACTION_FOR_COMMIT` | R5 | `COMMIT` has no open transaction boundary. |
| `ROLLBACK_TARGET_NOT_IN_SCOPE` | R12 | The target savepoint was not found before the current boundary. |
| `RELEASE_TARGET_NOT_IN_SCOPE` | R13 | The target savepoint was not found before the current boundary. |
| `INVALID_STATEMENT_NOTATION` | Tokenizer | Use `BEGIN`, `COMMIT`, or `ACTION(id)` notation. |
| `UNSUPPORTED_SAVEPOINT_ID` | Tokenizer | Identifier must be one of the configured finite `ID` values. |

Each diagnostic shall include the **physical source line** and either the responsible DPDA rule or "Input notation" as the origin. For R12/R13, show the **remaining stack at rejection**, which may have been partially unwound.

### 6.7 Complexity and UI limits

The **abstract transition count** is proportional to input statements plus the number of stack symbols popped during searches. However, constructing a fresh full-stack snapshot for every transition has additional time and memory costs: with `T` recorded transitions and maximum stack depth `D`, naive immutable snapshots may require **O(T × D)** time and memory (quadratic in the input size in the worst case). Do not describe the fully traced implementation as linear-time or linear-memory. The model has theoretically unbounded stack depth; the UI may impose defensive demo limits (e.g., 1,000 statements / 1,000 stack entries) for responsiveness. Such limits must be labeled as **application limits, not language rules**.

Trace snapshots can consume more memory than bare validation; for MVP, prefer clarity over optimization. If performance becomes a problem, investigate snapshot sharing or bounded display only *without* altering formal transitions.

---

## 7. UI/UX specification

### 7.1 Screen plan

**MVP can be a single responsive workspace**, not a multi-page app.

```text
┌───────────────────────────────────────────────────────────────────────┐
│ TxGuard Studio                    Examples · Formal Rules · About      │
├────────────────────────────────┬──────────────────────────────────────┤
│ TRANSACTION EDITOR             │ STATE DIAGRAM                        │
│ BEGIN                          │ q₀ ↔ qRB(x) / qRL(x) → qreject       │
│ SAVE(a)                        │ Active rule and state highlighted    │
│ SAVE(b)                        ├──────────────────────────────────────┤
│ ROLLBACK(a)                    │ FRAME STACK                          │
│ RELEASE(a)                     │ Z₀   B   S(a)   ...                  │
│ COMMIT                         │ Current top and recent pop/push      │
│                                ├──────────────────────────────────────┤
│ [Validate] [Load example]      │ TRANSITION TRACE                     │
│                                │ # / Rule / Input or ε / Stack delta │
├────────────────────────────────┴──────────────────────────────────────┤
│ RESULT: Accepted / Rejected / Input error | Why? | Line | Rule        │
│ [Reset] [Previous] [Next transition] [Next statement] [Play/Pause]    │
└───────────────────────────────────────────────────────────────────────┘
```

### 7.2 Primary interactions

| Interaction | Expected behavior |
|---|---|
| Load example | Replaces editor source; clears old validation result |
| Edit source | Immediately invalidate and clear the active result and playback trace; never label changed editor text with a verdict from an earlier input. An optional future history feature must store an explicit copy of each run’s input alongside its trace. |
| Validate | Tokenize, then run pure validator; show first frame and result summary |
| Next transition | Advance one recorded event, **including** epsilon moves |
| Next statement | From frame `0`, seek to the end of the first statement; from within a statement’s transitions, seek to the end of that statement including epsilon moves; from a completed statement, seek to the end of the next statement. At the last frame, do nothing. Group events using their initiating operation/`triggeringLine`, not by counting one event per input symbol. |
| Previous | Select previous immutable trace frame; do not reverse engine side effects |
| Reset playback | Seek to initial snapshot; preserve editor source |
| Play/Pause | Step through recorded frames with user control |
| Select trace row | Seek to that exact recorded transition |
| Click error | Focus or highlight offending physical editor line |
| View formal rules | Show R1–R14 with accurate symbols and explanations |

### 7.3 Status language and visual semantics

- **Accepted, closed** — complete valid sequence, stack has only bottom marker.
- **Accepted, open scopes** — valid prefix; show open transaction/savepoint count as *informational*, not failure.
- **Rejected** — show terminal rejecting rule, source line, reason, and final mutated stack.
- **Input error** — show syntax/configuration issue separately from automaton verdict.
- **Not yet validated** — editing state before running; do not show a bogus green check.

Distinguish the **overall validation verdict** (which summarizes the finished run) from the **currently displayed playback frame** (which may be frame `0` or an intermediate search state). Never depict an intermediate `qRB(x)`/`qRL(x)` as a final accepting result.

Color is supplementary; status text, icons, and readable labels must carry the information even without color.

### 7.4 Diagrams and animation requirements

- Use **React Flow** for a state-diagram rendering of the proposal's states and rules.
- Show `qRB(x)`/`qRL(x)` with concrete `x` while simulating; do not hide target identifiers.
- Show every R1–R14 in an accessible rules table, even if edges are visually grouped to remain legible.
- Animate pushes and pops gently using **Motion for React**; offer reduced motion.
- Keep animation derived from trace snapshots, never from guessed stack changes.
- Ensure error explanations remain visible without a hover interaction.
- Treat Monaco as an editor; provide a separate, accessible text summary for screen-reader users.

### 7.5 Responsive behavior

Desktop: editor and visualization side-by-side. Small laptop/tablet: resizable or stacked panels. Mobile: vertically stacked editor, controls, diagram, stack, trace; no essential horizontal-only controls. MVP quality target is **usable**, not pixel-perfect mobile IDE parity.

### 7.6 Optional usability improvements

- Sample selector grouped by acceptance, rejection, nested scope, and epsilon transitions.
- "Explain this step" plain-language description grounded in the selected rule.
- Copy current stack and transition trace as text.
- Display input symbol count versus epsilon-transition count.

---

## 8. Repository, development environment, and dependencies

### 8.1 Recommended technology choices — pending team ratification [IMPLEMENTATION DECISION]

| Category | Choice | Reason |
|---|---|---|
| Language | TypeScript (strict) | Explicit formal-state contracts and typed tests |
| UI | React | Familiar component model |
| Build/dev server | Vite | Small, fast, static application |
| Styling | Tailwind CSS v4 | Consistent layout and responsive primitives |
| Components | shadcn/ui | Accessible primitives and maintainable UI building blocks |
| Input editor | Monaco Editor with a React binding | Source-style editing and diagnostics |
| Diagram | `@xyflow/react` (React Flow) | Custom states and edges, viewport controls |
| Motion | Motion for React | Trace-driven transitions |
| UI/app state | Zustand | Small playback state store |
| Unit/integration | Vitest + React Testing Library | Engine + UI tests |
| Browser E2E | Playwright | Real user-flow regression checks |
| Lint / formatting | ESLint + Prettier | Consistent reviewable code |
| CI | GitHub Actions | Automatic test/build checks |
| Hosting | Vercel (static) | Simple demo deployment |
| Backend / SQL DB | **None for MVP** | Proposal explicitly avoids execution |

**Dependency policy:** confirm compatible released versions during project initialization; commit `package-lock.json` (or one chosen lockfile) and pin the Node.js major version in the repository. Do not mix npm, pnpm, and yarn lockfiles. The table indicates recommended product choices, not guaranteed latest package versions.

### 8.2 Proposed repository layout

```text
txguard-studio/
├── docs/
│   ├── SOURCE_OF_TRUTH.md          # This document
│   ├── TEST_MATRIX.md              # Optional expanded fixtures
│   ├── USER_GUIDE.md               # Input syntax, use, limitations
│   ├── PRESENTATION_NOTES.md       # Demo and academic mapping
│   └── adr/                        # Architectural decision records
├── public/
├── src/
│   ├── app/
│   │   ├── App.tsx
│   │   └── providers.tsx
│   ├── components/
│   │   ├── editor/
│   │   ├── diagram/
│   │   ├── stack/
│   │   ├── trace/
│   │   ├── results/
│   │   └── ui/
│   ├── engine/
│   │   ├── config.ts
│   │   ├── types.ts
│   │   ├── tokenizer.ts
│   │   ├── stack.ts
│   │   ├── transitions.ts
│   │   ├── validator.ts
│   │   ├── trace.ts
│   │   ├── diagnostics.ts
│   │   └── index.ts
│   ├── features/
│   │   └── simulator/
│   ├── stores/
│   │   └── simulationStore.ts
│   ├── data/
│   │   └── examples.ts
│   ├── test/
│   │   ├── fixtures/
│   │   └── setup.ts
│   ├── styles/
│   └── main.tsx
├── e2e/
│   ├── valid-sequence.spec.ts
│   ├── rejected-sequence.spec.ts
│   └── playback.spec.ts
├── .github/workflows/ci.yml
├── README.md
├── .nvmrc
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
└── playwright.config.ts
```

### 8.3 Initialization steps

Assuming npm is the team's package manager:

```bash
npm create vite@latest txguard-studio -- --template react-ts
cd txguard-studio
npm install
# Install UI/editor/diagram/store packages using their current documented setup.
# Initialize Tailwind and shadcn/ui using their supported Vite setup.
# Add Vitest, Testing Library, Playwright, ESLint, Prettier.
# Commit the chosen lockfile before parallel feature development.
```

**Why commands are not fully hard-coded:** Tailwind, shadcn/ui, and editor bindings may update their installation commands. Use the actual version-compatible official setup for the locked versions; record the final reproducible commands in `README.md`.

### 8.4 Script contract

The team should standardize these package scripts (names are the contract; underlying commands are configured during setup):

```text
npm run dev           # Start local Vite server
npm run build         # Type-check + production build
npm run preview       # Preview production build
npm run lint          # ESLint
npm run format:check  # Prettier check
npm run test          # Vitest
npm run test:coverage # Vitest coverage
npm run test:e2e      # Playwright
```

### 8.5 Rules for changing the architecture

- Any change affecting formal transition behavior **requires an ADR and test update**.
- Any change adding a backend must justify why pure client-side execution is insufficient.
- Any changed finite identifier set must update the engine, diagrams, examples, and tests.
- No UI library may be imported into `src/engine/`.
- No dependency is required merely for novelty; choose the smallest stable implementation that meets the acceptance criteria.

---

## 9. Implementation roadmap and work breakdown

The milestones below are **engineering recommendations**, while the source proposal's dates and assigned members are reproduced separately in Section 11. This document **does not assume any phase is already complete** as of November 16.

### 9.1 Dependency chain

```mermaid
flowchart LR
    A[Foundation + repo rules] --> B[Token types + tokenizer]
    B --> C[Stack + transitions R1-R14]
    C --> D[Validator + trace + diagnostics]
    D --> E[Golden tests]
    D --> F[Editor + result UI]
    D --> G[Stack + DPDA visualization]
    E --> H[Integration + E2E]
    F --> H
    G --> H
    H --> I[Accessibility + docs + demo + release]
```

### 9.2 Phase 0 — Alignment and foundation

**Goal:** Establish one project contract before parallel coding.

- [ ] Review proposal pages 2–5 together; confirm exact transitions and acceptance conditions.
- [ ] Approve this document or record disagreements as ADRs.
- [ ] Confirm `ID = {a,b,c,d,e}` or explicitly replace it with another finite set.
- [ ] Initialize React/Vite/TypeScript repository.
- [ ] Configure TypeScript strict mode, ESLint, Prettier, Vitest, Testing Library, and Playwright.
- [ ] Configure CI with build, lint, and unit tests.
- [ ] Create branch rules, PR template, and issue tracker.
- [ ] Add source PDF in a licensed/appropriate team-accessible location; link to it from `README.md`.

**Exit gate:** clean install and build; teammates can reproduce environment; accepted version of this spec committed.

### 9.3 Phase 1 — Formal engine primitives

**Goal:** Implement typed inputs, state, and stack independent of UI.

- [ ] Create the finite ID configuration and all TypeScript discriminated unions.
- [ ] Implement line-number-preserving tokenizer with explicit errors.
- [ ] Implement immutable stack helpers and bottom-marker assertions.
- [ ] Implement one-transition-at-a-time functions for R1–R14.
- [ ] Preserve `qRB(x)` and `qRL(x)` as concrete states for each legal identifier.
- [ ] Expose trace events with before/after state, stack, rule, input/epsilon.
- [ ] Unit-test each individual formal rule.

**Exit gate:** transition tests pass and reviewer can map each rule to a precise implementation and test.

### 9.4 Phase 2 — Validator and result reporter

**Goal:** Build the end-to-end pure model.

- [ ] Implement `validate()` that consumes input only in `q₀`.
- [ ] Exhaust mandatory epsilon moves before reading the next input.
- [ ] Return terminal rejection with unchanged/restored behavior **not** applied.
- [ ] Correctly distinguish `ACCEPTED/CLOSED` and `ACCEPTED/OPEN_SCOPES`.
- [ ] Provide exact source line for all rejected statement histories.
- [ ] Implement all diagnostic codes from Section 6.6.
- [ ] Add golden trace tests for rollback, release, and nested-boundary rejection.

**Exit gate:** model behaves correctly from input through final result with no UI.

### 9.5 Phase 3 — Editor and base result UX

**Goal:** Make engine usable by a student or evaluator.

- [ ] Add Monaco editor with the canonical abstract notation.
- [ ] Provide syntax examples and supported identifiers.
- [ ] Add Validate and Load Example actions.
- [ ] Render parse errors distinct from formal rejection.
- [ ] Show accepted closed/open-scope status and rejected error details.
- [ ] Mark prior result stale after edits.
- [ ] Add readable source line links/focus behavior for diagnostics.

**Exit gate:** an evaluator can input and classify core fixtures without console access.

### 9.6 Phase 4 — DPDA and stack visualization

**Goal:** Make every formal transition observable.

- [ ] Render state diagram using React Flow and accurately grouped R1–R14 links.
- [ ] Highlight active state and selected transition rule.
- [ ] Render stack bottom-to-top with visible top marker.
- [ ] Animate push/pop only from trace deltas.
- [ ] Provide Next Transition, Next Statement, Previous, Reset, and trace-row seek.
- [ ] Show intermediate epsilon steps and partial unwinds before terminal rejection.
- [ ] Provide a reduced-motion path and text-only explanations.

**Exit gate:** a presenter can narrate a nontrivial rollback/release path rule by rule.

### 9.7 Phase 5 — Integration, edge cases, release

**Goal:** Prove correctness and reliability, not just appearance.

- [ ] Run full reference test matrix below.
- [ ] Verify diagram highlights correlate exactly with event `rule` IDs.
- [ ] Test malformed input, duplicate names, nested boundaries, and accepted prefixes.
- [ ] Run E2E tests on desktop and one narrow viewport.
- [ ] Fix keyboard and focus problems.
- [ ] Review stack mutations with another engineer who did not author the engine.
- [ ] Prepare presentation script and short recorded demo if required.
- [ ] Verify production build and deploy static preview.
- [ ] Tag release `v1.0.0` after required checks pass.

**Exit gate:** Section 13 is complete and the faculty-facing demo is reproducible.

### 9.8 Suggested tracked issues

| Issue | Description | Depends on | Priority |
|---|---|---|---|
| TXG-001 | Repo bootstrap + CI + team docs | — | P0 |
| TXG-002 | Formal types and finite `ID` | 001 | P0 |
| TXG-003 | Line-oriented tokenizer and diagnostics | 002 | P0 |
| TXG-004 | Stack primitives and invariants | 002 | P0 |
| TXG-005 | R1–R14 transition evaluator | 004 | P0 |
| TXG-006 | Validator with epsilon closure and traces | 003, 005 | P0 |
| TXG-007 | Exhaustive formal rule tests | 005, 006 | P0 |
| TXG-008 | Editor + sample selector | 003 | P1 |
| TXG-009 | Acceptance / rejection result panel | 006 | P1 |
| TXG-010 | Frame stack visualization | 006 | P1 |
| TXG-011 | React Flow state diagram | 006 | P1 |
| TXG-012 | Trace navigation / playback store | 006 | P1 |
| TXG-013 | UI integration + E2E tests | 008–012 | P1 |
| TXG-014 | Accessibility, performance, polish | 013 | P1 |
| TXG-015 | Documentation, demo, deployment | 007, 013 | P1 |
| TXG-016 | SQL comparison sandbox exploration | 015 | P3 / NOT MVP |

---

## 10. Automated test strategy and reference cases

### 10.1 Testing pyramid

**Highest priority: mathematical/engine correctness.** Visual polish must never conceal a failing rule.

| Level | Test target | Tool | Gate |
|---|---|---|---|
| Unit | Tokenizer, stack helpers, each rule, final-state logic | Vitest | Required |
| Engine integration | Multi-statement inputs, full epsilon traces, diagnostics | Vitest | Required |
| UI integration | Editor → validate → result, seek controls | Testing Library | Required |
| End to end | Load example, validate, step, inspect rejection | Playwright | Required |
| Manual / visual | Diagram readability, motion, responsive behavior | Browser review | Required |

### 10.2 Canonical golden test matrix

In the tables below, `Z` abbreviates `Z₀` **only to shorten table cells**; expected stack arrays in code must use the actual symbol type. All stack lists are bottom → top.

| ID | Input sequence (`;` = newline in this table only) | Expected | Final stack / critical observation |
|---|---|---|---|
| G01 | *(empty)* | Accepted, closed | `[Z]` |
| G02 | `BEGIN` | Accepted, open scopes | `[Z,B]` |
| G03 | `COMMIT` | Rejected | R5; `[Z]` |
| G04 | `SAVE(a)` | Rejected | R2b; `[Z]` |
| G05 | `BEGIN; COMMIT` | Accepted, closed | `[Z]` |
| G06 | `BEGIN; SAVE(a); COMMIT` | Rejected | R4; `[Z,B,S(a)]` |
| G07 | `BEGIN; SAVE(a); RELEASE(a); COMMIT` | Accepted, closed | R7→R10; `[Z]` |
| G08 | `BEGIN; SAVE(a); SAVE(b); ROLLBACK(a); RELEASE(a); COMMIT` | Accepted, closed | R6→R9→R8 then R7→R10; `[Z]` |
| G09 | `BEGIN; SAVE(a); SAVE(b); RELEASE(a); COMMIT` | Accepted, closed | R7→R11→R10; `[Z]` |
| G10 | `BEGIN; SAVE(a); ROLLBACK(a); COMMIT` | Rejected | R8 retains `S(a)`; then R4 |
| G11 | `BEGIN; SAVE(a); ROLLBACK(b)` | Rejected | R6→R9→R12; **partial pop persists**, `[Z,B]` |
| G12 | `BEGIN; SAVE(a); BEGIN; SAVE(b); ROLLBACK(a)` | Rejected | R6→R9→R12 at nested `B`; `[Z,B,S(a),B]` |
| G13 | `BEGIN; BEGIN; COMMIT; COMMIT` | Accepted, closed | Nested abstract boundaries valid |
| G14 | `BEGIN; SAVE(a); SAVE(a); RELEASE(a)` | Accepted, open scopes | Removes closest `S(a)` only; `[Z,B,S(a)]` |
| G15 | `BEGIN; SAVE(a)` | Accepted, open scopes | `[Z,B,S(a)]` |
| G16 | `BEGIN; RELEASE(a)` | Rejected | R7→R13; `[Z,B]` |
| G17 | `ROLLBACK(a)` | Rejected | R6→R12 at `Z`; `[Z]` |
| G18 | `BEGIN; SAVE(a); BEGIN; COMMIT` | Accepted, open scopes | Inner scope closes; outer `S(a)` remains |
| G19 | `BEGIN; SAVE(a); BEGIN; RELEASE(a)` | Rejected | R7→R13 at inner `B`; outer `S(a)` inaccessible |
| G20 | `BEGIN; SAVE(a); RELEASE(a); RELEASE(a)` | Rejected | Second release R7→R13 |
| G21 | `BEGIN; SAVE(a); SAVE(a); ROLLBACK(a)` | Accepted, open scopes | R6→R8 matches nearest S(a) immediately; retains both: `[Z,B,S(a),S(a)]` |

**Parse-only tests (not DPDA rejections):**

| ID | Input | Expected |
|---|---|---|
| P01 | `SAVEPOINT a` | Input error: invalid notation |
| P02 | `SAVE(z)` when `z` not in ID | Input error: unsupported identifier |
| P03 | `COMMIT;` | Input error: not canonical notation |
| P04 | `SAVE()` | Input error: missing identifier |
| P05 | ` BEGIN ` | Parsed as BEGIN, physical line retained |
| P06 | Multiple blank lines and `BEGIN` on line 4 | One token with source line `4` |
| P07 | `BEGIN` followed by malformed line | Input error; no partial validation result |
| P08 | `begin` or `SAVE(A)` | Input error: strict case-sensitive notation required |

**P08 fixture clarification:** Execute `begin` and `SAVE(A)` as **two separate inputs** under fixture P08 (for example, parameterized cases). The literal combined phrase `begin or SAVE(A)` is not the input to test; it could fail for reasons other than case sensitivity.

### 10.3 Rule coverage checklist

- [ ] Each of R1, R2a, R2b, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13 exercised directly. The R1–R14 numbering names **15 labeled transition cases** because R2 has distinct R2a and R2b cases.
- [ ] R14 behavior verified as absorbing **if explicitly stepped programmatically**: for every input symbol in `Σ` and every stack-top symbol in `Γ`, the state stays `qreject`, the stack does not change, and no epsilon move is enabled. The UI terminates normal validation on first rejection.
- [ ] Epsilon moves are separate trace events with `consumedInput = false`.
- [ ] Source token-consuming rules have `consumedInput = true`.
- [ ] No input is consumed while in a search state.
- [ ] Search never pops `B` or `Z₀`.
- [ ] Rejection never restores discarded savepoints.
- [ ] Valid prefix acceptance does not require `[Z₀]`.
- [ ] Duplicate identifiers resolve to the nearest matching top entry.
- [ ] Trace snapshots never mutate after creation.

### 10.4 Invariant / property testing

For all generated *well-formed* sequences over a small finite `ID`:

1. Every trace rule is one of R1–R14 and matches the stated precondition.
2. `Z₀` remains the first symbol of every snapshot.
3. Stack symbols are only `Z₀`, `B`, or `S(x)` where `x ∈ ID`.
4. Search states perform only epsilon transitions until returning to `q₀` or `qreject`.
5. Once rejected, the validator cannot later return `ACCEPTED`.
6. The same operations produce an identical ordered trace and result (determinism).
7. Each accepted sequence ends in `q₀` after consuming all input symbols, independent of residual stack size.
8. For every formal state/stack-top pair, epsilon and input-consuming transitions never compete; where an epsilon transition exists, no input-consuming transition exists.
9. Each recorded event has a contiguous one-based `step`, and epsilon events preserve the input cursor and triggering source line.

Property-based testing is optional; hand-crafted golden fixtures plus deterministic randomized test generation are sufficient for the MVP, provided the source rules are covered.

### 10.5 Coverage and review thresholds [IMPLEMENTATION DECISION]

- Target **100% rule coverage** for all defined transition rules (including direct R14 test).
- Target **at least 95% branch coverage** for `src/engine/`; if unattained, explain excluded branches in a PR.
- Require **zero failing tests** and **zero TypeScript type errors** before release.
- Review changed rules against the proposal, not only snapshots.
- Never update a failing golden expectation just to make the CI green without written semantic justification.

---

## 11. Team ownership and collaboration

### 11.1 Original proposal calendar [PROPOSAL]

The following is an **exact milestone/owner summary** from page 6 of the source proposal; it is a planned schedule, **not evidence that a task has already been completed**.

| Original phase | Dates (2026) | Members named in proposal |
|---|---|---|
| Proposal submission | Nov 2–Nov 4 | All |
| Frame stack and state controller | Nov 5–Nov 15 | Castillo, Garcia |
| `validate()` and result reporter | Nov 16–Nov 22 | Carag, Tanting |
| Build and automate test cases | Nov 23–Nov 29 | Castillo, Tanting |
| Debug edge cases and finish documentation | Nov 26–Dec 2 | Carag, Garcia |

### 11.2 Suggested practical split [IMPLEMENTATION DECISION]

This split fits the original proposal's assignments while making ownership explicit; **confirm with all teammates**.

| Workstream | Proposed lead(s) | Primary deliverables | Required reviewers |
|---|---|---|---|
| Automaton state + stack + transition functions | Castillo + Garcia | `types.ts`, `stack.ts`, `transitions.ts` | Carag or Tanting |
| Tokenizer + validator + diagnostics | Carag + Tanting | `tokenizer.ts`, `validator.ts`, `diagnostics.ts` | Castillo or Garcia |
| Unit fixtures + CI/test automation | Castillo + Tanting | Golden fixtures, Vitest/Playwright, CI | One non-author |
| Edge cases + documentation | Carag + Garcia | ADRs, rule audits, user guide, demo | One non-author |
| UI components + diagrams | **Assign at team kickoff** | Editor, stack, diagram, playback | Engine owner + UX reviewer |
| Release coordinator | **Assign at team kickoff** | PR hygiene, integration, deployed preview | All |

**Avoid two teammates editing `transitions.ts` independently** without pairing or an explicit division of rules. Similarly, define the trace contract before parallel work on diagram and playback UI.

### 11.3 Branching and PR discipline

- `main` = stable, demo-ready branch; never push broken work directly.
- Use concise branches, e.g. `feat/txg-005-transitions`, `test/txg-007-golden-rules`, `feat/txg-011-state-diagram`.
- One PR per coherent issue or closely related group.
- Every PR must describe **what changed**, **which rule(s)** are affected, **how tested**, and attach a screenshot/short video for UI changes.
- Require at least one teammate review and passing CI before merge.
- For formal engine PRs, have a reviewer compare the changes against the R1–R14 table.
- Avoid merge commits that bypass failed tests; resolve conflicts, rerun checks, then merge.

### 11.4 Proposed PR template

```md
## Change summary
- 

## Requirement / proposal rule(s)
- TXG-___ / R___ / source section ___

## Validation
- [ ] Unit/integration tests added or updated
- [ ] `npm run lint`
- [ ] `npm run test`
- [ ] `npm run build`
- [ ] E2E/manual check when relevant

## Evidence
- Screenshots / trace fixture / explanation

## Risks or decisions requiring ADR
- None / link
```

### 11.5 Engineering collaboration cadence

- Short integration sync after each engine interface lands.
- One agreed fixture set shared by engine, UI, and presentation teams.
- A reviewer must sign off before changing formal behavior.
- Demo the current `main` branch at least once before final submission.
- Log unresolved choices under the decision log instead of interpreting them differently in chat.

---

## 12. Quality, accessibility, security, and performance

### 12.1 Correctness and reliability

- DPDA validation must be pure and deterministic.
- No `any` for public engine types; prefer exhaustiveness checking over ad hoc strings.
- Display exact rule identifiers, rather than a fabricated generic validation explanation.
- Never catch an internal engine exception and show it as a normal `REJECTED` result; surface a **software error** with a meaningful development log.
- Keep immutable snapshots within each validation run; editing the source invalidates and clears the active result/trace, while a new run creates fresh snapshots.
- Reset store state cleanly when new input is validated.

### 12.2 Accessibility

- All primary actions are keyboard accessible.
- Status/stack changes have accompanying readable text; do not rely on color or animation alone.
- Error messages reference source line numbers.
- Respect `prefers-reduced-motion`.
- Provide contrast-friendly state and syntax colors.
- Provide focus indicators, accessible labels, and meaningful heading structure.
- Keep key controls reachable on smaller screens.

### 12.3 Security and privacy

With no backend, no login and no SQL execution, the attack surface is intentionally limited. Still:

- Never evaluate user input as JavaScript or SQL.
- Avoid rendering raw user input as unsanitized HTML.
- Parse with strict patterns and finite identifiers.
- Do not expose secrets in the Vite client bundle.
- If examples are ever shared through URL query parameters, bound size and encode/decode carefully.
- Add dependency scanning / update cadence for third-party packages.
- Do not describe the tool as a security guarantee or database integrity proof.

### 12.4 Performance

- Keep normal validation responsive for course-demo-sized inputs.
- Target smooth trace navigation over a sample with 100 statements.
- Protect UI responsiveness with a documented cap for unusually large demonstration inputs; explain that it is **not a DPDA language restriction**.
- Only optimize trace storage after correctness tests pass.

### 12.5 Local and deployment reproducibility

- A fresh clone must install and build from the committed lockfile.
- CI must run on every PR.
- Production build must load without a local API or database.
- Provide a fallback local command for classroom environments without reliable internet.

---

## 13. Acceptance criteria and definition of done

### 13.1 Formal correctness (release blockers)

- [ ] R1–R14 semantics match the proposal, including epsilon searches.
- [ ] All canonical fixtures G01–G21 pass.
- [ ] All tokenizer fixtures P01–P08 pass.
- [ ] `ROLLBACK(x)` retains target `S(x)` and removes newer savepoints.
- [ ] `RELEASE(x)` removes the target and newer savepoints.
- [ ] Search cannot cross a transaction boundary.
- [ ] `COMMIT` only succeeds with `B` on top.
- [ ] Open transaction scopes are accepted if final state is `q₀`.
- [ ] Invalid searches can leave a partially unwound stack and do not restore it.
- [ ] Rejection is terminal; additional input cannot result in later acceptance.
- [ ] No real SQL statements or database updates are executed.

### 13.2 Application functionality (release blockers)

- [ ] User can type and validate a sequence.
- [ ] User can load at least one valid, one invalid, and one nested-boundary example.
- [ ] Result clearly distinguishes accepted-closed, accepted-open, rejected, and input error.
- [ ] Result displays relevant source line and formal rule on rejection.
- [ ] User can inspect every epsilon transition.
- [ ] Playback controls correctly navigate immutable snapshots.
- [ ] Stack visualization always matches the selected trace frame.
- [ ] State diagram highlights the same rule/state as the selected frame.
- [ ] Editing makes any previous result stale.

### 13.3 Engineering and delivery (release blockers)

- [ ] TypeScript build, lint, unit tests, and E2E smoke tests pass.
- [ ] Review of formal engine changes is recorded in PR history.
- [ ] `README.md` has exact installation and execution instructions.
- [ ] `docs/SOURCE_OF_TRUTH.md` matches the shipped behavior.
- [ ] User guide states the abstract-language scope and differences from SQL.
- [ ] A reproducible instructor demo can be run from the stable branch.
- [ ] Deployed static preview works, or an offline local demo is ready as fallback.

### 13.4 Definition of done for each issue

A task is **done** only when its code is implemented, exercised by appropriate tests, documented where required, reviewed by a teammate, merged into stable `main`, and demonstrable. A screenshot alone is not completion evidence for formal correctness.

---

## 14. Risks, assumptions, and decision log

### 14.1 Risk register

| Risk | Impact | Mitigation | Owner |
|---|---|---|---|
| Modeling actual PostgreSQL semantics instead of proposal | Very high | Lock R1–R14 and review against PDF | Engine leads |
| Losing epsilon-step visibility | High | Event per transition; golden traces | Validator lead |
| Treating accepted prefixes as errors | High | Separate `OPEN_SCOPES` label and tests | Engine + UI |
| Undoing stack after rejected search | High | Immutable trace with partial-pop fixture G11 | Engine + tests |
| Time spent polishing UI before validator works | High | Formal engine and tests gate UI integration | Release coordinator |
| Ambiguous identifier/token notation | Medium | Centralized finite ID and strict editor notation | Team |
| Merge conflicts in shared engine files | Medium | Single owner per module / paired PRs | All |
| Dynamic diagram gets cluttered | Medium | Group edges visually but retain full rules table | UI owners |
| Missing classroom internet | Medium | Offline reproducible build and demo samples | Release coordinator |
| Course deadline conflicts with added features | High | Keep PostgreSQL/AI/auth strictly deferred | All |

### 14.2 Explicit implementation decisions to ratify

| ADR ID | Decision | Status | Justification |
|---|---|---|---|
| ADR-001 | React + Vite + strict TypeScript SPA | Proposed | Small, deployable visual tool |
| ADR-002 | Pure DPDA engine; no backend/DB | Proposed | In scope and testable |
| ADR-003 | Editor input is one abstract symbol per line | Proposed | Avoid accidental SQL grammar promise |
| ADR-004 | Default `ID={a,b,c,d,e}` | Proposed | Proposal requires finite identifiers but leaves set unspecified |
| ADR-005 | Trace records every epsilon transition | Proposed | Supports formal demonstration |
| ADR-006 | Playback from immutable snapshots | Proposed | Accurate even after destructive rejection |
| ADR-007 | Accepted-prefix status separated from closed status | Proposed | Proposal accepts valid prefixes |
| ADR-008 | Monaco + React Flow + Zustand + Tailwind | Proposed | Visual demonstration and maintainability |
| ADR-009 | No SQL execution or SQL compatibility claims | Proposed | Explicit source limitation |
| ADR-010 | Static deployment, optional local fallback | Proposed | Classroom reliability |

### 14.3 Questions requiring team agreement before finalizing v1

1. Is the demo identifier set `{a,b,c,d,e}` acceptable to the instructor, or should the group configure a different finite set?
2. Do you prefer a single-screen workspace or a dedicated Formal Rules tab? Either is presentation-only.
3. Who owns the shared UI/diagram work and who coordinates releases? Original proposal does not assign these roles.
4. What is the actual current implementation status against the original schedule? Do not mark phases complete until code or evidence is reviewed.
5. Are there additional faculty demonstration or submission requirements beyond the seven-page proposal? Add them as new requirements if provided.

### 14.4 Change-control process

For a behavior change: open an ADR → cite affected proposal section/rule → specify old/new behavior → assess whether faculty approval is needed → update tests → obtain review → implement → update this document and the demo script. **Never change formal semantics through an undocumented UI tweak.**

---

## 15. Demonstration and handoff checklist

### 15.1 Suggested five-part demo

1. **Introduce model:** show `Q`, `Σ`, `Γ`, `Z₀`, `F`, and the R1–R14 rules (**15 labeled table cases**, counting R2a and R2b separately). Explain that this is not executing SQL.
2. **Demonstrate valid closed sequence:** run G08; step through R6→R9→R8 and R7→R10; end at `[Z₀]`.
3. **Demonstrate strict commit restriction:** run G06; show R4 rejection when `S(a)` is on top.
4. **Demonstrate scope isolation:** run G12; show that rollback cannot search past inner `B` and that a partial pop is not restored.
5. **Demonstrate final-state acceptance:** run G15; show `ACCEPTED / OPEN SCOPES`, explaining why the stack need not be empty.

### 15.2 Presenter talking points

- Why a stack is needed instead of a boolean transaction flag.
- Why nested boundaries and savepoints require LIFO-aware checks.
- How epsilon transitions implement search/unwind without consuming input.
- Why `ROLLBACK(x)` and `RELEASE(x)` differ at the matching savepoint.
- Why `qreject` is terminal.
- Why this language's semantics can differ from production SQL databases.

### 15.3 Handoff package

- [ ] Stable repository and tagged version.
- [ ] `docs/SOURCE_OF_TRUTH.md`.
- [ ] Original proposal PDF reference.
- [ ] `README.md` with install/build/demo commands.
- [ ] Runnable sample cases and golden fixture results.
- [ ] Unit, integration, and E2E test reports.
- [ ] Architecture and transition diagrams.
- [ ] Short presenter guide.
- [ ] Offline/demo fallback and deployed preview URL (when available).
- [ ] Known limitations and deferred-feature list.

---

## 16. Immediate next steps

Perform in order; do not start animation polish before the engine is verified.

1. **Team review:** ratify the scope, default finite ID set, and the responsibilities in Sections 11 and 14.
2. **Create repository:** scaffold React/Vite/TypeScript; commit tooling and this document.
3. **Create tests before or alongside engine code:** add G01–G21 and P01–P08 as shared fixtures.
4. **Build the engine:** tokenizer → stack → transitions → validator → immutable trace → diagnostics.
5. **Run formal audit:** cross-check every rule and trace against proposal pages 3–5.
6. **Build UI:** editor/result first, then playback, stack, and state diagram.
7. **Integrate and harden:** accessibility, E2E, mobile layout, deployment, and classroom rehearsal.
8. **Release:** require every Section 13 blocker to pass; tag `v1.0.0` and freeze the demo branch.

### 16.1 First sprint deliverables

- Repo bootstrap with required npm scripts and passing CI.
- `src/engine/types.ts` and finite ID configuration.
- Tokenizer with physical line mapping and parse errors.
- Pure stack helpers with bottom-marker invariants.
- R1–R14 transition implementation with rule-tagged trace events.
- Golden fixtures G01–G21 tracked and gradually turned green.

If this sprint is successful, the UI team can build in parallel against a stable `ValidationResult`/`TransitionEvent` contract.

---

## 17. Source traceability

This implementation plan is based on the uploaded **`Automata-Proposal-Paper-1-5.pdf`**, titled *TxGuard: A Deterministic Pushdown Automaton for Transaction and Savepoint Integrity Validation*, Proposal 1, September 19, 2026.

| Requirement in this document | Primary source in proposal |
|---|---|
| Pre-execution abstract transaction validation | Page 2, Introduction and Background |
| Five statement types and nested scopes | Page 2, Scope and Limitations |
| Acceptance of valid unfinished prefixes | Page 2, Scope; page 4, final-state acceptance explanation |
| No SQL syntax parsing, execution, or integrity guarantee | Pages 2–3, Limitations |
| DPDA septuple / formal alphabets and states | Pages 3–4, Formal Definition |
| Stack symbols | Page 4, Stack Symbols and Operational Rules |
| Rules R1–R8 | Page 4, Transition Function Table 3 |
| Rules R9–R14 | Page 5, continuation of Table 3 |
| State-transition design | Page 5, Figure 3 |
| Original team phases and dates | Page 6, Calendar of Activities |

**Engineering additions not specified by the proposal:** React/TypeScript stack, exact editor notation, default identifier set, trace schema, immutable playback, UX structure, test IDs/coverage thresholds, repository structure, deployment, and proposed team allocation for UI work. These are implementation decisions and should be ratified rather than represented as claims about the original document.

---

## Document maintenance

Whenever this plan changes:

- Update the **document version**, the corresponding ADR/issue, and any affected tests.
- Keep the **formal-specification section aligned with the approved academic proposal**.
- Record whether a change is source-mandated, implementation-only, or deferred.
- Request review from at least one teammate who did not author the change.

**Current document baseline:** v1.0.1, prepared November 16 and reviewed November 18, 2026; the application release tag `v1.0.0` in Section 9 is a separate future milestone. All unchecked tasks are **not asserted as complete**. This document describes what the team should implement and how to prove that it works.

**Revision note (v1.0.1):** A consistency audit clarified proposal provenance, the R2a/R2b case count, rightmost-top stack notation, end-of-file tokenizer grammar, source-line and playback indexing, full-snapshot complexity, approval status, test obligations, confirmed source authority, and invalidation of stale playback. No transaction-control transition or golden-test expectation was changed.
