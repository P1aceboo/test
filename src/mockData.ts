export type RequestStatus = "На согласовании" | "Одобрена" | "Оплачено" | "Отклонена" | "На доработке";

export type PaymentRequest = {
  id: string;
  createdAt: string;
  manager: string;
  counterparty: string;
  inn: string;
  amount: number;
  currency: "RUB" | "USD" | "EUR" | "CNY";
  requestedPaymentDate: string;
  basis: string;
  comment: string;
  fileNames: string[];
  status: RequestStatus;
  approvedPaymentDate?: string;
  actualPaymentDate?: string;
  financeDecision?: string;
  financeComment?: string;
};

export const statusColor: Record<RequestStatus, string> = {
  "На согласовании": "processing",
  "Одобрена": "success",
  "Оплачено": "cyan",
  "Отклонена": "error",
  "На доработке": "warning",
};

export const counterparties = [
  "ООО Север Логистик",
  "АО Балтийские промышленные поставки",
  "ООО Восток Комплект Сервис",
  "ИП Никитин Роман Сергеевич",
  "ООО Минск Ритейл Групп",
];

export const requests: PaymentRequest[] = [
  {
    id: "PAY-2026-0512-001",
    createdAt: "12.05.2026 10:42",
    manager: "Анна Петрова",
    counterparty: "ООО Север Логистик",
    inn: "7812451120",
    amount: 1284500,
    currency: "RUB",
    requestedPaymentDate: "16.05.2026",
    basis: "Счет N 184/05 за международную перевозку оборудования",
    comment: "Просьба согласовать оплату до пятницы, чтобы не сдвинуть дату отгрузки.",
    fileNames: ["invoice_184_05.pdf", "contract_dp_14_26.pdf"],
    status: "На согласовании",
  },
  {
    id: "PAY-2026-0512-002",
    createdAt: "12.05.2026 09:20",
    manager: "Иван Соколов",
    counterparty: "АО Балтийские промышленные поставки",
    inn: "7806129045",
    amount: 365000,
    currency: "USD",
    requestedPaymentDate: "17.05.2026",
    basis: "Оплата комплектующих для склада N2",
    comment: "Документы приложены, сумма сверена с закупками.",
    fileNames: ["invoice_parts_may.pdf", "specification_parts.xlsx", "delivery_terms.pdf"],
    status: "Одобрена",
    approvedPaymentDate: "19.05.2026",
    financeDecision: "Одобрить",
    financeComment: "Дата платежа изменена с 17.05.2026 на 19.05.2026 с учетом календаря.",
  },
  {
    id: "PAY-2026-0512-003",
    createdAt: "12.05.2026 08:55",
    manager: "Анна Петрова",
    counterparty: "ООО Минск Ритейл Групп",
    inn: "190345672",
    amount: 21800,
    currency: "EUR",
    requestedPaymentDate: "13.05.2026",
    basis: "Оплата маркетинговых услуг за апрель",
    comment: "Счет согласован с руководителем направления.",
    fileNames: ["marketing_invoice_april.pdf", "act_marketing_april.pdf"],
    status: "Оплачено",
    approvedPaymentDate: "13.05.2026",
    actualPaymentDate: "13.05.2026",
    financeDecision: "Оплачено",
    financeComment: "Счет оплачен по согласованной дате.",
  },
  {
    id: "PAY-2026-0511-014",
    createdAt: "11.05.2026 16:05",
    manager: "Мария Волкова",
    counterparty: "ООО Восток Комплект Сервис",
    inn: "7708427710",
    amount: 92000,
    currency: "RUB",
    requestedPaymentDate: "15.05.2026",
    basis: "Аванс за сервисное обслуживание производственной линии",
    comment: "Контрагент просит оплату до начала работ.",
    fileNames: ["service_advance.pdf"],
    status: "На доработке",
    financeDecision: "Вернуть на доработку",
    financeComment: "Нужно приложить подписанный акт сверки и можно изменить дату платежа перед повторной отправкой.",
  },
  {
    id: "PAY-2026-0511-010",
    createdAt: "11.05.2026 11:18",
    manager: "Дмитрий Ким",
    counterparty: "ИП Никитин Роман Сергеевич",
    inn: "781203009984",
    amount: 74000,
    currency: "RUB",
    requestedPaymentDate: "14.05.2026",
    basis: "Консультационные услуги за апрель",
    comment: "Оплата по договору RN-07/26.",
    fileNames: ["consulting_april.pdf"],
    status: "Отклонена",
    financeDecision: "Отклонить",
    financeComment: "Сумма в счете отличается от суммы заявки.",
  },
];
