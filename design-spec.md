# Design Spec

## Screen Goal

Provide one operational workspace for creating payment requests, scanning the payment register, and making approval decisions without leaving the list context.

## Users And Workflow

Primary users are payment managers, finance controllers, and treasury leads. Managers create requests and attach documents. Finance users review the queue, inspect risk flags, then accept or reject payments.

## Information Hierarchy

The page prioritizes current workload and decisions: summary metrics, creation form, payment register, then detail drawer. The drawer carries the current record ID, status, risk warning, facts, file, history, and final actions.

## Layout

The prototype uses an Ant Design shell with fixed left navigation, sticky header, compact metric row, full-width form section, and full-width table section. The target working viewport is 1400px wide, with horizontal table scroll for long operational data.

## Components

- `Layout`, `Sider`, `Header`, `Content` for B2B shell.
- `Form`, `Select`, `InputNumber`, `DatePicker`, `Input.TextArea`, and `Upload.Dragger` for payment creation.
- `Table` for the payment list.
- `Drawer`, `Descriptions`, `Tabs`, `Alert`, and `Modal` for payment review.
- `Tag`, `Badge`, `Statistic`, and `Tooltip` for compact metadata and status display.

## Tables

Columns: ID, counterparty with INN, manager, amount, payment date, status, risk flags, payment purpose, row action. ID and action columns are fixed. Long counterparty names and payment purposes use ellipsis with tooltips.

## Forms And Filters

The creation form includes manager, counterparty, amount, currency, payment date, comment, and file. The register has quick search, filter button, refresh button, and segmented status filter. The demo state switch exposes default, validation/error, success, and empty states.

## Actions

Primary action: create/send a payment. Row action: open details. Drawer actions: accept or reject. Reject opens a modal requiring a rejection reason. Disabled drawer actions communicate that only payments in review can be approved or rejected.

## States

Included states: default data, validation errors, success alert, empty table, service error alert, disabled approve/reject actions, long-content overflow, missing file, and risk warning.

## Responsive Behavior

At narrower widths the side navigation hides and the sticky header stacks. The table keeps horizontal scroll so money, dates, statuses, and actions stay stable. Drawer width is optimized for desktop review and should become full width on mobile in production.

## Open Questions

- Which roles can approve, reject, edit, or only view payments?
- Should rejection require a predefined reason code in addition to free text?
- Which file types and file-size limits are allowed?
- Are payment dates validated against bank calendars and currency cut-off times?
