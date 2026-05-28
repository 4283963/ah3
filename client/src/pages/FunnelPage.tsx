import { useState, useEffect, useRef, useCallback } from 'react';
import { Card, Row, Col, Statistic, Button, Space, Select, Empty, Spin, Alert } from 'antd';
import { Funnel, Column } from '@ant-design/charts';
import { FilterOutlined, ReloadOutlined, UserOutlined } from '@ant-design/icons';
import { matchApi, FunnelData } from '../api/matches';
import { candidateApi } from '../api/candidates';
import { jobApi } from '../api/jobs';

const statusOrder = ['PENDING', 'REVIEWING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED'];

const statusConfig: Record<string, { label: string; color: string; icon: string }> = {
  PENDING: { label: '待筛选', color: '#8c8c8c', icon: '📥' },
  REVIEWING: { label: '评审中', color: '#1677ff', icon: '🔍' },
  INTERVIEW: { label: '面试中', color: '#faad14', icon: '💬' },
  OFFER: { label: '已发 Offer', color: '#722ed1', icon: '📨' },
  HIRED: { label: '已录用', color: '#52c41a', icon: '✅' },
  REJECTED: { label: '已拒绝', color: '#ff4d4f', icon: '❌' },
};

export default function FunnelPage() {
  const [funnelData, setFunnelData] = useState<FunnelData[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<string | undefined>();
  const [chartError, setChartError] = useState<string | null>(null);
  const [chartKey, setChartKey] = useState(0);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!isMounted.current) return;

    setLoading(true);
    setChartError(null);
    setChartKey(prev => prev + 1);

    try {
      const requests: Promise<any>[] = [
        selectedJob
          ? matchApi.list({ jobId: selectedJob })
          : matchApi.funnel(),
        candidateApi.stats(),
        jobApi.list({ status: 'OPEN' }),
      ];

      const [funnelRes, statsRes, jobsRes] = await Promise.all(requests);

      if (!isMounted.current) return;

      if (selectedJob) {
        const matches = (funnelRes as any).matches || [];
        const aggregated: FunnelData[] = statusOrder.map(status => ({
          status,
          count: matches.filter((m: any) => m.status === status).length,
        }));
        setFunnelData(aggregated);
      } else {
        setFunnelData((funnelRes as any).funnel);
      }

      setStats((statsRes as any).stats);
      setJobs((jobsRes as any).jobs || []);
    } catch (err: any) {
      if (isMounted.current) {
        setChartError(err.message || '数据加载失败');
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
    }
  }, [selectedJob]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleJobChange = (jobId: string | undefined) => {
    setSelectedJob(jobId);
  };

  const chartData = statusOrder
    .map(status => {
      const item = funnelData.find(f => f.status === status);
      return {
        stage: statusConfig[status].label,
        value: item?.count || 0,
        status,
      };
    })
    .filter(item => item.status !== 'REJECTED');

  const columnData = statusOrder.map(status => {
    const item = funnelData.find(f => f.status === status);
    return {
      type: statusConfig[status].label,
      value: item?.count || 0,
      color: statusConfig[status].color,
    };
  });

  const conversionRates = [];
  for (let i = 0; i < chartData.length - 1; i++) {
    const from = chartData[i];
    const to = chartData[i + 1];
    const rate = from.value > 0 ? ((to.value / from.value) * 100).toFixed(1) : '0';
    conversionRates.push({ from: from.stage, to: to.stage, rate });
  }

  const totalActive = funnelData
    .filter(f => f.status !== 'REJECTED')
    .reduce((sum, f) => sum + f.count, 0);

  const hireRate = chartData[0]?.value > 0
    ? ((chartData[chartData.length - 1]?.value / chartData[0]?.value) * 100).toFixed(1)
    : '0';

  const funnelConfig = {
    data: chartData,
    xField: 'stage',
    yField: 'value',
    label: {
      formatter: (item: any) => `${item.stage}: ${item.value}`,
    },
    color: ['#1677ff', '#4096ff', '#69b1ff', '#95caff', '#c6e5ff'],
    autoFit: true,
    animation: {
      appear: {
        animation: 'fade-in',
        duration: 500,
      },
    },
    onError: (err: any) => {
      console.warn('Funnel chart error:', err);
    },
  };

  const columnConfig = {
    data: columnData,
    xField: 'type',
    yField: 'value',
    colorField: 'type',
    color: columnData.map(d => d.color),
    label: {
      position: 'top' as const,
    },
    autoFit: true,
    onError: (err: any) => {
      console.warn('Column chart error:', err);
    },
  };

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="活跃候选人"
              value={totalActive}
              prefix={<UserOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="待筛选"
              value={funnelData.find(f => f.status === 'PENDING')?.count || 0}
              valueStyle={{ color: '#8c8c8c' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="面试中"
              value={funnelData.find(f => f.status === 'INTERVIEW')?.count || 0}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="整体录用率"
              value={hireRate}
              suffix="%"
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <FilterOutlined />
                招聘漏斗
              </Space>
            }
            extra={
              <Space>
                <Select
                  placeholder="选择岗位筛选"
                  allowClear
                  value={selectedJob}
                  onChange={handleJobChange}
                  style={{ width: 220 }}
                  showSearch
                  filterOption={(input, option) =>
                    ((option?.label as string) || '').toLowerCase().includes(input.toLowerCase())
                  }
                  options={jobs.map(job => ({
                    value: job.id,
                    label: job.title,
                  }))}
                />
                <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
                  刷新
                </Button>
              </Space>
            }
            className="stat-card"
          >
            {chartError && (
              <Alert
                type="error"
                message={chartError}
                showIcon
                closable
                onClose={() => setChartError(null)}
                style={{ marginBottom: 16 }}
              />
            )}
            {loading ? (
              <div style={{ textAlign: 'center', padding: 48 }}>
                <Spin size="large" />
              </div>
            ) : chartData.some(d => d.value > 0) ? (
              <div>
                <Funnel key={`funnel-${chartKey}`} {...funnelConfig} />
                <div style={{ marginTop: 24, padding: 16, background: '#f5f5f5', borderRadius: 8 }}>
                  <h4 style={{ marginBottom: 12 }}>阶段转化率</h4>
                  <Row gutter={[16, 8]}>
                    {conversionRates.map((item, idx) => (
                      <Col xs={24} sm={12} md={8} key={idx}>
                        <div style={{
                          background: 'white',
                          padding: 12,
                          borderRadius: 8,
                          textAlign: 'center',
                        }}>
                          <div style={{ fontSize: 12, color: '#8c8c8c' }}>
                            {item.from} → {item.to}
                          </div>
                          <div style={{
                            fontSize: 20,
                            fontWeight: 'bold',
                            color: parseFloat(item.rate) > 50 ? '#52c41a' : '#faad14',
                          }}>
                            {item.rate}%
                          </div>
                        </div>
                      </Col>
                    ))}
                  </Row>
                </div>
              </div>
            ) : (
              <Empty description="暂无漏斗数据，请先运行智能匹配" style={{ padding: 48 }} />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Row gutter={[16, 16]}>
            <Col span={24}>
              <Card title="各阶段分布" className="stat-card">
                {loading ? (
                  <div style={{ textAlign: 'center', padding: 24 }}>
                    <Spin />
                  </div>
                ) : (
                  <Column key={`column-${chartKey}`} {...columnConfig} height={250} />
                )}
              </Card>
            </Col>
            <Col span={24}>
              <Card title="阶段详情" className="stat-card">
                <Row gutter={[8, 8]}>
                  {statusOrder.map(status => {
                    const config = statusConfig[status];
                    const count = funnelData.find(f => f.status === status)?.count || 0;
                    return (
                      <Col xs={12} sm={8} key={status}>
                        <div
                          style={{
                            padding: 12,
                            borderRadius: 8,
                            background: `${config.color}15`,
                            border: `1px solid ${config.color}30`,
                            textAlign: 'center',
                          }}
                        >
                          <div style={{ fontSize: 24, marginBottom: 4 }}>
                            {config.icon}
                          </div>
                          <div style={{ fontSize: 12, color: config.color }}>
                            {config.label}
                          </div>
                          <div style={{
                            fontSize: 22,
                            fontWeight: 'bold',
                            color: config.color,
                          }}>
                            {count}
                          </div>
                        </div>
                      </Col>
                    );
                  })}
                </Row>
              </Card>
            </Col>
          </Row>
        </Col>
      </Row>
    </div>
  );
}
