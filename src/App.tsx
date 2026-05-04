import {
  AuditOutlined,
  BankOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileTextOutlined,
  FilterOutlined,
  InboxOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SettingOutlined,
  UploadOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  ConfigProvider,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Flex,
  Form,
  Input,
  InputNumber,
  Layout,
  Menu,
  Modal,
  Result,
  Row,
  Select,
  Segmented,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  Upload,
  message,
  theme,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useMemo, useState } from "react";
import { counterparties, managers, Payment, payments, statusColor } from "./mockData";

const { Header, Sider, Content } = Layout;
const { Text, Title } = Typography;

const money = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatAmount(value: number, currency: Payment["currency"]) {
  return `${money.format(value)} ${currency}`;
}

export function App() {
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(payments[0]);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [statusView, setStatusView] = useState("Все");
  const [demoState, setDemoState] = useState("Рабочий");
  const [messageApi, contextHolder] = message.useMessage();

  const filteredRows = useMemo(() => {
    if (statusView === "Все") return payments;
    return payments.filter((item) => item.status === statusView);
  }, [statusView]);

  const columns: ColumnsType<Payment> = [
    {
      title: "ID",
      dataIndex: "id",
      width: 132,
      fixed: "left",
      render: (value) => <Text copyable>{value}</Text>,
    },
    {
      title: "Контрагент",
      dataIndex: "counterparty",
      width: 250,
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
      title: "Менеджер",
      dataIndex: "manager",
      width: 150,
    },
    {
      title: "Сумма",
      dataIndex: "amount",
      width: 148,
      align: "right",
      render: (value, row) => <Text strong>{formatAmount(value, row.currency)}</Text>,
    },
    {
      title: "Дата платежа",
      dataIndex: "paymentDate",
      width: 132,
    },
    {
      title: "Статус",
      dataIndex: "status",
      width: 132,
      render: (value: Payment["status"]) => <Tag color={statusColor[value]}>{value}</Tag>,
    },
    {
      title: "Риски",
      dataIndex: "riskFlags",
      width: 190,
      render: (flags: string[]) =>
        flags.length ? (
          <Space size={4} wrap>
            {flags.map((flag) => (
              <Tag key={flag} color="warning">
                {flag}
              </Tag>
            ))}
          </Space>
        ) : (
          <Text type="secondary">Нет</Text>
        ),
    },
    {
      title: "Назначение",
      dataIndex: "purpose",
      ellipsis: true,
      width: 300,
      render: (value) => (
        <Tooltip title={value}>
          <span>{value}</span>
        </Tooltip>
      ),
    },
    {
      title: "",
      key: "actions",
      width: 94,
      fixed: "right",
      render: (_, row) => (
        <Button
          size="small"
          onClick={(event) => {
            event.stopPropagation();
            setSelectedPayment(row);
            setDrawerOpen(true);
          }}
        >
          Открыть
        </Button>
      ),
    },
  ];

  const approvePayment = () => {
    messageApi.success(`Платеж ${selectedPayment?.id} согласован`);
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
          Card: { paddingLG: 16 },
          Table: {
            cellPaddingBlockSM: 7,
            cellPaddingInlineSM: 8,
          },
        },
      }}
    >
      {contextHolder}
      <Layout className="appShell">
        <Sider width={232} theme="light" className="sideNav">
          <div className="brand">
            <WalletOutlined />
            <span>Платежи</span>
          </div>
          <Menu
            mode="inline"
            defaultSelectedKeys={["payments"]}
            items={[
              { key: "dashboard", icon: <BankOutlined />, label: "Казначейство" },
              { key: "payments", icon: <FileTextOutlined />, label: "Заявки на платеж" },
              { key: "approval", icon: <AuditOutlined />, label: "Согласование" },
              { key: "archive", icon: <InboxOutlined />, label: "Архив платежей" },
              { key: "settings", icon: <SettingOutlined />, label: "Настройки" },
            ]}
          />
        </Sider>
        <Layout>
          <Header className="stickyHeader">
            <Space direction="vertical" size={0}>
              <Text type="secondary">Система управления платежами</Text>
              <Title level={4} className="pageTitle">
                Заявки на платеж
              </Title>
            </Space>
            <Space size={8}>
              <Tag color="processing">7 на проверке</Tag>
              <Badge count={2} size="small">
                <Button icon={<AuditOutlined />} aria-label="Очередь согласования" />
              </Badge>
              <Button type="primary" icon={<PlusOutlined />}>
                Новый платеж
              </Button>
            </Space>
          </Header>

          <Content className="content">
            <Row gutter={12} className="statsRow">
              <Col span={6}>
                <Card size="small">
                  <Statistic title="К оплате сегодня" value={1653500} precision={2} suffix="RUB" />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="На согласовании" value={7} suffix="заявок" />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="Валютные платежи" value={2} suffix="шт." />
                </Card>
              </Col>
              <Col span={6}>
                <Card size="small">
                  <Statistic title="С рисками" value={4} suffix="шт." />
                </Card>
              </Col>
            </Row>

            <section className="workSection">
              <Flex align="center" justify="space-between" className="sectionHeader">
                <Space direction="vertical" size={0}>
                  <Title level={5}>Создание платежа</Title>
                  <Text type="secondary">Обязательные поля подсвечены правилами формы</Text>
                </Space>
                <Segmented
                  size="small"
                  value={demoState}
                  onChange={setDemoState}
                  options={["Рабочий", "Валидация", "Успех"]}
                />
              </Flex>

              {demoState === "Успех" && (
                <Alert
                  showIcon
                  type="success"
                  message="Заявка PAY-2026-0419 создана и отправлена финансовому контролеру"
                  className="inlineAlert"
                />
              )}

              <Form
                layout="vertical"
                size="middle"
                className="paymentForm"
                initialValues={{
                  manager: "Анна Петрова",
                  counterparty: "ООО Север Логистик Интернешнл",
                  amount: 1284500,
                  currency: "RUB",
                  paymentDate: null,
                  comment:
                    demoState === "Валидация"
                      ? ""
                      : "Просьба провести оплату до 16:00, счет согласован с закупками.",
                }}
              >
                <Row gutter={12}>
                  <Col span={6}>
                    <Form.Item label="Менеджер" name="manager" rules={[{ required: true }]}>
                      <Select options={managers.map((value) => ({ value, label: value }))} />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item label="Контрагент" name="counterparty" rules={[{ required: true }]}>
                      <Select
                        showSearch
                        options={counterparties.map((value) => ({ value, label: value }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={4}>
                    <Form.Item
                      label="Сумма"
                      name="amount"
                      validateStatus={demoState === "Валидация" ? "error" : undefined}
                      help={demoState === "Валидация" ? "Укажите сумму больше 0" : undefined}
                      rules={[{ required: true }]}
                    >
                      <InputNumber min={0} precision={2} className="fullWidth" />
                    </Form.Item>
                  </Col>
                  <Col span={3}>
                    <Form.Item label="Валюта" name="currency" rules={[{ required: true }]}>
                      <Select
                        options={["RUB", "USD", "EUR", "CNY"].map((value) => ({ value, label: value }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col span={5}>
                    <Form.Item
                      label="Дата платежа"
                      name="paymentDate"
                      validateStatus={demoState === "Валидация" ? "error" : undefined}
                      help={demoState === "Валидация" ? "Выберите плановую дату" : undefined}
                      rules={[{ required: true }]}
                    >
                      <DatePicker className="fullWidth" placeholder="Выберите дату" />
                    </Form.Item>
                  </Col>
                </Row>
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item
                      label="Комментарий"
                      name="comment"
                      validateStatus={demoState === "Валидация" ? "error" : undefined}
                      help={demoState === "Валидация" ? "Коротко опишите основание платежа" : undefined}
                      rules={[{ required: true }]}
                    >
                      <Input.TextArea rows={2} showCount maxLength={240} />
                    </Form.Item>
                  </Col>
                  <Col span={7}>
                    <Form.Item
                      label="Файл"
                      name="file"
                      validateStatus={demoState === "Валидация" ? "error" : undefined}
                      help={demoState === "Валидация" ? "Приложите счет или акт" : undefined}
                      rules={[{ required: true }]}
                    >
                      <Upload.Dragger maxCount={1} beforeUpload={() => false} className="compactUpload">
                        <UploadOutlined />
                        <span>Перетащите файл или выберите</span>
                      </Upload.Dragger>
                    </Form.Item>
                  </Col>
                  <Col span={5} className="formActions">
                    <Space>
                      <Button>Сохранить черновик</Button>
                      <Button type="primary" disabled={demoState === "Валидация"}>
                        Отправить
                      </Button>
                    </Space>
                  </Col>
                </Row>
              </Form>
            </section>

            <section className="workSection">
              <Flex align="center" justify="space-between" className="sectionHeader">
                <Space direction="vertical" size={0}>
                  <Title level={5}>Реестр платежей</Title>
                  <Text type="secondary">Нажмите на строку, чтобы открыть детальную информацию</Text>
                </Space>
                <Space.Compact>
                  <Input prefix={<SearchOutlined />} placeholder="ID, контрагент, ИНН" className="searchInput" />
                  <Button icon={<FilterOutlined />}>Фильтры</Button>
                  <Button icon={<ReloadOutlined />} aria-label="Обновить" />
                </Space.Compact>
              </Flex>

              <Flex align="center" justify="space-between" className="tableToolbar">
                <Segmented
                  size="small"
                  value={statusView}
                  onChange={setStatusView}
                  options={["Все", "На проверке", "Согласован", "Отклонен", "Черновик", "Оплачен"]}
                />
                <Text type="secondary">Показано {filteredRows.length} из {payments.length}</Text>
              </Flex>

              {demoState === "Рабочий" ? (
                <Table
                  size="small"
                  rowKey="id"
                  dataSource={filteredRows}
                  pagination={{ pageSize: 5, showSizeChanger: false, showTotal: (total) => `${total} записей` }}
                  scroll={{ x: 1420 }}
                  columns={columns}
                  rowClassName={(row) => (row.id === selectedPayment?.id ? "selectedRow" : "")}
                  onRow={(row) => ({
                    tabIndex: 0,
                    onClick: () => {
                      setSelectedPayment(row);
                      setDrawerOpen(true);
                    },
                    onKeyDown: (event) => {
                      if (event.key === "Enter") {
                        setSelectedPayment(row);
                        setDrawerOpen(true);
                      }
                    },
                  })}
                />
              ) : demoState === "Валидация" ? (
                <Alert
                  showIcon
                  type="error"
                  message="Ошибка загрузки реестра"
                  description="Сервис платежей временно недоступен. Состояние показывает место ошибки и повторное действие."
                  action={<Button size="small">Повторить</Button>}
                />
              ) : (
                <Empty description="Нет платежей по выбранному фильтру" />
              )}
            </section>
          </Content>
        </Layout>
      </Layout>

      <Drawer
        title={
          <Space>
            <span>{selectedPayment?.id}</span>
            {selectedPayment && <Tag color={statusColor[selectedPayment.status]}>{selectedPayment.status}</Tag>}
          </Space>
        }
        width={620}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={
          <Space>
            <Button
              danger
              icon={<CloseCircleOutlined />}
              disabled={selectedPayment?.status !== "На проверке"}
              onClick={() => setRejectOpen(true)}
            >
              Отклонить
            </Button>
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              disabled={selectedPayment?.status !== "На проверке"}
              onClick={approvePayment}
            >
              Принять
            </Button>
          </Space>
        }
      >
        {selectedPayment ? (
          <Space direction="vertical" size={12} className="drawerStack">
            <Alert
              showIcon
              type={selectedPayment.riskFlags.length ? "warning" : "info"}
              message={
                selectedPayment.riskFlags.length
                  ? `Требуется проверить: ${selectedPayment.riskFlags.join(", ")}`
                  : "Критичных замечаний по платежу нет"
              }
            />
            <Tabs
              defaultActiveKey="details"
              items={[
                {
                  key: "details",
                  label: "Детали",
                  children: (
                    <Descriptions size="small" bordered column={1}>
                      <Descriptions.Item label="Менеджер">{selectedPayment.manager}</Descriptions.Item>
                      <Descriptions.Item label="Контрагент">
                        <Text strong>{selectedPayment.counterparty}</Text>
                        <br />
                        <Text type="secondary">ИНН {selectedPayment.inn}</Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="Договор">{selectedPayment.contract}</Descriptions.Item>
                      <Descriptions.Item label="Сумма">
                        {formatAmount(selectedPayment.amount, selectedPayment.currency)}
                      </Descriptions.Item>
                      <Descriptions.Item label="Дата платежа">{selectedPayment.paymentDate}</Descriptions.Item>
                      <Descriptions.Item label="Согласующий">{selectedPayment.approver}</Descriptions.Item>
                      <Descriptions.Item label="Назначение">{selectedPayment.purpose}</Descriptions.Item>
                      <Descriptions.Item label="Комментарий">{selectedPayment.comment}</Descriptions.Item>
                      <Descriptions.Item label="Файл">
                        {selectedPayment.fileName ? (
                          <Button size="small" icon={<FileTextOutlined />}>
                            {selectedPayment.fileName}
                          </Button>
                        ) : (
                          <Text type="danger">Файл не приложен</Text>
                        )}
                      </Descriptions.Item>
                    </Descriptions>
                  ),
                },
                {
                  key: "history",
                  label: "История",
                  children: (
                    <Space direction="vertical" size={8} className="drawerStack">
                      <Alert showIcon type="success" message="04.05.2026 10:42 - заявка создана менеджером" />
                      <Alert showIcon type="info" message="04.05.2026 10:48 - назначен финансовый контролер" />
                      <Alert showIcon type="warning" message="04.05.2026 10:51 - найден новый банковский счет" />
                    </Space>
                  ),
                },
              ]}
            />
          </Space>
        ) : (
          <Result status="404" title="Платеж не выбран" />
        )}
      </Drawer>

      <Modal
        title={`Отклонить ${selectedPayment?.id}`}
        open={rejectOpen}
        okText="Отклонить"
        okButtonProps={{ danger: true }}
        cancelText="Отмена"
        onCancel={() => setRejectOpen(false)}
        onOk={() => {
          setRejectOpen(false);
          messageApi.warning(`Платеж ${selectedPayment?.id} отклонен`);
        }}
      >
        <Form layout="vertical">
          <Form.Item label="Причина отклонения" required>
            <Input.TextArea rows={4} placeholder="Например: сумма в счете отличается от суммы заявки" />
          </Form.Item>
        </Form>
      </Modal>
    </ConfigProvider>
  );
}
