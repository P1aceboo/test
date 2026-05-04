export type PaymentStatus = "На проверке" | "Согласован" | "Отклонен" | "Черновик" | "Оплачен";

export type Payment = {
  id: string;
  manager: string;
  counterparty: string;
  inn: string;
  contract: string;
  purpose: string;
  amount: number;
  currency: "RUB" | "USD" | "EUR" | "CNY";
  paymentDate: string;
  createdAt: string;
  status: PaymentStatus;
  priority: "Обычный" | "Срочный";
  approver: string;
  comment: string;
  fileName: string;
  riskFlags: string[];
};

export const managers = [
  "Анна Петрова",
  "Иван Соколов",
  "Мария Волкова",
  "Дмитрий Ким",
  "Елена Орлова",
];

export const counterparties = [
  "ООО Север Логистик Интернешнл",
  "АО Балтийские промышленные поставки",
  "ООО Минск Ритейл Групп",
  "ООО Восток Комплект Сервис",
  "ИП Никитин Роман Сергеевич",
];

export const payments: Payment[] = [
  {
    id: "PAY-2026-0418",
    manager: "Анна Петрова",
    counterparty: "ООО Север Логистик Интернешнл",
    inn: "7812451120",
    contract: "ДП-14/26 от 12.02.2026",
    purpose: "Предоплата за международную перевозку оборудования по маршруту Санкт-Петербург - Алматы",
    amount: 1284500,
    currency: "RUB",
    paymentDate: "2026-05-06",
    createdAt: "2026-05-04 10:42",
    status: "На проверке",
    priority: "Срочный",
    approver: "Финансовый контролер",
    comment:
      "Контрагент просит оплатить сегодня до 16:00. Счет и акт сверки приложены, проверка договора завершена.",
    fileName: "invoice_0418_signed.pdf",
    riskFlags: ["Срочный платеж", "Новый банковский счет"],
  },
  {
    id: "PAY-2026-0417",
    manager: "Иван Соколов",
    counterparty: "АО Балтийские промышленные поставки",
    inn: "7806129045",
    contract: "КП-88/25 от 01.11.2025",
    purpose: "Оплата партии комплектующих для склада N2",
    amount: 74100.5,
    currency: "USD",
    paymentDate: "2026-05-07",
    createdAt: "2026-05-04 09:18",
    status: "На проверке",
    priority: "Обычный",
    approver: "Руководитель казначейства",
    comment:
      "Сумма в валюте договора. Требуется финальное подтверждение лимита по валютным платежам.",
    fileName: "specification_88_25.xlsx",
    riskFlags: ["Валютный контроль"],
  },
  {
    id: "PAY-2026-0416",
    manager: "Мария Волкова",
    counterparty: "ООО Минск Ритейл Групп",
    inn: "190345672",
    contract: "BR-03/26 от 15.01.2026",
    purpose: "Оплата маркетинговых услуг за апрель",
    amount: 19800,
    currency: "EUR",
    paymentDate: "2026-05-08",
    createdAt: "2026-05-03 17:05",
    status: "Согласован",
    priority: "Обычный",
    approver: "Елена Орлова",
    comment: "Документы проверены юридическим отделом. Ожидает платежного дня.",
    fileName: "act_april_marketing.pdf",
    riskFlags: [],
  },
  {
    id: "PAY-2026-0415",
    manager: "Дмитрий Ким",
    counterparty: "ООО Восток Комплект Сервис",
    inn: "7708427710",
    contract: "VK-51/24 от 19.06.2024",
    purpose: "Закрытие задолженности за сервисное обслуживание производственной линии",
    amount: 365000,
    currency: "RUB",
    paymentDate: "2026-05-05",
    createdAt: "2026-05-03 15:31",
    status: "Отклонен",
    priority: "Срочный",
    approver: "Финансовый контролер",
    comment: "Отклонено: сумма в счете отличается от суммы в заявке. Менеджер готовит корректировку.",
    fileName: "service_invoice_may.pdf",
    riskFlags: ["Расхождение суммы"],
  },
  {
    id: "PAY-2026-0414",
    manager: "Елена Орлова",
    counterparty: "ИП Никитин Роман Сергеевич",
    inn: "781203009984",
    contract: "RN-07/26 от 10.03.2026",
    purpose:
      "Аванс за консультационные услуги с очень длинным назначением платежа, которое должно корректно обрезаться в таблице",
    amount: 92000,
    currency: "RUB",
    paymentDate: "2026-05-09",
    createdAt: "2026-05-02 12:10",
    status: "Черновик",
    priority: "Обычный",
    approver: "Не назначен",
    comment: "Не заполнено поле файла. Кнопка отправки будет недоступна до загрузки счета.",
    fileName: "",
    riskFlags: ["Нет файла"],
  },
  {
    id: "PAY-2026-0413",
    manager: "Анна Петрова",
    counterparty: "ООО Север Логистик Интернешнл",
    inn: "7812451120",
    contract: "ДП-14/26 от 12.02.2026",
    purpose: "Финальный платеж по рейсу 2204",
    amount: 612300,
    currency: "RUB",
    paymentDate: "2026-04-30",
    createdAt: "2026-04-29 16:44",
    status: "Оплачен",
    priority: "Обычный",
    approver: "Финансовый контролер",
    comment: "Платеж проведен банком, подтверждение в архиве.",
    fileName: "bank_confirmation_0413.pdf",
    riskFlags: [],
  },
];

export const statusColor: Record<PaymentStatus, string> = {
  "На проверке": "processing",
  Согласован: "success",
  Отклонен: "error",
  Черновик: "default",
  Оплачен: "cyan",
};
