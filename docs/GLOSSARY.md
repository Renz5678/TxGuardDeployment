# TxGuard Studio terms

Use these terms in requirements, tests, comments, and presentation material.

## Abstract control language

A sequence whose symbols are BEGIN, COMMIT, SAVE(x), RELEASE(x), and ROLLBACK(x), for identifiers in the predefined finite set ID.

## Transaction boundary

The stack symbol B that marks one open transaction scope. A savepoint search stops at the nearest B.

## Savepoint

A named frame S(x) in the current transaction scope.

## Rollback search

The ε-transition path in qRB(x) that removes newer savepoints and retains the nearest matching S(x).

## Release search

The ε-transition path in qRL(x) that removes newer savepoints and the nearest matching S(x).

## Accepted closed

A completed input run that ends in q₀ with stack [Z₀].

## Accepted open scopes

A completed input run that ends in q₀ with open frames above Z₀.

## Rejected

A run that reaches qreject through a defined transition.

## Input error

Source text that cannot be converted into the defined input alphabet.

## Epsilon move

A transition labeled ε that consumes no input symbol.

## Transition event

The recorded rule and before/after configuration for one fired transition.

## Playback frame

A displayed configuration in a recorded run. Frame 0 is the initial configuration. Every later frame is the configuration after one event.

## Physical line

The one-based line position in the original editor text, including blank lines.

## Bottom-to-top stack

The stack order with Z₀ at the left and the top at the right.

## Application limit

A defensive runtime bound (1,000 operations at the input boundary, which keeps pushed stack frames at or below 1,000) that protects browser responsiveness. It is distinct from a formal DPDA rejection because the theoretical stack is unbounded.

## Software error

An unexpected internal invariant violation or unrecoverable application failure. It is reported separately from Input error, Application limit, and formal Rejected verdicts.
