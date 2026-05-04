# Payment Management Design

React/Vite mockup for a dense payment management page in Russian. The prototype covers payment creation, the payment register, and a detail drawer with approve/reject actions.

## Run

```bash
npm install
npm run dev
```

For a production-style check:

```bash
npm run build
npm run preview
```

## Scenario

- A manager creates a payment request with manager, counterparty, amount, currency, payment date, comment, and file.
- A finance user reviews the payment register.
- Clicking a row opens details in a drawer while preserving table context.
- Payments in review can be accepted or rejected with a reason.

## Mock-Only

All data is local mock data from `src/mockData.ts`. Upload, approve, reject, filtering, validation, and status changes are prototype interactions only and do not call APIs.
