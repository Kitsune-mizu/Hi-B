# Staging Catalog Audit — Run Status

**Status: NOT EXECUTED — staging integration unavailable**

- Requested batch: `HIBI-STAGING-READONLY-CATALOG-CHECK-2026-11-19-v3.sql`
- Recorded: 2026-11-19 08:07 (+07:00)
- Reason: no official read-only staging database integration is enabled for this session.
- The user confirmed the integration is unavailable and designated this folder for
  approved staging audit evidence.

No database connection was made and no SQL was submitted. Therefore
`transaction_read_only = true` was **not verified**. No database rows, credentials,
function bodies, migrations, or application data were read or changed. No migration
or deployment was run.

## Results unavailable

The following are **NOT COLLECTED / NOT VERIFIED**; this does not establish that the
objects or callers are absent:

- Staging lineage, applied schemas, catalog objects, RLS policies, function ownership,
  function settings/ACLs, role membership, and table/column/sequence privileges.
- Presence or dependencies of the six-argument checkout RPC.
- Applied migration history, versions, and checksums.
- Migration runner name/version and its transaction behavior.
- Application version(s) currently using staging.
- Whether any deployed application or external service still calls the six-argument
  checkout RPC.

## Next step

An authorized operator must enable the approved read-only staging integration or run
the V3 batch with an authorized catalog-read role, verify the transaction is read-only,
and place the resulting catalog-only evidence in this folder. Migration history,
checksums, runner details, deployed application versions, and external RPC callers
must be supplied from their respective authoritative systems. Do not include
credentials, user rows, or function source.
