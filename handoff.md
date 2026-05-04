# Implementation Handoff

## Preserve In Production

Preserve the dense Ant Design layout, sticky header, compact form, fixed table ID/action columns, row-click detail drawer, visible status text, risk tags, and accept/reject actions in the drawer.

## Mock-Only Parts

Local mock data, the demo state switch, upload behavior, approve/reject toast messages, segmented filtering, and the static history timeline are prototype-only. They should be replaced by real data and API mutations.

## Data Contract

Payment records need: ID, manager, counterparty name, INN, contract, purpose, amount, currency, payment date, creation time, status, priority, approver, comment, file metadata, and risk flags.

## API Assumptions

Expected endpoints or equivalent service calls: list payments with filters and pagination, create payment draft/request, upload attachment, fetch payment details, approve payment, reject payment with reason, and fetch audit history.

## Interaction Details

Clicking a table row opens the drawer and marks the row selected. Pressing Enter on a focused row should do the same. Accept is immediate in the mockup but may need confirmation in production for high-value payments. Reject opens a modal with required reason text.

## Validation Rules

Manager, counterparty, amount, currency, payment date, comment, and file are required. Amount must be greater than zero. Payment date should respect bank calendars, currency availability, and cut-off windows. File validation should check type, size, malware scan state, and upload completion.

## Accessibility And Locale

Keep keyboard access for table rows, drawer close, accept/reject, modal submit/cancel, and upload. Do not rely on color alone for statuses; retain visible Russian labels. Use Russian number/date formatting and preserve support for long company names, comments, and payment purposes.

## Open Questions

- Need role and approval matrix.
- Need exact payment status lifecycle.
- Need legal requirements for attachment retention.
- Need bank integration constraints for currency payments.

## Implementation Risks

Approval race conditions are likely if multiple finance users review the same queue. File upload and payment creation should be transactional enough that a request cannot be submitted with a missing or failed attachment. Currency payments may require extra fields that could change form layout.
