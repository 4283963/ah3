import { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Tag,
  Space,
  Select,
  Row,
  Col,
  Statistic,
  message,
  Empty,
  Tooltip,
  Modal,
  Progress,
  Descriptions,
} from 'antd';
import {
  ThunderboltOutlined,
  SwapOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { matchApi, Match } from '../api/matches';
import { candidateApi } from '../api/candidates';
import { jobApi, Job } from '../api/jobs';

const { Option } = Select;

const statusColors: Record<string, string> = {
  PENDING: 'default',
  REVIEWING: 'blue',
  INTERVIEW: 'orange',
  OFFER: 'purple',
  HIRED: 'green',
  REJECTED: 'red',
};

const statusLabels: Record<string, string> = {
  PENDING: '待筛选',
  REVIEWING: '评审中',
  INTERVIEW: '面试中',
  OFFER: '已发 Offer',
  HIRED: '已录用',
  REJECTED: '已拒绝',
};

export default function MatchesPage() {
  const [matches, setMatches] = useState<Match[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(false);
  const [runningMatch, setRunningMatch] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [jobFilter, setJobFilter] = useState<string | undefined>();
  const [minScore, setMinScore] = useState<number | undefined>();

  const loadData = () => {
    setLoading(true);
    Promise.all([
      matchApi.list({ status: statusFilter, jobId: jobFilter, minScore }),
      jobApi.list({ status: 'OPEN' }),
    ])
      .then(([matchRes, jobRes]) => {
        setMatches((matchRes as any).matches);
        setJobs((jobRes as any).jobs);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, jobFilter, minScore]);

  const handleRunMatch = async () => {
    setRunningMatch(true);
    try {
      const res: any = await matchApi.run();
      message.success(`匹配完成，共生成 ${res.totalGenerated} 条匹配记录`);
      loadData();
    } catch (err: any) {
      message.error(err.error || '匹配失败');
    } finally {
      setRunningMatch(false);
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await matchApi.update(id, { status });
      message.success('状态更新成功');
      loadData();
    } catch (err: any) {
      message.error(err.error || '更新失败');
    }
  };

  const columns = [
    {
      title: '候选人',
      dataIndex: ['candidate', 'name'],
      key: 'candidate',
      render: (text: string, record: Match) => (
        <div>
          <strong>{record.candidate?.name}</strong>
          {record.candidate?.email && (
            <div style={{ fontSize: 12, color: '#8c8c8c' }}>{record.candidate.email}</div>
          )}
        </div>
      ),
    },
    {
      title: '应聘岗位',
      dataIndex: ['job', 'title'],
      key: 'job',
      render: (text: string, record: Match) => (
        <div>
          <strong>{record.job?.title}</strong>
          {record.job?.department && (
            <div style={{ fontSize: 12, color: '#8c8c8c' }}>{record.job.department}</div>
          )}
        </div>
      ),
    },
    {
      title: '匹配度',
      dataIndex: 'score',
      key: 'score',
      sorter: (a: Match, b: Match) => a.score - b.score,
      render: (score: number) => {
        const color = score >= 80 ? '#52c41a' : score >= 60 ? '#faad14' : '#ff4d4f';
        return (
          <div>
            <Progress
              percent={Math.round(score)}
              size="small"
              strokeColor={color}
              format={p => `${p}%`}
            />
          </div>
        );
      },
    },
    {
      title: '候选人标签',
      key: 'tags',
      render: (_: any, record: Match) => (
        <Space size={[4, 4]} wrap>
          {record.candidate?.tags?.slice(0, 2).map((t: string, i: number) => (
            <Tag key={i} color="purple">{t}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string, record: Match) => (
        <Select
          value={status}
          size="small"
          style={{ width: 110 }}
          onChange={val => handleStatusChange(record.id, val)}
        >
          {Object.entries(statusLabels).map(([key, label]) => (
            <Option key={key} value={key}>
              <Tag color={statusColors[key]} style={{ margin: 0 }}>
                {label}
              </Tag>
            </Option>
          ))}
        </Select>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Match) => (
        <Tooltip title="查看候选人详情">
          <Button
            size="small"
            type="link"
            onClick={() => {
              const res: any = candidateApi.get(record.candidateId);
              res.then(() => {});
            }}
          >
            详情
          </Button>
        </Tooltip>
      ),
    },
  ];

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic
              title="总匹配数"
              value={matches.length}
              prefix={<SwapOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic
              title="待筛选"
              value={matches.filter(m => m.status === 'PENDING').length}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic
              title="面试中"
              value={matches.filter(m => m.status === 'INTERVIEW').length}
              prefix={<CheckCircleOutlined style={{ color: '#eb2f96' }} />}
              valueStyle={{ color: '#eb2f96' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic
              title="已录用"
              value={matches.filter(m => m.status === 'HIRED').length}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="智能匹配"
        extra={
          <Space>
            <Select
              placeholder="岗位筛选"
              allowClear
              value={jobFilter}
              onChange={v => setJobFilter(v)}
              style={{ width: 160 }}
            >
              {jobs.map(j => (
                <Option key={j.id} value={j.id}>{j.title}</Option>
              ))}
            </Select>
            <Select
              placeholder="状态筛选"
              allowClear
              value={statusFilter}
              onChange={v => setStatusFilter(v)}
              style={{ width: 130 }}
            >
              {Object.entries(statusLabels).map(([key, label]) => (
                <Option key={key} value={key}>{label}</Option>
              ))}
            </Select>
            <Select
              placeholder="最低匹配度"
              allowClear
              value={minScore}
              onChange={v => setMinScore(v)}
              style={{ width: 130 }}
            >
              <Option value={50}>50% 以上</Option>
              <Option value={60}>60% 以上</Option>
              <Option value={70}>70% 以上</Option>
              <Option value={80}>80% 以上</Option>
            </Select>
            <Button icon={<ReloadOutlined />} onClick={loadData}>刷新</Button>
            <Button
              type="primary"
              icon={<ThunderboltOutlined />}
              onClick={handleRunMatch}
              loading={runningMatch}
            >
              运行匹配
            </Button>
          </Space>
        }
      >
        {matches.length === 0 ? (
          <Empty
            description={
              <div>
                <p>暂无匹配结果</p>
                <Button
                  type="primary"
                  icon={<ThunderboltOutlined />}
                  onClick={handleRunMatch}
                  loading={runningMatch}
                >
                  运行智能匹配
                </Button>
              </div>
            }
            style={{ padding: 48 }}
          />
        ) : (
          <Table
            columns={columns}
            dataSource={matches}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10 }}
          />
        )}
      </Card>
    </div>
  );
}
