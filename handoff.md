# Implementation Handoff

## Preserve In Production

- Плотную структуру рабочего экрана: сводка, User Story, блок-схема, форма, очередь, drawer.
- Явное разделение ролей менеджера и финансового менеджера.
- Статусы: `На согласовании`, `Одобрена`, `Отклонена`, `На доработке`.
- Обязательный комментарий при отклонении и возврате на доработку.
- Запрет действий согласования для заявок, которые уже получили решение.

## Mock-Only Parts

- Все данные берутся из `src/mockData.ts`.
- Bitrix API не вызывается; контрагенты представлены локальным массивом.
- Upload не сохраняет файл.
- Решения в модальных окнах показывают toast, но не меняют backend-состояние.

## Data Contract

Минимальный объект заявки:

```ts
type PaymentRequest = {
  id: string;
  createdAt: string;
  manager: string;
  counterparty: string;
  inn: string;
  amount: number;
  currency: "RUB";
  requestedPaymentDate: string;
  basis: string;
  comment: string;
  fileName: string;
  status: "На согласовании" | "Одобрена" | "Отклонена" | "На доработке";
  financeDecision?: string;
  financeComment?: string;
};
```

## API Assumptions

- `GET /api/counterparties/search?query=...` получает контрагентов из Bitrix.
- `POST /api/payment-requests` создает заявку.
- `GET /api/payment-requests?status=...` возвращает очередь финансиста.
- `POST /api/payment-requests/{id}/approve` одобряет заявку.
- `POST /api/payment-requests/{id}/reject` отклоняет заявку.
- `POST /api/payment-requests/{id}/return-for-revision` возвращает заявку на доработку.

## Interaction Details

- Клик по строке таблицы открывает drawer.
- Primary action в drawer - `Одобрить`.
- Destructive action - `Отклонить`.
- Neutral corrective action - `На доработку`.
- После сохранения решения менеджеру должно уйти уведомление.

## Validation Rules

- Контрагент обязателен.
- Сумма обязательна и больше 0.
- Дата платежа обязательна.
- Основание обязательно.
- Комментарий менеджера обязателен.
- Файл обязателен.
- Комментарий финансиста обязателен для `Отклонить` и `На доработку`.

## Accessibility And Locale

- Статусы не должны различаться только цветом: нужен текстовый Tag.
- Все compact actions должны иметь текст или понятный label.
- Длинные основания платежа обрезаются в таблице через ellipsis и раскрываются в Tooltip.
- Форматы дат и суммы ориентированы на RU locale.

## Open Questions

1. Нужно ли показывать менеджеру общий список всех заявок или только свои?
2. Нужна ли отдельная роль администратора для назначения финансистов?
3. Нужно ли хранить историю каждого изменения заявки уже в первом релизе?

## Implementation Risks

- Без backend-проверки прав пользователь может вызвать approve/reject напрямую.
- Если Bitrix недоступен, создание заявки будет заблокировано без кеша контрагентов.
- Если файл обязателен, нужно заранее определить лимиты размера и допустимые форматы.
