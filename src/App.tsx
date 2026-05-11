import {
  AuditOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileTextOutlined,
  FormOutlined,
  InboxOutlined,
  PlusOutlined,
  SearchOutlined,
  SendOutlined,
  SyncOutlined,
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
import { counterparties, PaymentRequest, requests, RequestStatus, statusColor } from "./mockData";

const { Header, Sider, Content } = Layout;
const { Text, Title } = Typography;

const money = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatAmount(value: number) {
  return `${money.format(value)} RUB`;
}

const flowSteps = [
  { title: "Менеджер", text: "Создает заявку и прикладывает основание" },
  { title: "СУП", text: "Проверяет обязательные поля и ставит статус На согласовании" },
  { title: "Финансист", text: "Проверяет сумму, контрагента, дату и файл" },
  { title: "Решение", text: "Одобрить, отклонить или вернуть на доработку" },
  { title: "Уведомление", text: "Менеджер получает результат и комментарий" },
];

export function App() {
  const [selected, setSelected] = useState<PaymentRequest | null>(requests[0]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [decisionOpen, setDecisionOpen] = useState<"approve" | "reject" | "revision" | null>(null);
  const [statusFilter, setStatusFilter] = useState<RequestStatus | "Все">("Все");
  const [messageApi, contextHolder] = message.useMessage();

  const filteredRows = useMemo(() => {
    if (statusFilter === "Все") return requests;
    return requests.filter((item) => item.status === statusFilter);
  }, [statusFilter]);

  const columns: ColumnsType<PaymentRequest> = [
    {
      title: "ID",
      dataIndex: "id",
      width: 154,
      fixed: "left",
      render: (value) => <Text copyable>{value}</Text>,
    },
    {
      title: "Контрагент",
      dataIndex: "counterparty",
      width: 240,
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
    { title: "Менеджер", dataIndex: "manager", width: 145 },
    {
      title: "Сумма",
      dataIndex: "amount",
      width: 140,
      align: "right",
      render: (value) => <Text strong>{formatAmount(value)}</Text>,
    },
    { title: "Дата платежа", dataIndex: "requestedPaymentDate", width: 130 },
    {
      title: "Статус",
      dataIndex: "status",
      width: 150,
      render: (value: RequestStatus) => <Tag color={statusColor[value]}>{value}</Tag>,
    },
    {
      title: "Основание",
      dataIndex: "basis",
      width: 360,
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
      fixed: "right",
      width: 96,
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
      approve: "одобрена",
      reject: "отклонена",
      revision: "возвращена на доработку",
    }[decisionOpen];
    messageApi.success(`Заявка ${selected.id} ${result}. Менеджер получил уведомление.`);
    setDecisionOpen(null);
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
            defaultSelectedKeys={["story"]}
            items={[
              { key: "story", icon: <FormOutlined />, label: "User Story" },
              { key: "requests", icon: <FileTextOutlined />, label: "Заявки" },
              { key: "approval", icon: <AuditOutlined />, label: "Согласование" },
              { key: "archive", icon: <InboxOutlined />, label: "Архив решений" },
            ]}
          />
        </Sider>
        <Layout>
          <Header className="stickyHeader">
            <Space direction="vertical" size={0}>
              <Text type="secondary">СУП / первый сценарий согласования</Text>
              <Title level={4} className="pageTitle">
                Менеджер создает заявку, финансист принимает решение
              </Title>
            </Space>
            <Space>
              <Tag color="processing">4 заявки в демо</Tag>
              <Button type="primary" icon={<PlusOutlined />}>
                Новая заявка
              </Button>
            </Space>
          </Header>

          <Content className="content">
            <Row gutter={12} className="statsRow">
              <Col span={6}>
                <section className="metricBox">
                  <Statistic title="На согласовании" value={1} suffix="заявка" />
                </section>
              </Col>
              <Col span={6}>
                <section className="metricBox">
                  <Statistic title="Одобрено" value={1} suffix="заявка" />
                </section>
              </Col>
              <Col span={6}>
                <section className="metricBox">
                  <Statistic title="На доработке" value={1} suffix="заявка" />
                </section>
              </Col>
              <Col span={6}>
                <section className="metricBox">
                  <Statistic title="Отклонено" value={1} suffix="заявка" />
                </section>
              </Col>
            </Row>

            <section className="workSection">
              <div className="sectionHeader">
                <div>
                  <Title level={5}>User Story: создание и согласование заявки</Title>
                  <Text type="secondary">
                    Как менеджер, я хочу передать платеж финансисту в едином контуре, чтобы платеж был виден,
                    проверен и получил формальное решение.
                  </Text>
                </div>
              </div>
              <Row gutter={12}>
                <Col span={8}>
                  <div className="storyPanel">
                    <Text strong>Менеджер</Text>
                    <p>Заполняет контрагента, сумму, дату платежа, основание, комментарий и файл.</p>
                    <Tag icon={<SendOutlined />} color="processing">
                      Статус после отправки: На согласовании
                    </Tag>
                  </div>
                </Col>
                <Col span={8}>
                  <div className="storyPanel">
                    <Text strong>СУП</Text>
                    <p>Проверяет обязательные поля, создает запись, уведомляет финансового менеджера.</p>
                    <Tag icon={<SyncOutlined />} color="default">
                      Источник контрагента: Bitrix
                    </Tag>
                  </div>
                </Col>
                <Col span={8}>
                  <div className="storyPanel">
                    <Text strong>Финансист</Text>
                    <p>Согласует, отклоняет или возвращает заявку на доработку с обязательным комментарием.</p>
                    <Tag icon={<CheckCircleOutlined />} color="success">
                      Решение фиксируется в истории
                    </Tag>
                  </div>
                </Col>
              </Row>
            </section>

            <section className="workSection">
              <div className="sectionHeader">
                <div>
                  <Title level={5}>Блок-схема сценария</Title>
                  <Text type="secondary">Основной поток и развилки решения финансиста.</Text>
                </div>
              </div>
              <div className="flow">
                {flowSteps.map((step, index) => (
                  <div className="flowItem" key={step.title}>
                    <div className="flowCard">
                      <Text strong>{step.title}</Text>
                      <span>{step.text}</span>
                    </div>
                    {index < flowSteps.length - 1 && <div className="flowArrow">→</div>}
                  </div>
                ))}
              </div>
              <div className="decisionGrid">
                <div className="decision success">Одобрить → статус “Одобрена”</div>
                <div className="decision danger">Отклонить → статус “Отклонена”, комментарий обязателен</div>
                <div className="decision warning">На доработку → комментарий обязателен</div>
              </div>
            </section>

            <section className="workSection">
              <div className="sectionHeader split">
                <div>
                  <Title level={5}>Форма заявки менеджера</Title>
                  <Text type="secondary">Поля, без которых заявка не уходит финансисту.</Text>
                </div>
                <Button type="primary" icon={<SendOutlined />}>
                  Отправить на согласование
                </Button>
              </div>
              <Form
                layout="vertical"
                className="paymentForm"
                initialValues={{
                  manager: "Анна Петрова",
                  counterparty: "ООО Север Логистик",
                  amount: 1284500,
                  paymentType: "Накладные расходы",
                  basis: "Счет N 184/05 за международную перевозку оборудования",
                  comment: "Просьба согласовать оплату до пятницы, чтобы не сдвинуть дату отгрузки.",
                }}
              >
                <Row gutter={12}>
                  <Col span={5}>
                    <Form.Item label="Менеджер" name="manager" required>
                      <Input disabled />
                    </Form.Item>
                  </Col>
                  <Col span={7}>
                    <Form.Item label="Контрагент из Bitrix" name="counterparty" required>
                      <Select showSearch options={counterparties.map((value) => ({ value, label: value }))} />
                    </Form.Item>
                  </Col>
                  <Col span={4}>
                    <Form.Item label="Сумма" name="amount" required>
                      <InputNumber min={0.01} precision={2} className="fullWidth" />
                    </Form.Item>
                  </Col>
                  <Col span={4}>
                    <Form.Item label="Дата платежа" name="date" required>
                      <DatePicker className="fullWidth" placeholder="Выберите дату" />
                    </Form.Item>
                  </Col>
                  <Col span={4}>
                    <Form.Item label="Тип платежа" name="paymentType" required>
                      <Select options={[{ value: "Накладные расходы", label: "Накладные расходы" }]} />
                    </Form.Item>
                  </Col>
                </Row>
                <Row gutter={12}>
                  <Col span={9}>
                    <Form.Item label="Основание" name="basis" required>
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={9}>
                    <Form.Item label="Комментарий" name="comment" required>
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item label="Файл" required>
                      <Upload beforeUpload={() => false} maxCount={1}>
                        <Button icon={<FileTextOutlined />}>invoice_184_05.pdf</Button>
                      </Upload>
                    </Form.Item>
                  </Col>
                </Row>
              </Form>
            </section>

            <section className="workSection">
              <div className="sectionHeader split">
                <div>
                  <Title level={5}>Очередь финансиста</Title>
                  <Text type="secondary">Финансист видит заявки, открывает карточку и принимает решение.</Text>
                </div>
                <Space.Compact>
                  <Input prefix={<SearchOutlined />} placeholder="ID, контрагент, ИНН" className="searchInput" />
                  <Select
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={["Все", "На согласовании", "Одобрена", "Отклонена", "На доработке"].map((value) => ({
                      value,
                      label: value,
                    }))}
                  />
                </Space.Compact>
              </div>
              <Table
                size="small"
                rowKey="id"
                dataSource={filteredRows}
                pagination={false}
                scroll={{ x: 1420 }}
                columns={columns}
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
          </Content>
        </Layout>
      </Layout>

      <Drawer
        title={
          <Space>
            <span>{selected?.id}</span>
            {selected && <Tag color={statusColor[selected.status]}>{selected.status}</Tag>}
          </Space>
        }
        width={640}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={
          <Space>
            <Button
              icon={<SyncOutlined />}
              disabled={selected?.status !== "На согласовании"}
              onClick={() => setDecisionOpen("revision")}
            >
              На доработку
            </Button>
            <Button
              danger
              icon={<CloseCircleOutlined />}
              disabled={selected?.status !== "На согласовании"}
              onClick={() => setDecisionOpen("reject")}
            >
              Отклонить
            </Button>
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              disabled={selected?.status !== "На согласовании"}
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
              type={selected.status === "На согласовании" ? "info" : "success"}
              message={
                selected.status === "На согласовании"
                  ? "Заявка ожидает решения финансового менеджера."
                  : `Решение: ${selected.financeDecision}. ${selected.financeComment ?? ""}`
              }
            />
            <Descriptions size="small" bordered column={1}>
              <Descriptions.Item label="Менеджер">{selected.manager}</Descriptions.Item>
              <Descriptions.Item label="Контрагент">
                <Text strong>{selected.counterparty}</Text>
                <br />
                <Text type="secondary">ИНН {selected.inn}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Сумма">{formatAmount(selected.amount)}</Descriptions.Item>
              <Descriptions.Item label="Запрошенная дата платежа">{selected.requestedPaymentDate}</Descriptions.Item>
              <Descriptions.Item label="Основание">{selected.basis}</Descriptions.Item>
              <Descriptions.Item label="Комментарий менеджера">{selected.comment}</Descriptions.Item>
              <Descriptions.Item label="Файл">
                <Button size="small" icon={<FileTextOutlined />}>
                  {selected.fileName}
                </Button>
              </Descriptions.Item>
            </Descriptions>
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
              message="После одобрения заявка получает статус “Одобрена” и может перейти в платежный календарь."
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
                  ? "Например: сумма в счете отличается от суммы заявки"
                  : decisionOpen === "revision"
                    ? "Например: приложите подписанный счет и уточните основание"
                    : "Например: оплата согласована на запрошенную дату"
              }
            />
          </Form.Item>
        </Form>
      </Modal>
    </ConfigProvider>
  );
}
