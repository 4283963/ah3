import { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Spin, Empty, Tag, Progress } from 'antd';
import {
  UserOutlined,
  FolderOpenOutlined,
  SwapOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { candidateApi, CandidateStats } from '../api/candidates';
import { jobApi } from '../api/jobs';
import { matchApi } from '../api/matches';

export default function DashboardPage() {
  const [stats, setStats] = useState<CandidateStats | null>(null);
  const [jobCount, setJobCount] = useState(0);
  const [matchCount, setMatchCount] = useState(0);
  const [hiredCount, setHiredCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      candidateApi.stats(),
      jobApi.list(),
      matchApi.list(),
      matchApi.list({ status: 'HIRED' }),
    ])
      .then(([statsRes, jobsRes, matchesRes, hiredRes]) => {
        setStats((statsRes as any).stats);
        setJobCount((jobsRes as any).jobs?.length || 0);
        setMatchCount((matchesRes as any).matches?.length || 0);
        setHiredCount((hiredRes as any).matches?.length || 0);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="候选人总数"
              value={stats?.total || 0}
              prefix={<UserOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="在招岗位"
              value={jobCount}
              prefix={<FolderOpenOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="匹配记录"
              value={matchCount}
              prefix={<SwapOutlined style={{ color: '#faad14' }} />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="stat-card">
            <Statistic
              title="已录用"
              value={hiredCount}
              prefix={<CheckCircleOutlined style={{ color: '#eb2f96' }} />}
              valueStyle={{ color: '#eb2f96' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="学历分布" className="stat-card">
            {stats?.education && stats.education.length > 0 ? (
              <div>
                {stats.education.map((item, idx) => (
                  <div key={idx} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span>{eduLabel(item.level)}</span>
                      <span style={{ color: '#8c8c8c' }}>{item.count} 人</span>
                    </div>
                    <Progress
                      percent={stats.total > 0 ? Math.round((item.count / stats.total) * 100) : 0}
                      showInfo={false}
                      size="small"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <Empty description="暂无数据" />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="工作年限分布" className="stat-card">
            {stats?.workYears && stats.workYears.some(w => w.count > 0) ? (
              <div>
                {stats.workYears.map((item, idx) => (
                  <div key={idx} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span>{item.label}</span>
                      <span style={{ color: '#8c8c8c' }}>{item.count} 人</span>
                    </div>
                    <Progress
                      percent={stats.total > 0 ? Math.round((item.count / stats.total) * 100) : 0}
                      showInfo={false}
                      size="small"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <Empty description="暂无数据" />
            )}
          </Card>
        </Col>
      </Row>

      <Row style={{ marginTop: 16 }}>
        <Col span={24}>
          <Card title="热门标签" className="stat-card">
            {stats?.topTags && stats.topTags.length > 0 ? (
              <div>
                {stats.topTags.map((item, idx) => (
                  <Tag
                    key={idx}
                    color={tagColor(idx)}
                    style={{ fontSize: 14, padding: '4px 12px', margin: 4 }}
                  >
                    {item.tag} · {item.count}
                  </Tag>
                ))}
              </div>
            ) : (
              <Empty description="暂无数据" />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}

function eduLabel(level: string | null): string {
  const map: Record<string, string> = {
    HIGH_SCHOOL: '高中',
    ASSOCIATE: '大专',
    BACHELOR: '本科',
    MASTER: '硕士',
    PHD: '博士',
  };
  return map[level || ''] || '未知';
}

function tagColor(idx: number): string {
  const colors = ['blue', 'green', 'orange', 'purple', 'cyan', 'magenta', 'geekblue', 'gold', 'lime', 'volcano'];
  return colors[idx % colors.length];
}
