import { useState, useEffect } from 'react';
import {
  Row,
  Col,
  Card,
  Table,
  Tag,
  Input,
  Select,
  Button,
  Space,
  Modal,
  message,
  Empty,
  Popconfirm,
  Tooltip,
  Progress,
  Form,
  InputNumber,
  Descriptions,
  Alert,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  DeleteOutlined,
  EyeOutlined,
  DownloadOutlined,
  EnvironmentOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { candidateApi, Candidate, CandidateStats, NoShowPrediction, NoShowRiskLevel } from '../api/candidates';

const { Search } = Input;
const { Option } = Select;

export default function CandidatesPage() {
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [stats, setStats] = useState<CandidateStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [search, setSearch] = useState('');
  const [educationFilter, setEducationFilter] = useState<string | undefined>();
  const [tagFilter, setTagFilter] = useState<string | undefined>();
  const [skillFilter, setSkillFilter] = useState<string | undefined>();
  const [noShowRiskFilter, setNoShowRiskFilter] = useState<NoShowRiskLevel | 'HIGH_PLUS' | 'ALL'>('ALL');
  const [commuteModalVisible, setCommuteModalVisible] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [commuteForm] = Form.useForm();
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [detailCandidate, setDetailCandidate] = useState<Candidate | null>(null);

  const loadData = () => {
    setLoading(true);
    Promise.all([
      candidateApi.list({
        page: pagination.page,
        pageSize: pagination.pageSize,
        search: search || undefined,
        education: educationFilter,
        tag: tagFilter,
        skill: skillFilter,
        noShowRisk: noShowRiskFilter,
      }),
      candidateApi.stats(),
    ])
      .then(([listRes, statsRes]) => {
        const res = listRes as any;
        setCandidates(res.candidates);
        setPagination(res.pagination);
        setStats((statsRes as any).stats);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [pagination.page, pagination.pageSize, noShowRiskFilter]);

  const handleSearch = () => {
    setPagination(p => ({ ...p, page: 1 }));
    loadData();
  };

  const handleReset = () => {
    setSearch('');
    setEducationFilter(undefined);
    setTagFilter(undefined);
    setSkillFilter(undefined);
    setNoShowRiskFilter('ALL');
    setPagination(p => ({ ...p, page: 1 }));
    loadData();
  };

  const handleDelete = async (id: string) => {
    try {
      await candidateApi.delete(id);
      message.success('删除成功');
      loadData();
    } catch (err: any) {
      message.error(err.error || '删除失败');
    }
  };

  const handleOpenCommuteModal = (candidate: Candidate) => {
    setSelectedCandidate(candidate);
    commuteForm.setFieldsValue({
      commuteDistanceKm: candidate.commuteDistanceKm || 0,
    });
    setCommuteModalVisible(true);
  };

  const handleCommuteSubmit = async () => {
    if (!selectedCandidate) return;

    try {
      const values = await commuteForm.validateFields();
      await candidateApi.updateCommute(selectedCandidate.id, values.commuteDistanceKm);
      message.success('通勤距离已更新，预测已重新计算');
      setCommuteModalVisible(false);
      loadData();
    } catch (err: any) {
      message.error(err.error || '更新失败');
    }
  };

  const handleShowRiskDetail = (candidate: Candidate) => {
    setDetailCandidate(candidate);
    setDetailModalVisible(true);
  };

  const renderNoShowCell = (prediction?: NoShowPrediction) => {
    if (!prediction) {
      return <Tag color="default">未计算</Tag>;
    }

    const { score, level, label, color } = prediction;
    const icon = level === 'LOW' || level === 'MEDIUM' ? <CheckCircleOutlined /> : <WarningOutlined />;

    return (
      <Tooltip
        title={
          <div>
            <p>爽约概率：{score}%</p>
            <p>风险等级：{label}</p>
            {prediction.factors.length > 0 && (
              <div>
                <p style={{ marginBottom: 4 }}>关键因素：</p>
                {prediction.factors.slice(0, 3).map((f, i) => (
                  <p key={i} style={{ margin: 0 }}>
                    {f.impact === 'negative' ? '⚠️ ' : '✅ '}{f.description}
                  </p>
                ))}
              </div>
            )}
            <p style={{ marginTop: 8, fontSize: 12, color: '#999' }}>点击 "分析" 查看详细原因</p>
          </div>
        }
      >
        <Space direction="vertical" size={2} style={{ width: '100%' }}>
          <Tag
            color={color}
            icon={icon}
            style={{
              fontWeight: 600,
              border: `1px solid ${color}`,
              margin: 0,
            }}
          >
            {label}
          </Tag>
          <Progress
            percent={score}
            size="small"
            strokeColor={color}
            showInfo={true}
            format={p => `${p}%`}
          />
        </Space>
      </Tooltip>
    );
  };

  const columns = [
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      fixed: 'left' as const,
      width: 100,
      render: (text: string, record: Candidate) => (
        <a onClick={() => navigate(`/candidates/${record.id}`)} style={{ fontWeight: 500 }}>{text}</a>
      ),
    },
    {
      title: '学历',
      dataIndex: 'education',
      key: 'education',
      width: 80,
      render: (level: string) => level ? <Tag color="blue">{eduLabel(level)}</Tag> : '-',
    },
    {
      title: '工作年限',
      dataIndex: 'workYears',
      key: 'workYears',
      width: 90,
      render: (years: number) => years != null ? `${years} 年` : '-',
    },
    {
      title: '技能',
      dataIndex: 'skills',
      key: 'skills',
      width: 180,
      render: (skills: string[]) => (
        <Space size={[4, 4]} wrap>
          {skills.slice(0, 3).map((s, i) => (
            <Tag key={i}>{s}</Tag>
          ))}
          {skills.length > 3 && <Tooltip title={skills.join(', ')}>...</Tooltip>}
        </Space>
      ),
    },
    {
      title: '通勤距离',
      dataIndex: 'commuteDistanceKm',
      key: 'commuteDistanceKm',
      width: 110,
      render: (distance: number | null | undefined, record: Candidate) => (
        <Space>
          <EnvironmentOutlined style={{ color: '#1890ff' }} />
          <span>{distance != null ? `${distance} 公里` : '未设置'}</span>
          <Button
            type="link"
            size="small"
            icon={<ExclamationCircleOutlined />}
            onClick={() => handleOpenCommuteModal(record)}
          >
            设置
          </Button>
        </Space>
      ),
    },
    {
      title: '面试爽约率',
      dataIndex: 'noShowPrediction',
      key: 'noShowPrediction',
      width: 180,
      render: renderNoShowCell,
    },
    {
      title: '操作',
      key: 'action',
      fixed: 'right' as const,
      width: 180,
      render: (_: any, record: Candidate) => (
        <Space>
          <Button
            size="small"
            type="link"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/candidates/${record.id}`)}
          >
            详情
          </Button>
          <Button
            size="small"
            type="link"
            icon={<WarningOutlined />}
            onClick={() => handleShowRiskDetail(record)}
          >
            分析
          </Button>
          <Popconfirm title="确定删除该候选人？" onConfirm={() => handleDelete(record.id)}>
            <Button size="small" type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={5}>
            <Search
              placeholder="搜索姓名/邮箱/关键词"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onSearch={handleSearch}
              enterButton
            />
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              placeholder="学历筛选"
              allowClear
              value={educationFilter}
              onChange={v => setEducationFilter(v)}
              style={{ width: '100%' }}
            >
              <Option value="HIGH_SCHOOL">高中</Option>
              <Option value="ASSOCIATE">大专</Option>
              <Option value="BACHELOR">本科</Option>
              <Option value="MASTER">硕士</Option>
              <Option value="PHD">博士</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              placeholder="技能筛选"
              allowClear
              value={skillFilter}
              onChange={v => setSkillFilter(v)}
              style={{ width: '100%' }}
              showSearch
              filterOption={(input, option) =>
                (option?.label as string)?.toLowerCase().includes(input.toLowerCase())
              }
            >
              {['JavaScript', 'Python', 'Java', 'React', 'Vue', 'Go', 'TypeScript', 'MySQL', 'Docker', 'AWS'].map(s => (
                <Option key={s} value={s}>{s}</Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={5}>
            <Select
              placeholder="爽约风险筛选"
              value={noShowRiskFilter}
              onChange={v => setNoShowRiskFilter(v as any)}
              style={{ width: '100%' }}
            >
              <Option value="ALL">全部风险等级</Option>
              <Option value="LOW">低风险</Option>
              <Option value="MEDIUM">中风险</Option>
              <Option value="HIGH">高风险</Option>
              <Option value="VERY_HIGH">极高风险</Option>
              <Option value="HIGH_PLUS">高风险及以上</Option>
            </Select>
          </Col>
          <Col xs={24} sm={24} md={6}>
            <Space>
              <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
                筛选
              </Button>
              <Button icon={<ReloadOutlined />} onClick={handleReset}>
                重置
              </Button>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                onClick={() => navigate('/upload')}
              >
                上传简历
              </Button>
            </Space>
          </Col>
        </Row>

        {stats?.noShowRisk && (
          <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
            <Col span={6}>
              <StatCard
                label="低风险"
                value={stats.noShowRisk.LOW}
                color="#52c41a"
                icon={<CheckCircleOutlined />}
              />
            </Col>
            <Col span={6}>
              <StatCard
                label="中风险"
                value={stats.noShowRisk.MEDIUM}
                color="#faad14"
                icon={<ExclamationCircleOutlined />}
              />
            </Col>
            <Col span={6}>
              <StatCard
                label="高风险"
                value={stats.noShowRisk.HIGH}
                color="#fa8c16"
                icon={<WarningOutlined />}
              />
            </Col>
            <Col span={6}>
              <StatCard
                label="极高风险"
                value={stats.noShowRisk.VERY_HIGH}
                color="#f5222d"
                icon={<WarningOutlined />}
              />
            </Col>
          </Row>
        )}
      </Card>

      <Card>
        {candidates.length === 0 ? (
          <Empty description="暂无候选人数据" style={{ padding: 48 }} />
        ) : (
          <Table
            columns={columns}
            dataSource={candidates}
            rowKey="id"
            loading={loading}
            scroll={{ x: 1000 }}
            pagination={{
              current: pagination.page,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: total => `共 ${total} 条记录`,
              onChange: (page, pageSize) => setPagination(p => ({ ...p, page, pageSize })),
            }}
          />
        )}
      </Card>

      <Modal
        title="设置通勤距离"
        open={commuteModalVisible}
        onOk={handleCommuteSubmit}
        onCancel={() => setCommuteModalVisible(false)}
        okText="确认更新"
        cancelText="取消"
      >
        {selectedCandidate && (
          <div>
            <Alert
              type="info"
              showIcon
              message={`候选人：${selectedCandidate.name}`}
              description="设置候选人住址到公司的单程距离（公里），系统将自动重新计算爽约风险"
              style={{ marginBottom: 16 }}
            />
            <Form form={commuteForm} layout="vertical">
              <Form.Item
                name="commuteDistanceKm"
                label="单程通勤距离（公里）"
                rules={[
                  { required: true, message: '请输入通勤距离' },
                  { type: 'number', min: 0, message: '距离不能为负数' },
                ]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  max={200}
                  step={0.5}
                  placeholder="例如：15.5"
                  addonAfter="公里"
                />
              </Form.Item>
              <p style={{ color: '#999', fontSize: 12, margin: 0 }}>
                提示：通勤距离超过 15 公里会显著增加爽约风险，超过 35 公里为高风险因素
              </p>
            </Form>
          </div>
        )}
      </Modal>

      <Modal
        title="爽约风险深度分析"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            关闭
          </Button>,
        ]}
        width={600}
      >
        {detailCandidate?.noShowPrediction && (
          <div>
            <RiskSummary prediction={detailCandidate.noShowPrediction} />
            <Divider style={{ margin: '16px 0' }} />
            <RiskFactors factors={detailCandidate.noShowPrediction.factors} />
            <Divider style={{ margin: '16px 0' }} />
            <RiskDetails prediction={detailCandidate.noShowPrediction} />
          </div>
        )}
      </Modal>
    </div>
  );
}

function StatCard({ label, value, color, icon }: { label: string; value: number; color: string; icon: React.ReactNode }) {
  return (
    <Card size="small" style={{ borderLeft: `3px solid ${color}` }}>
      <Space align="center">
        <span style={{ fontSize: 20, color }}>{icon}</span>
        <div>
          <div style={{ fontSize: 12, color: '#999' }}>{label}</div>
          <div style={{ fontSize: 20, fontWeight: 600, color }}>{value}</div>
        </div>
      </Space>
    </Card>
  );
}

function RiskSummary({ prediction }: { prediction: NoShowPrediction }) {
  return (
    <Row align="middle" gutter={16}>
      <Col span={10}>
        <div style={{ textAlign: 'center' }}>
          <Progress
            type="dashboard"
            percent={prediction.score}
            strokeColor={prediction.color}
            width={140}
            format={p => (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 24, fontWeight: 600, color: prediction.color }}>{p}%</div>
                <div style={{ fontSize: 12, color: '#999' }}>爽约概率</div>
              </div>
            )}
          />
        </div>
      </Col>
      <Col span={14}>
        <Alert
          type={prediction.level === 'LOW' ? 'success' : prediction.level === 'MEDIUM' ? 'warning' : 'error'}
          showIcon
          message={`风险等级：${prediction.label}`}
          description={
            prediction.level === 'LOW'
              ? '该候选人职业稳定性良好，建议优先安排面试'
              : prediction.level === 'MEDIUM'
              ? '该候选人存在一定不稳定因素，建议面试前一天再次确认'
              : prediction.level === 'HIGH'
              ? '该候选人跳槽频率较高或通勤较远，建议提前沟通确认意向'
              : '该候选人多项指标显示风险较高，建议谨慎安排或准备备选候选人'
          }
        />
      </Col>
    </Row>
  );
}

function RiskFactors({ factors }: { factors: NoShowPrediction['factors'] }) {
  if (factors.length === 0) {
    return <Empty description="暂无风险因素分析" image={Empty.PRESENTED_IMAGE_SIMPLE} />;
  }

  return (
    <div>
      <h4 style={{ margin: '0 0 12px 0' }}>影响因素分析</h4>
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        {factors.map((factor, i) => (
          <Card
            key={i}
            size="small"
            style={{
              borderLeft: `3px solid ${factor.impact === 'positive' ? '#52c41a' : '#faad14'}`,
            }}
          >
            <Row align="top" gutter={8}>
              <Col style={{ fontSize: 18 }}>
                {factor.impact === 'positive' ? <CheckCircleOutlined style={{ color: '#52c41a' }} /> : <WarningOutlined style={{ color: '#faad14' }} />}
              </Col>
              <Col flex="auto">
                <div style={{ fontWeight: 500 }}>{factor.name}</div>
                <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>{factor.description}</div>
              </Col>
              <Col>
                <Tag color={factor.impact === 'positive' ? 'success' : 'warning'}>
                  权重 {factor.weight}
                </Tag>
              </Col>
            </Row>
          </Card>
        ))}
      </Space>
    </div>
  );
}

function RiskDetails({ prediction }: { prediction: NoShowPrediction }) {
  return (
    <div>
      <h4 style={{ margin: '0 0 12px 0' }}>算法细节</h4>
      <Descriptions size="small" bordered column={1}>
        <Descriptions.Item label="平均在职时长">
          {prediction.details.averageTenureMonths.toFixed(1)} 个月
          {prediction.details.averageTenureMonths < 12 && (
            <Tag color="warning" style={{ marginLeft: 8 }}>低于行业均值</Tag>
          )}
        </Descriptions.Item>
        <Descriptions.Item label="跳槽频率">
          每年 {prediction.details.jobChangeFrequency.toFixed(2)} 次
          {prediction.details.jobChangeFrequency > 1 && (
            <Tag color="warning" style={{ marginLeft: 8 }}>过于频繁</Tag>
          )}
        </Descriptions.Item>
        <Descriptions.Item label="通勤距离">
          {prediction.details.commuteDistanceKm} 公里
          {prediction.details.commuteDistanceKm > 15 && (
            <Tag color="warning" style={{ marginLeft: 8 }}>距离较远</Tag>
          )}
        </Descriptions.Item>
        <Descriptions.Item label="跳槽风险得分">
          <Progress
            percent={Math.round((prediction.details.jobHopScore / 60) * 100)}
            size="small"
            strokeColor="#fa8c16"
            format={() => `${prediction.details.jobHopScore}/60`}
          />
        </Descriptions.Item>
        <Descriptions.Item label="通勤风险得分">
          <Progress
            percent={Math.round((prediction.details.commuteScore / 40) * 100)}
            size="small"
            strokeColor="#1890ff"
            format={() => `${prediction.details.commuteScore}/40`}
          />
        </Descriptions.Item>
        <Descriptions.Item label="加权计算">
          跳槽频率 × 60% + 通勤距离 × 40% = 最终得分
        </Descriptions.Item>
      </Descriptions>
    </div>
  );
}

const Divider = ({ style }: { style?: React.CSSProperties }) => (
  <div style={{ height: 1, background: '#f0f0f0', ...style }} />
);

function eduLabel(level: string): string {
  const map: Record<string, string> = {
    HIGH_SCHOOL: '高中',
    ASSOCIATE: '大专',
    BACHELOR: '本科',
    MASTER: '硕士',
    PHD: '博士',
  };
  return map[level] || level;
}
