# Billing API v2 Migration Plan

## Goal
Move all clients from the legacy Billing API v1 to v2 before v1 is shut down on 2027-06-30. Version 2 adds idempotency keys, cursor-based pagination and webhook signatures.

## Timeline
Phase 1 (January 2027): ship the v2 SDKs for Node.js and Python. Phase 2 (March 2027): migrate internal services. Phase 3 (May 2027): notify external partners and offer migration support.

## Risks
The main risk is duplicate charges during retries. Every write request should include an idempotency key so retries are safe. Partners with custom integrations need to verify webhook signatures using the shared secret.

## Owners
Priya Sharma owns the SDK work. Daniel Okafor owns partner communication. The platform team owns the v1 shutdown.
