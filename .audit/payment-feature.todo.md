# Customer booking payment feature

## Phase A: Frame

- [x] Read the Principles section of the poteto-mode skill.
- [x] State a falsifiable done predicate, scope, blockers, and rigor level.

## Phase B: Design the workflow

- [x] Decompose work into atomic units, riskiest unknown first.
- [x] Check whether current project structure supports verification.
- [x] skip: No local architect skill is available. The existing backend design already specifies the provider-adapter workflow, and implementation is blocked before provider-specific design.
- [x] Write the designed phase list down.

## Phase C: Run the loop

- [x] Verify payment provider and credential availability without displaying secret values.
- [x] Map payment contract, auth/ownership, status transitions, persistence constraints, and dashboard interaction.
- [ ] skip: No provider is selected or configured. Creating an initiation endpoint without a checkout gateway would create an unusable pending payment; marking payment successful would fake a charge.
- [ ] skip: The dashboard button must launch a real checkout and consume verified payment state, so this depends on the blocked gateway contract.
- [ ] skip: Payment behavior tests need a gateway adapter contract and provider callback shape that do not exist yet.
- [ ] skip: End-to-end payment cannot be verified without a configured provider and callback URL reachable by that provider.

## Phase D: Keep the audit trail

- [ ] Log design decisions, changes, and verification outcomes in `.audit/payment-feature-decisions.tsv`.
- [ ] Review the decision trail before handoff.

## Phase E: Verify and hand back

- [x] Run existing backend tests as a baseline. Five customer DTO tests passed; there are no payment tests.
- [x] Report verified behavior and provider limitations.
- [ ] skip: No implementation was safe to test end to end before the user selects a real gateway or confirms a demo-only simulation.

## Designed phase list

1. Inspect the customer dashboard, booking API, booking and payment ORM, backend router wiring, auth ownership resolution, error conventions, config keys, migrations, and tests.
2. Inspect payment rules and provider configuration. Do not mark payment successful without verified provider evidence.
3. If a provider is configured, implement checkout initiation, payment status, verified callback, and the atomic, idempotent booking transition to `Đã xác nhận`. Then implement the dashboard interaction and verify each unit.
4. If no provider is configured, stop before adding an unusable or misleading payment path. Record the missing provider choice, credentials, and callback URL.

## Done predicate

A customer can expand their own booking in `/dashboard`, initiate a real supported payment, and observe its persisted payment status and booking transition only after a verified provider callback. Unauthorized customers cannot read or pay another customer's booking. The existing suite and focused behavior tests pass. If provider configuration is absent, the run ends with a verified blocker and no fake-success path.

## Scope and rigor

One dashboard interaction, customer payment API routes, payment transaction persistence, and one booking status transition. Rigor is high because this moves money and mutates booking/payment state. The work is reversible, but false success could mislead customers or corrupt financial records.
