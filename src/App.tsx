import {
  AuditOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  FileTextOutlined,
  InboxOutlined,
  LinkOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  SendOutlined,
  WarningOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import {
  Alert,
  Button,
  Col,
  ConfigProvider,
  DatePicker,
  Descriptions,
  Drawer,
  Form,
  Input,
  InputNumber,
  Layout,
  Menu,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  Upload,
  message,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useMemo, useState } from "react";
import {
  counterparties,
  manualPayments,
  PaymentRequest,
  PaymentStatus,
  paymentStatusColor,
  requests,
  RequestStatus,
  requestStatusColor,
  UserRole,
} from "./mockData";

const { Header, Sider, Content } = Layout;
const { Text, Title } = Typography;

type FilterValue<T extends string> = T | "Все";

const money = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatAmount(value: number, currency: PaymentRequest["currency"]) {
  return `${money.format(value)} ${currency}`;
}

const currentDate = new Date(2026, 4, 12);

function parseRuDate(value: string) {
  const [day, month, year] = value.split(".").map(Number);
  return new Date(year, month - 1, day);
}

function getPaymentDate(item: Pick<PaymentRequest, "approvedPaymentDate" | "requestedPaymentDate">) {
  return item.approvedPaymentDate ?? item.requestedPaymentDate;
}

function isOverdue(item: Pick<PaymentRequest, "requestStatus" | "paymentStatus" | "approvedPaymentDate" | "requestedPaymentDate">) {
  return (
    item.requestStatus === "Одобрена" &&
    item.paymentStatus !== "Оплачено" &&
    parseRuDate(getPaymentDate(item)) < currentDate
  );
}

const requestStatusOptions: Array<FilterValue<RequestStatus>> = [
  "Все",
  "Черновик",
  "На согласовании",
  "Одобрена",
  "На доработке",
  "Отклонена",
];

const paymentStatusOptions: Array<FilterValue<PaymentStatus>> = [
  "Все",
  "Не оплачено",
  "Запланирован",
  "Частично оплачено",
  "Оплачено",
];

const roleOptions: Array<FilterValue<UserRole>> = ["Все", "Менеджер", "Логист", "Бухгалтер", "Финансист"];
const currencyOptions: Array<FilterValue<PaymentRequest["currency"]>> = ["Все", "RUB", "USD", "EUR", "CNY"];

export function App() {
  const [selected, setSelected] = useState<PaymentRequest | null>(requests[1]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState<"approve" | "reject" | "revision" | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [requestStatusFilter, setRequestStatusFilter] = useState<FilterValue<RequestStatus>>("Все");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<FilterValue<PaymentStatus>>("Все");
  const [roleFilter, setRoleFilter] = useState<FilterValue<UserRole>>("Все");
  const [currencyFilter, setCurrencyFilter] = useState<FilterValue<PaymentRequest["currency"]>>("Все");
  const [messageApi, contextHolder] = message.useMessage();

  const filteredRows = useMemo(() => {
    const normalizedSearch = searchValue.trim().toLowerCase();
    return requests.filter((item) => {
      const matchesSearch =
        !normalizedSearch ||
        item.id.toLowerCase().includes(normalizedSearch) ||
        item.counterparty.toLowerCase().includes(normalizedSearch) ||
        item.inn.includes(normalizedSearch);
      const matchesRequestStatus =
        requestStatusFilter === "Все" || item.requestStatus === requestStatusFilter;
      const matchesPaymentStatus =
        paymentStatusFilter === "Все" || item.paymentStatus === paymentStatusFilter;
      const matchesRole = roleFilter === "Все" || item.creatorRole === roleFilter;
      const matchesCurrency = currencyFilter === "Все" || item.currency === currencyFilter;

      return matchesSearch && matchesRequestStatus && matchesPaymentStatus && matchesRole && matchesCurrency;
    });
  }, [currencyFilter, paymentStatusFilter, requestStatusFilter, roleFilter, searchValue]);

  const calendarRows = useMemo(
    () =>
      requests
        .filter((item) => item.requestStatus === "Одобрена" && item.paymentStatus !== "Оплачено")
        .map((item) => ({
          key: item.id,
          id: item.id,
          counterparty: item.counterparty,
          amount: item.amount,
          currency: item.currency,
          paymentDate: getPaymentDate(item),
          paymentStatus: item.paymentStatus,
          paidAmount: item.paidAmount,
          overdue: isOverdue(item),
          source: item.linkedPaymentIds.length ? item.linkedPaymentIds.join(", ") : "Заявка без платежа",
        }))
        .sort((a, b) => Number(b.overdue) - Number(a.overdue)),
    [],
  );

  const overdueRows = useMemo(() => calendarRows.filter((item) => item.overdue), [calendarRows]);

  const selectedPayments = useMemo(
    () => (selected ? manualPayments.filter((item) => item.requestId === selected.id) : []),
    [selected],
  );

  const requestColumns: ColumnsType<PaymentRequest> = [
    {
      title: "ID",
      dataIndex: "id",
      width: 158,
      render: (value) => <Text copyable>{value}</Text>,
    },
    {
      title: "Инициатор",
      dataIndex: "creator",
      width: 170,
      render: (_, row) => (
        <Space direction="vertical" size={0}>
          <Text strong>{row.creator}</Text>
          <Text type="secondary">{row.creatorRole}</Text>
        </Space>
      ),
    },
    {
      title: "Контрагент",
      dataIndex: "counterparty",
      width: 260,
      ellipsis: true,
      render: (value, row) => (
        <Space direction="vertical" size={0}>
          <Tooltip title={value}>
            <Text strong ellipsis className="singleLine">
              {value}
            </Text>
          </Tooltip>
          <Text type="secondary">ИНН {row.inn}</Text>
        </Space>
      ),
    },
    {
      title: "Сумма",
      dataIndex: "amount",
      width: 145,
      align: "right",
      render: (value, row) => <Text strong>{formatAmount(value, row.currency)}</Text>,
    },
    { title: "Дата платежа", dataIndex: "requestedPaymentDate", width: 128 },
    {
      title: "Статус заявки",
      dataIndex: "requestStatus",
      width: 150,
      render: (value: RequestStatus) => <Tag color={requestStatusColor[value]}>{value}</Tag>,
    },
    {
      title: "Статус оплаты",
      dataIndex: "paymentStatus",
      width: 160,
      render: (value: PaymentStatus) => <Tag color={paymentStatusColor[value]}>{value}</Tag>,
    },
    {
      title: "Просрочка",
      key: "overdue",
      width: 130,
      render: (_, row) =>
        isOverdue(row) ? (
          <Tag icon={<WarningOutlined />} color="error">
            Просрочено
          </Tag>
        ) : (
          <Text type="secondary">нет</Text>
        ),
    },
    {
      title: "Оплачено",
      dataIndex: "paidAmount",
      width: 145,
      align: "right",
      render: (value, row) => <Text>{formatAmount(value, row.currency)}</Text>,
    },
    {
      title: "Файлы",
      dataIndex: "fileNames",
      width: 120,
      render: (files: string[]) =>
        files.length ? <Tag icon={<FileTextOutlined />}>{files.length}</Tag> : <Text type="secondary">нет</Text>,
    },
    {
      title: "Основание",
      dataIndex: "basis",
      width: 340,
      ellipsis: true,
      render: (value) => (
        <Tooltip title={value}>
          <span>{value}</span>
        </Tooltip>
      ),
    },
    {
      title: "",
      key: "actions",
      width: 100,
      render: (_, row) => (
        <Button
          size="small"
          onClick={(event) => {
            event.stopPropagation();
            setSelected(row);
            setDrawerOpen(true);
          }}
        >
          Открыть
        </Button>
      ),
    },
  ];

  const decisionTitle = {
    approve: "Одобрить заявку",
    reject: "Отклонить заявку",
    revision: "Вернуть на доработку",
  };

  const decisionAction = () => {
    if (!decisionOpen || !selected) return;
    const result = {
      approve: "одобрена. Статус оплаты установлен: Не оплачено",
      reject: "отклонена",
      revision: "возвращена на доработку",
    }[decisionOpen];
    messageApi.success(`Заявка ${selected.id} ${result}.`);
    setDecisionOpen(null);
  };

  const attachPaymentAction = () => {
    if (!selected) return;
    messageApi.success(`Платеж создан и прикреплен к заявке ${selected.id}. Статус оплаты пересчитан.`);
    setAttachOpen(false);
  };

  return (
    <ConfigProvider
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: "#58B07A",
          colorLink: "#58B07A",
          borderRadius: 6,
          fontSize: 13,
        },
        components: {
          Table: { cellPaddingBlockSM: 7, cellPaddingInlineSM: 8 },
          Card: { paddingLG: 16 },
        },
      }}
    >
      {contextHolder}
      <Layout className="appShell">
        <Sider width={232} theme="light" className="sideNav">
          <div className="brand">
            <WalletOutlined />
            <span>СУП</span>
          </div>
          <Menu
            mode="inline"
            defaultSelectedKeys={["workspace"]}
            items={[
              { key: "workspace", icon: <FileTextOutlined />, label: "Рабочая страница" },
              { key: "requests", icon: <InboxOutlined />, label: "Все заявки" },
              { key: "approval", icon: <AuditOutlined />, label: "Очередь финансиста" },
              { key: "calendar", icon: <CalendarOutlined />, label: "Платежный календарь" },
            ]}
          />
        </Sider>
        <Layout>
          <Header className="stickyHeader">
            <Space direction="vertical" size={0}>
              <Text type="secondary">СУП / заявки на платеж</Text>
              <Title level={4} className="pageTitle">
                Рабочая страница менеджера и финансиста
              </Title>
            </Space>
            <Space>
              <Tag color="processing">{requests.length} заявок в демо</Tag>
              <Button type="primary" icon={<PlusOutlined />}>
                Новая заявка
              </Button>
            </Space>
          </Header>

          <Content className="content">
            <Alert
              className="overdueAlert"
              type="error"
              showIcon
              icon={<WarningOutlined />}
              message="Просроченные заявки"
              description={
                overdueRows.length ? (
                  <Space wrap>
                    {overdueRows.map((item) => (
                      <Tag key={item.id} color="error">
                        {item.id} · {item.paymentDate} · {formatAmount(item.amount, item.currency)}
                      </Tag>
                    ))}
                  </Space>
                ) : (
                  "Нет просроченных заявок"
                )
              }
            />

            <Row gutter={12} className="statsRow">
              <Col flex="1">
                <section className="metricBox">
                  <Statistic title="Черновики" value={1} suffix="заявка" />
                </section>
              </Col>
              <Col flex="1">
                <section className="metricBox">
                  <Statistic title="На согласовании" value={1} suffix="заявка" />
                </section>
              </Col>
              <Col flex="1">
                <section className="metricBox">
                  <Statistic title="Одобрены" value={5} suffix="заявок" />
                </section>
              </Col>
              <Col flex="1">
                <section className="metricBox">
                  <Statistic title="Не оплачено" value={2} suffix="заявки" />
                </section>
              </Col>
              <Col flex="1">
                <section className="metricBox">
                  <Statistic title="Оплачено/частично" value={2} suffix="заявки" />
                </section>
              </Col>
              <Col flex="1">
                <section className="metricBox metricBoxDanger">
                  <Statistic title="Просрочено" value={1} suffix="заявка" />
                </section>
              </Col>
            </Row>

            <section className="workSection">
              <div className="sectionHeader split">
                <div>
                  <Title level={5}>Список заявок</Title>
                  <Text type="secondary">
                    Одна таблица показывает статус самой заявки и отдельный статус ее оплаты.
                  </Text>
                </div>
                <Space>
                  <Button icon={<ReloadOutlined />}>Обновить</Button>
                  <Button type="primary" icon={<PlusOutlined />}>
                    Создать заявку
                  </Button>
                </Space>
              </div>

              <div className="filterGrid">
                <Input
                  prefix={<SearchOutlined />}
                  placeholder="ID, контрагент, ИНН"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                />
                <Select
                  value={requestStatusFilter}
                  onChange={setRequestStatusFilter}
                  options={requestStatusOptions.map((value) => ({ value, label: `Статус заявки: ${value}` }))}
                />
                <Select
                  value={paymentStatusFilter}
                  onChange={setPaymentStatusFilter}
                  options={paymentStatusOptions.map((value) => ({ value, label: `Статус оплаты: ${value}` }))}
                />
                <Select
                  value={roleFilter}
                  onChange={setRoleFilter}
                  options={roleOptions.map((value) => ({ value, label: `Роль: ${value}` }))}
                />
                <Select
                  value={currencyFilter}
                  onChange={setCurrencyFilter}
                  options={currencyOptions.map((value) => ({ value, label: `Валюта: ${value}` }))}
                />
                <DatePicker className="fullWidth" placeholder="Дата платежа" />
              </div>

              <Table
                size="small"
                rowKey="id"
                dataSource={filteredRows}
                pagination={false}
                scroll={{ x: 1700 }}
                columns={requestColumns}
                rowClassName={(row) => (row.id === selected?.id ? "selectedRow" : "")}
                onRow={(row) => ({
                  tabIndex: 0,
                  onClick: () => {
                    setSelected(row);
                    setDrawerOpen(true);
                  },
                })}
              />
            </section>

            <Row gutter={12}>
              <Col xs={24} xl={12}>
                <section className="workSection equalHeight">
                  <div className="sectionHeader split">
                    <div>
                      <Title level={5}>Создание заявки</Title>
                      <Text type="secondary">
                        Создать заявку может любой авторизованный пользователь: менеджер, логист, бухгалтер или финансист.
                      </Text>
                    </div>
                    <Space>
                      <Button icon={<SaveOutlined />}>Сохранить черновик</Button>
                      <Button type="primary" icon={<SendOutlined />}>
                        Отправить
                      </Button>
                    </Space>
                  </div>
                  <Form
                    layout="vertical"
                    className="paymentForm"
                    initialValues={{
                      creatorRole: "Менеджер",
                      creator: "Анна Петрова",
                      counterparty: "ООО Север Логистик",
                      amount: 1284500,
                      currency: "RUB",
                      paymentType: "Накладные расходы",
                      basis: "Счет N 184/05 за перевозку оборудования",
                      comment: "Оплата нужна до конца недели, чтобы не сдвинуть отгрузку.",
                    }}
                  >
                    <Row gutter={12}>
                      <Col span={7}>
                        <Form.Item label="Роль инициатора" name="creatorRole" required>
                          <Select options={roleOptions.filter((item) => item !== "Все").map((value) => ({ value, label: value }))} />
                        </Form.Item>
                      </Col>
                      <Col span={7}>
                        <Form.Item label="Инициатор" name="creator" required>
                          <Input />
                        </Form.Item>
                      </Col>
                      <Col span={10}>
                        <Form.Item label="Контрагент из Bitrix" name="counterparty" required>
                          <Select showSearch options={counterparties.map((value) => ({ value, label: value }))} />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={12}>
                      <Col span={7}>
                        <Form.Item label="Сумма заявки" name="amount" required>
                          <InputNumber min={0.01} precision={2} className="fullWidth" />
                        </Form.Item>
                      </Col>
                      <Col span={5}>
                        <Form.Item label="Валюта заявки" name="currency" required>
                          <Select options={currencyOptions.filter((item) => item !== "Все").map((value) => ({ value, label: value }))} />
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item label="Дата платежа" name="date" required>
                          <DatePicker className="fullWidth" placeholder="Выберите дату" />
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item label="Тип платежа" name="paymentType" required>
                          <Select options={[{ value: "Накладные расходы", label: "Накладные расходы" }]} />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Form.Item label="Основание" name="basis" required>
                      <Input />
                    </Form.Item>
                    <Form.Item label="Комментарий" name="comment" required>
                      <Input />
                    </Form.Item>
                    <Form.Item label="Файлы (необязательно)">
                      <Upload
                        beforeUpload={() => false}
                        multiple
                        defaultFileList={[{ uid: "1", name: "invoice_184_05.pdf", status: "done" }]}
                      >
                        <Button icon={<FileTextOutlined />}>Прикрепить файлы</Button>
                      </Upload>
                    </Form.Item>
                    <Alert
                      showIcon
                      type="info"
                      message="При сохранении без отправки заявка получает статус Черновик. После отправки статус заявки становится На согласовании, а статус оплаты пока не меняется."
                    />
                  </Form>
                </section>
              </Col>

              <Col xs={24} xl={12}>
                <section className="workSection equalHeight">
                  <div className="sectionHeader split">
                    <div>
                      <Title level={5}>Ручной платеж финансиста</Title>
                      <Text type="secondary">
                        Сейчас финансист создает платеж вручную и прикрепляет его к заявке. Позже платеж придет из интеграции.
                      </Text>
                    </div>
                    <Button type="primary" icon={<LinkOutlined />} onClick={() => setAttachOpen(true)}>
                      Прикрепить платеж
                    </Button>
                  </div>
                  <Form
                    layout="vertical"
                    className="paymentForm"
                    initialValues={{
                      requestId: "PAY-2026-0512-002",
                      paymentId: "PMT-2026-0009",
                      amount: 340000,
                      currency: "USD",
                      status: "Запланирован",
                    }}
                  >
                    <Row gutter={12}>
                      <Col span={8}>
                        <Form.Item label="Заявка" name="requestId" required>
                          <Select options={requests.filter((item) => item.requestStatus === "Одобрена").map((item) => ({ value: item.id, label: item.id }))} />
                        </Form.Item>
                      </Col>
                      <Col span={8}>
                        <Form.Item label="ID платежа" name="paymentId" required>
                          <Input />
                        </Form.Item>
                      </Col>
                      <Col span={8}>
                        <Form.Item label="Статус оплаты" name="status" required>
                          <Select options={paymentStatusOptions.filter((item) => item !== "Все").map((value) => ({ value, label: value }))} />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={12}>
                      <Col span={8}>
                        <Form.Item label="Сумма платежа" name="amount" required>
                          <InputNumber min={0.01} precision={2} className="fullWidth" />
                        </Form.Item>
                      </Col>
                      <Col span={5}>
                        <Form.Item label="Валюта платежа" name="currency" required>
                          <Select options={currencyOptions.filter((item) => item !== "Все").map((value) => ({ value, label: value }))} />
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item label="Плановая дата" name="plannedDate" required>
                          <DatePicker className="fullWidth" />
                        </Form.Item>
                      </Col>
                      <Col span={5}>
                        <Form.Item label="Дата оплаты" name="actualDate">
                          <DatePicker className="fullWidth" />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Alert
                      showIcon
                      type="success"
                      message="Если сумма платежей меньше суммы заявки, статус оплаты становится Частично оплачено. Если сумма закрыта полностью, статус оплаты становится Оплачено."
                    />
                  </Form>

                  <Table
                    size="small"
                    rowKey="id"
                    className="embeddedTable"
                    dataSource={manualPayments}
                    pagination={false}
                    columns={[
                      { title: "Платеж", dataIndex: "id", width: 130 },
                      { title: "Заявка", dataIndex: "requestId", width: 150 },
                      {
                        title: "Сумма",
                        dataIndex: "amount",
                        width: 130,
                        align: "right",
                        render: (value, row) => <Text>{formatAmount(value, row.currency)}</Text>,
                      },
                      {
                        title: "Статус",
                        dataIndex: "status",
                        width: 150,
                        render: (value: PaymentStatus) => <Tag color={paymentStatusColor[value]}>{value}</Tag>,
                      },
                    ]}
                  />
                </section>
              </Col>
            </Row>

            <section className="workSection">
              <div className="sectionHeader split">
                <div>
                  <Title level={5}>Платежный календарь</Title>
                  <Text type="secondary">
                    Активный план оплат: сюда попадают только одобренные заявки, которые еще не оплачены полностью. Просроченные остаются в календаре и подсвечиваются до закрытия оплаты.
                  </Text>
                </div>
                <Tag icon={<CalendarOutlined />} color="success">
                  {calendarRows.length} записи в календаре
                </Tag>
              </div>
              <Table
                size="small"
                rowKey="id"
                dataSource={calendarRows}
                pagination={false}
                columns={[
                  {
                    title: "Дата платежа",
                    dataIndex: "paymentDate",
                    width: 150,
                    render: (value, row) => (
                      <Space size={4}>
                        <Text type={row.overdue ? "danger" : undefined} strong={row.overdue}>
                          {value}
                        </Text>
                        {row.overdue ? <WarningOutlined className="dangerIcon" /> : null}
                      </Space>
                    ),
                  },
                  { title: "Заявка", dataIndex: "id", width: 170 },
                  { title: "Контрагент", dataIndex: "counterparty", ellipsis: true },
                  {
                    title: "Сумма заявки",
                    dataIndex: "amount",
                    width: 160,
                    align: "right",
                    render: (value, row) => <Text strong>{formatAmount(value, row.currency)}</Text>,
                  },
                  {
                    title: "Оплачено",
                    dataIndex: "paidAmount",
                    width: 145,
                    align: "right",
                    render: (value, row) => <Text>{formatAmount(value, row.currency)}</Text>,
                  },
                  {
                    title: "Статус оплаты",
                    dataIndex: "paymentStatus",
                    width: 160,
                    render: (value: PaymentStatus) => <Tag color={paymentStatusColor[value]}>{value}</Tag>,
                  },
                  {
                    title: "Состояние",
                    dataIndex: "overdue",
                    width: 140,
                    render: (value: boolean) =>
                      value ? (
                        <Tag icon={<WarningOutlined />} color="error">
                          Просрочено
                        </Tag>
                      ) : (
                        <Tag color="success">В плане</Tag>
                      ),
                  },
                  { title: "Источник платежа", dataIndex: "source", width: 190 },
                ]}
                rowClassName={(row) => (row.overdue ? "overdueRow" : "")}
              />
            </section>
          </Content>
        </Layout>
      </Layout>

      <Drawer
        title={
          <Space>
            <span>{selected?.id}</span>
            {selected && <Tag color={requestStatusColor[selected.requestStatus]}>{selected.requestStatus}</Tag>}
            {selected && <Tag color={paymentStatusColor[selected.paymentStatus]}>{selected.paymentStatus}</Tag>}
          </Space>
        }
        width={700}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={
          <Space>
            <Button
              icon={<EditOutlined />}
              disabled={selected?.requestStatus !== "На доработке"}
            >
              Редактировать
            </Button>
            <Button
              icon={<ReloadOutlined />}
              disabled={selected?.requestStatus !== "На согласовании"}
              onClick={() => setDecisionOpen("revision")}
            >
              На доработку
            </Button>
            <Button
              danger
              icon={<CloseCircleOutlined />}
              disabled={selected?.requestStatus !== "На согласовании"}
              onClick={() => setDecisionOpen("reject")}
            >
              Отклонить
            </Button>
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              disabled={selected?.requestStatus !== "На согласовании"}
              onClick={() => setDecisionOpen("approve")}
            >
              Одобрить
            </Button>
          </Space>
        }
      >
        {selected && (
          <Space direction="vertical" size={12} className="drawerStack">
            <Alert
              showIcon
              type={selected.requestStatus === "На согласовании" ? "info" : "success"}
              message={
                selected.requestStatus === "На согласовании"
                  ? "Заявка ожидает решения финансиста."
                  : isOverdue(selected)
                    ? "Заявка просрочена: плановая дата платежа прошла, оплата не закрыта."
                  : `Статус заявки: ${selected.requestStatus}. Статус оплаты: ${selected.paymentStatus}.`
              }
            />
            <Descriptions size="small" bordered column={1}>
              <Descriptions.Item label="Инициатор">
                {selected.creator}, {selected.creatorRole}
              </Descriptions.Item>
              <Descriptions.Item label="Контрагент">
                <Text strong>{selected.counterparty}</Text>
                <br />
                <Text type="secondary">ИНН {selected.inn}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Сумма заявки">{formatAmount(selected.amount, selected.currency)}</Descriptions.Item>
              <Descriptions.Item label="Валюта заявки">{selected.currency}</Descriptions.Item>
              <Descriptions.Item label="Дата платежа">{selected.requestedPaymentDate}</Descriptions.Item>
              {selected.approvedPaymentDate && (
                <Descriptions.Item label="Дата после согласования">{selected.approvedPaymentDate}</Descriptions.Item>
              )}
              <Descriptions.Item label="Оплачено">{formatAmount(selected.paidAmount, selected.currency)}</Descriptions.Item>
              <Descriptions.Item label="Основание">{selected.basis}</Descriptions.Item>
              <Descriptions.Item label="Комментарий">{selected.comment}</Descriptions.Item>
              <Descriptions.Item label="Файлы">
                {selected.fileNames.length ? (
                  <Space size={6} wrap>
                    {selected.fileNames.map((fileName) => (
                      <Button key={fileName} size="small" icon={<FileTextOutlined />}>
                        {fileName}
                      </Button>
                    ))}
                  </Space>
                ) : (
                  <Text type="secondary">Файлы не приложены</Text>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Прикрепленные платежи">
                {selected.linkedPaymentIds.length ? selected.linkedPaymentIds.join(", ") : "Нет"}
              </Descriptions.Item>
            </Descriptions>

            {selected.requestStatus === "Одобрена" && (
              <Button type="primary" icon={<LinkOutlined />} onClick={() => setAttachOpen(true)}>
                Создать или прикрепить платеж
              </Button>
            )}

            {selected.requestStatus === "На доработке" && (
              <Alert
                showIcon
                type="warning"
                message="После возврата на доработку инициатор редактирует заявку целиком в том же ID и повторно отправляет ее на согласование."
              />
            )}

            {selectedPayments.length > 0 && (
              <Table
                size="small"
                rowKey="id"
                dataSource={selectedPayments}
                pagination={false}
                columns={[
                  { title: "Платеж", dataIndex: "id" },
                  {
                    title: "Сумма",
                    dataIndex: "amount",
                    align: "right",
                    render: (value, row) => <Text>{formatAmount(value, row.currency)}</Text>,
                  },
                  {
                    title: "Статус",
                    dataIndex: "status",
                    render: (value: PaymentStatus) => <Tag color={paymentStatusColor[value]}>{value}</Tag>,
                  },
                  { title: "Дата оплаты", dataIndex: "actualDate", render: (value) => value || "план" },
                ]}
              />
            )}
          </Space>
        )}
      </Drawer>

      <Modal
        title={decisionOpen ? decisionTitle[decisionOpen] : ""}
        open={Boolean(decisionOpen)}
        okText="Сохранить решение"
        cancelText="Отмена"
        okButtonProps={{ danger: decisionOpen === "reject" }}
        onCancel={() => setDecisionOpen(null)}
        onOk={decisionAction}
      >
        <Form layout="vertical">
          {decisionOpen === "approve" && (
            <Alert
              showIcon
              type="success"
              message="После одобрения статус заявки становится Одобрена, а статус оплаты автоматически устанавливается Не оплачено."
              className="modalAlert"
            />
          )}
          {decisionOpen === "approve" && (
            <Row gutter={12}>
              <Col span={14}>
                <Form.Item label="Актуальная дата платежа">
                  <DatePicker className="fullWidth" placeholder="Финансист может изменить дату" />
                </Form.Item>
              </Col>
              <Col span={10}>
                <Form.Item label="Валюта заявки">
                  <Select defaultValue={selected?.currency ?? "RUB"} options={currencyOptions.filter((item) => item !== "Все").map((value) => ({ value, label: value }))} />
                </Form.Item>
              </Col>
            </Row>
          )}
          {decisionOpen === "revision" && (
            <Alert
              showIcon
              type="warning"
              message="Инициатор сможет изменить заявку целиком в рамках того же ID и повторно отправить ее финансисту."
              className="modalAlert"
            />
          )}
          <Form.Item
            label={decisionOpen === "approve" ? "Комментарий финансиста" : "Комментарий к решению"}
            required={decisionOpen !== "approve"}
          >
            <Input.TextArea
              rows={4}
              placeholder={
                decisionOpen === "reject"
                  ? "Например: нет основания для оплаты"
                  : decisionOpen === "revision"
                    ? "Например: уточните сумму и замените счет"
                    : "Например: оплату планируем на 18.05.2026"
              }
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Создать и прикрепить платеж"
        open={attachOpen}
        okText="Создать и прикрепить"
        cancelText="Отмена"
        onCancel={() => setAttachOpen(false)}
        onOk={attachPaymentAction}
      >
        <Form
          layout="vertical"
          initialValues={{
            requestId: selected?.id ?? "PAY-2026-0512-002",
            amount: selected?.amount ?? 340000,
            currency: selected?.currency ?? "RUB",
            status: selected?.paymentStatus === "Не оплачено" ? "Запланирован" : selected?.paymentStatus,
          }}
        >
          <Alert
            showIcon
            type="info"
            message="Платеж создается вручную в СУП и связывается с заявкой. На следующем этапе вместо ручного ввода будет подключение к 1С или банковской выгрузке."
            className="modalAlert"
          />
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Заявка" name="requestId" required>
                <Input disabled />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="ID платежа" name="paymentId" required>
                <Input placeholder="PMT-2026-0009" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item label="Сумма платежа" name="amount" required>
                <InputNumber min={0.01} precision={2} className="fullWidth" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item label="Валюта платежа" name="currency" required>
                <Select options={currencyOptions.filter((item) => item !== "Все").map((value) => ({ value, label: value }))} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Статус оплаты" name="status" required>
                <Select options={paymentStatusOptions.filter((item) => item !== "Все").map((value) => ({ value, label: value }))} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item label="Плановая дата" name="plannedDate" required>
                <DatePicker className="fullWidth" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Дата фактической оплаты" name="actualDate">
                <DatePicker className="fullWidth" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </ConfigProvider>
  );
}
