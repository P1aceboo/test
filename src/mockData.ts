export type RequestStatus = "Черновик" | "На согласовании" | "Одобрена" | "Отклонена" | "На доработке";

export type PaymentStatus = "Не оплачено" | "Запланирован" | "Частично оплачено" | "Оплачено";

export type Currency = "RUB" | "USD" | "EUR" | "CNY";

export type UserRole = "Менеджер" | "Логист" | "Бухгалтер" | "Финансист";

export type PaymentRequest = {
  id: string;
  createdAt: string;
  creator: string;
  creatorRole: UserRole;
  counterparty: string;
  inn: string;
  amount: number;
  currency: Currency;
  requestedPaymentDate: string;
  approvedPaymentDate?: string;
  basis: string;
  comment: string;
  fileNames: string[];
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  financeComment?: string;
  linkedPaymentIds: string[];
};

export type ManualPayment = {
  id: string;
  requestId: string;
  createdBy: string;
  amount: number;
  currency: Currency;
  plannedDate: string;
  actualDate?: string;
  status: PaymentStatus;
  source: "Ручной платеж" | "Будущая интеграция";
};

export const requestStatusColor: Record<RequestStatus, string> = {
  "Черновик": "default",
  "На согласовании": "processing",
  "Одобрена": "success",
  "Отклонена": "error",
  "На доработке": "warning",
};

export const paymentStatusColor: Record<PaymentStatus, string> = {
  "Не оплачено": "default",
  "Запланирован": "processing",
  "Частично оплачено": "warning",
  "Оплачено": "cyan",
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
    creator: "Анна Петрова",
    creatorRole: "Менеджер",
    counterparty: "ООО Север Логистик",
    inn: "7812451120",
    amount: 1284500,
    currency: "RUB",
    requestedPaymentDate: "16.05.2026",
    basis: "Счет N 184/05 за международную перевозку оборудования",
    comment: "Просьба согласовать оплату до пятницы, чтобы не сдвинуть дату отгрузки.",
    fileNames: ["invoice_184_05.pdf"],
    requestStatus: "На согласовании",
    paymentStatus: "Не оплачено",
    paidAmount: 0,
    linkedPaymentIds: [],
  },
  {
    id: "PAY-2026-0512-002",
    createdAt: "12.05.2026 09:20",
    creator: "Иван Соколов",
    creatorRole: "Логист",
    counterparty: "АО Балтийские промышленные поставки",
    inn: "7806129045",
    amount: 365000,
    currency: "USD",
    requestedPaymentDate: "17.05.2026",
    approvedPaymentDate: "19.05.2026",
    basis: "Оплата комплектующих для склада N2",
    comment: "Документы приложены, сумма сверена с закупками.",
    fileNames: ["invoice_parts_may.pdf", "specification_parts.xlsx"],
    requestStatus: "Одобрена",
    paymentStatus: "Не оплачено",
    paidAmount: 0,
    financeComment: "Дата платежа изменена с 17.05.2026 на 19.05.2026.",
    linkedPaymentIds: [],
  },
  {
    id: "PAY-2026-0512-003",
    createdAt: "12.05.2026 08:55",
    creator: "Ольга Смирнова",
    creatorRole: "Бухгалтер",
    counterparty: "ООО Минск Ритейл Групп",
    inn: "190345672",
    amount: 21800,
    currency: "EUR",
    requestedPaymentDate: "13.05.2026",
    approvedPaymentDate: "13.05.2026",
    basis: "Оплата маркетинговых услуг за апрель",
    comment: "Счет согласован с руководителем направления.",
    fileNames: ["marketing_invoice_april.pdf", "act_marketing_april.pdf"],
    requestStatus: "Одобрена",
    paymentStatus: "Оплачено",
    paidAmount: 21800,
    financeComment: "Платеж прикреплен вручную, счет закрыт.",
    linkedPaymentIds: ["PMT-2026-0007"],
  },
  {
    id: "PAY-2026-0512-004",
    createdAt: "12.05.2026 08:10",
    creator: "Елена Орлова",
    creatorRole: "Финансист",
    counterparty: "ООО Север Логистик",
    inn: "7812451120",
    amount: 640000,
    currency: "RUB",
    requestedPaymentDate: "20.05.2026",
    approvedPaymentDate: "20.05.2026",
    basis: "Вторая часть оплаты по договору перевозки",
    comment: "Нужно запланировать платеж после поступления выручки.",
    fileNames: [],
    requestStatus: "Одобрена",
    paymentStatus: "Запланирован",
    paidAmount: 0,
    financeComment: "Создан ручной платеж на 20.05.2026.",
    linkedPaymentIds: ["PMT-2026-0008"],
  },
  {
    id: "PAY-2026-0510-011",
    createdAt: "10.05.2026 13:30",
    creator: "Павел Андреев",
    creatorRole: "Бухгалтер",
    counterparty: "ИП Никитин Роман Сергеевич",
    inn: "781203009984",
    amount: 156000,
    currency: "RUB",
    requestedPaymentDate: "10.05.2026",
    approvedPaymentDate: "10.05.2026",
    basis: "Оплата услуг по срочной доставке документов",
    comment: "Счет согласован, оплата должна была пройти до 10.05.2026.",
    fileNames: ["urgent_delivery_invoice.pdf"],
    requestStatus: "Одобрена",
    paymentStatus: "Не оплачено",
    paidAmount: 0,
    financeComment: "Просроченная заявка: плановая дата прошла, платеж не прикреплен.",
    linkedPaymentIds: [],
  },
  {
    id: "PAY-2026-0511-014",
    createdAt: "11.05.2026 16:05",
    creator: "Мария Волкова",
    creatorRole: "Менеджер",
    counterparty: "ООО Восток Комплект Сервис",
    inn: "7708427710",
    amount: 92000,
    currency: "RUB",
    requestedPaymentDate: "15.05.2026",
    basis: "Аванс за сервисное обслуживание производственной линии",
    comment: "Контрагент просит оплату до начала работ.",
    fileNames: ["service_advance.pdf"],
    requestStatus: "На доработке",
    paymentStatus: "Не оплачено",
    paidAmount: 0,
    financeComment: "Нужно уточнить период услуги. Пользователь может изменить всю заявку и отправить повторно.",
    linkedPaymentIds: [],
  },
  {
    id: "PAY-2026-0511-010",
    createdAt: "11.05.2026 11:18",
    creator: "Дмитрий Ким",
    creatorRole: "Менеджер",
    counterparty: "ИП Никитин Роман Сергеевич",
    inn: "781203009984",
    amount: 74000,
    currency: "RUB",
    requestedPaymentDate: "14.05.2026",
    basis: "Консультационные услуги за апрель",
    comment: "Оплата по договору RN-07/26.",
    fileNames: ["consulting_april.pdf"],
    requestStatus: "Отклонена",
    paymentStatus: "Не оплачено",
    paidAmount: 0,
    financeComment: "Сумма в счете отличается от суммы заявки.",
    linkedPaymentIds: [],
  },
  {
    id: "PAY-2026-0510-004",
    createdAt: "10.05.2026 17:40",
    creator: "Сергей Морозов",
    creatorRole: "Логист",
    counterparty: "ООО Восток Комплект Сервис",
    inn: "7708427710",
    amount: 180000,
    currency: "RUB",
    requestedPaymentDate: "22.05.2026",
    basis: "Черновик заявки по сервисному договору",
    comment: "Ждет уточнения суммы от контрагента.",
    fileNames: [],
    requestStatus: "Черновик",
    paymentStatus: "Не оплачено",
    paidAmount: 0,
    linkedPaymentIds: [],
  },
  {
    id: "PAY-2026-0509-006",
    createdAt: "09.05.2026 12:15",
    creator: "Ольга Смирнова",
    creatorRole: "Бухгалтер",
    counterparty: "АО Балтийские промышленные поставки",
    inn: "7806129045",
    amount: 500000,
    currency: "RUB",
    requestedPaymentDate: "12.05.2026",
    approvedPaymentDate: "12.05.2026",
    basis: "Закрытие задолженности по поставке",
    comment: "Оплата разбита на две части.",
    fileNames: ["debt_invoice.pdf"],
    requestStatus: "Одобрена",
    paymentStatus: "Частично оплачено",
    paidAmount: 250000,
    financeComment: "Прикреплен один платеж из двух.",
    linkedPaymentIds: ["PMT-2026-0006"],
  },
];

export const manualPayments: ManualPayment[] = [
  {
    id: "PMT-2026-0006",
    requestId: "PAY-2026-0509-006",
    createdBy: "Елена Орлова",
    amount: 250000,
    currency: "RUB",
    plannedDate: "12.05.2026",
    actualDate: "12.05.2026",
    status: "Частично оплачено",
    source: "Ручной платеж",
  },
  {
    id: "PMT-2026-0007",
    requestId: "PAY-2026-0512-003",
    createdBy: "Елена Орлова",
    amount: 21800,
    currency: "EUR",
    plannedDate: "13.05.2026",
    actualDate: "13.05.2026",
    status: "Оплачено",
    source: "Ручной платеж",
  },
  {
    id: "PMT-2026-0008",
    requestId: "PAY-2026-0512-004",
    createdBy: "Елена Орлова",
    amount: 640000,
    currency: "RUB",
    plannedDate: "20.05.2026",
    status: "Запланирован",
    source: "Ручной платеж",
  },
];
