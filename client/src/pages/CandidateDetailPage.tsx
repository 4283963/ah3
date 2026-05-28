import { useState, useEffect } from 'react';
import {
  Card,
  Descriptions,
  Tag,
  Row,
  Col,
  Button,
  Space,
  Divider,
  Typography,
  Spin,
  Empty,
  message,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Progress,
  Alert,
} from 'antd';
import {
  ArrowLeftOutlined,
  EditOutlined,
  MailOutlined,
  PhoneOutlined,
  EnvironmentOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { candidateApi, Candidate, NoShowPrediction } from '../api/candidates';

const { Title, Paragraph } = Typography;

export default function CandidateDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [loading, setLoading] = useState(true);
  const [editModal, setEditModal] = useState(false);
  const [editForm] = Form.useForm();

  useEffect(() => {
    if (id) loadCandidate();
  }, [id]);

  const loadCandidate = async () => {
    setLoading(true);
    try {
      const res: any = await candidateApi.get(id!);
      setCandidate(res.candidate);
    } catch (err: any) {
      message.error(err.error || '加载失败');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = () => {
    editForm.setFieldsValue({
      name: candidate?.name,
      email: candidate?.email,
      phone: candidate?.phone,
      education: candidate?.education,
      workYears: candidate?.workYears,
      skills: candidate?.skills?.join(', '),
      tags: candidate?.tags?.join(', '),
    });
    setEditModal(true);
  };

  const handleSaveEdit = async (values: any) => {
    try {
      const data = {
        ...values,
        skills: values.skills?.split(',').map((s: string) => s.trim()).filter(Boolean),
        tags: values.tags?.split(',').map((s: string) => s.trim()).filter(Boolean),
      };
      const res: any = await candidateApi.update(id!, data);
      setCandidate(res.candidate);
      message.success('更新成功');
      setEditModal(false);
    } catch (err: any) {
      message.error(err.error || '更新失败');
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!candidate) {
    return <Empty description="候选人不存在" />;
  }

  return (
    <div>
      <Card
        style={{ marginBottom: 16 }}
        title={
          <Space>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/candidates')}
            />
            <Title level={4} style={{ margin: 0 }}>
              {candidate.name}
            </Title>
          </Space>
        }
        extra={
          <Button icon={<EditOutlined />} onClick={handleEdit}>
            编辑
          </Button>
        }
      >
        <Descriptions column={{ xs: 1, sm: 2, md: 3 }} bordered size="middle">
          <Descriptions.Item label="邮箱">
            {candidate.email ? (
              <Space>
                <MailOutlined />
                {candidate.email}
              </Space>
            ) : '-'}
          </Descriptions.Item>
          <Descriptions.Item label="电话">
            {candidate.phone ? (
              <Space>
                <PhoneOutlined />
                {candidate.phone}
              </Space>
            ) : '-'}
          </Descriptions.Item>
          <Descriptions.Item label="学历">
            {candidate.education ? (
              <Tag color="blue">{eduLabel(candidate.education)}</Tag>
            ) : '-'}
          </Descriptions.Item>
          <Descriptions.Item label="工作年限">
            {candidate.workYears != null ? `${candidate.workYears} 年` : '-'}
          </Descriptions.Item>
          <Descriptions.Item label="通勤距离">
            <Space>
              <EnvironmentOutlined style={{ color: '#1890ff' }} />
              {candidate.commuteDistanceKm != null ? `${candidate.commuteDistanceKm} 公里` : '未设置'}
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label="来源">
            {candidate.sourceType ? <Tag color="orange">{candidate.sourceType}</Tag> : '-'}
          </Descriptions.Item>
          <Descriptions.Item label="创建时间">
            {new Date(candidate.createdAt).toLocaleDateString()}
          </Descriptions.Item>
        </Descriptions>

        {candidate.noShowPrediction && (
          <>
            <Divider>面试爽约风险分析</Divider>
            <NoShowRiskCard prediction={candidate.noShowPrediction} />
          </>
        )}

        <Divider>技能标签</Divider>
        <Space size={[8, 8]} wrap>
          {candidate.skills?.map((skill, i) => (
            <Tag key={i} color="cyan" style={{ fontSize: 14, padding: '4px 12px' }}>
              {skill}
            </Tag>
          ))}
        </Space>

        <Divider>分类标签</Divider>
        <Space size={[8, 8]} wrap>
          {candidate.tags?.map((tag, i) => (
            <Tag key={i} color="purple" style={{ fontSize: 14, padding: '4px 12px' }}>
              {tag}
            </Tag>
          ))}
        </Space>

        {candidate.experiences && candidate.experiences.length > 0 && (
          <>
            <Divider>工作经历</Divider>
            <Row gutter={[16, 16]}>
              {candidate.experiences.map((exp, i) => (
                <Col xs={24} key={i}>
                  <Card size="small" title={exp.position} style={{ borderRadius: 8 }}>
                    <Space direction="vertical" size="small">
                      <span>
                        <EnvironmentOutlined /> {exp.company}
                      </span>
                      {exp.startDate && (
                        <span>
                          {new Date(exp.startDate).toLocaleDateString()} -{' '}
                          {exp.endDate ? new Date(exp.endDate).toLocaleDateString() : '至今'}
                        </span>
                      )}
                    </Space>
                  </Card>
                </Col>
              ))}
            </Row>
          </>
        )}

        <Divider>原始文本</Divider>
        <Paragraph
          style={{
            background: '#fafafa',
            padding: 16,
            borderRadius: 8,
            whiteSpace: 'pre-wrap',
            fontSize: 13,
            maxHeight: 400,
            overflow: 'auto',
          }}
        >
          {candidate.rawText}
        </Paragraph>
      </Card>

      <Modal
        title="编辑候选人信息"
        open={editModal}
        onCancel={() => setEditModal(false)}
        footer={null}
        width={600}
      >
        <Form form={editForm} layout="vertical" onFinish={handleSaveEdit}>
          <Form.Item name="name" label="姓名" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="email" label="邮箱">
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phone" label="电话">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="education" label="学历">
                <Select
                  options={[
                    { value: 'HIGH_SCHOOL', label: '高中' },
                    { value: 'ASSOCIATE', label: '大专' },
                    { value: 'BACHELOR', label: '本科' },
                    { value: 'MASTER', label: '硕士' },
                    { value: 'PHD', label: '博士' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="workYears" label="工作年限">
                <InputNumber min={0} max={50} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="skills" label="技能（逗号分隔）">
            <Input.TextArea rows={2} placeholder="JavaScript, React, TypeScript" />
          </Form.Item>
          <Form.Item name="tags" label="标签（逗号分隔）">
            <Input.TextArea rows={2} placeholder="前端开发, 名校背景" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              保存
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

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

function NoShowRiskCard({ prediction }: { prediction: NoShowPrediction }) {
  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} md={8}>
          <Card size="small" style={{ textAlign: 'center', height: '100%' }}>
            <Progress
              type="dashboard"
              percent={prediction.score}
              strokeColor={prediction.color}
              width={120}
              format={p => (
                <div>
                  <div style={{ fontSize: 24, fontWeight: 600, color: prediction.color }}>{p}%</div>
                  <div style={{ fontSize: 12, color: '#999' }}>爽约概率</div>
                </div>
              )}
            />
            <Tag
              color={prediction.color}
              style={{ marginTop: 8, fontSize: 14, padding: '4px 12px' }}
            >
              {prediction.label}
            </Tag>
          </Card>
        </Col>
        <Col xs={24} md={16}>
          <Card size="small" style={{ height: '100%' }}>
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
              style={{ marginBottom: 12 }}
            />
            <h4 style={{ margin: '8px 0' }}>影响因素</h4>
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              {prediction.factors.length === 0 ? (
                <Empty description="暂无风险因素" image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                prediction.factors.slice(0, 4).map((factor, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <span style={{ fontSize: 16, marginTop: 2 }}>
                      {factor.impact === 'positive' ? (
                        <CheckCircleOutlined style={{ color: '#52c41a' }} />
                      ) : (
                        <WarningOutlined style={{ color: '#faad14' }} />
                      )}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 500 }}>{factor.name}</div>
                      <div style={{ fontSize: 12, color: '#666' }}>{factor.description}</div>
                    </div>
                    <Tag color={factor.impact === 'positive' ? 'success' : 'warning'}>
                      权重 {factor.weight}
                    </Tag>
                  </div>
                ))
              )}
            </Space>
          </Card>
        </Col>
      </Row>
      <Card size="small" style={{ marginTop: 16 }}>
        <h4 style={{ margin: '0 0 12px 0' }}>算法细节</h4>
        <Row gutter={[16, 16]}>
          <Col xs={12} md={6}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>平均在职时长</div>
              <div style={{ fontSize: 18, fontWeight: 600 }}>
                {prediction.details.averageTenureMonths.toFixed(1)} 月
              </div>
              {prediction.details.averageTenureMonths < 12 && (
                <Tag color="warning" style={{ marginTop: 4 }}>低于均值</Tag>
              )}
            </div>
          </Col>
          <Col xs={12} md={6}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>跳槽频率</div>
              <div style={{ fontSize: 18, fontWeight: 600 }}>
                {prediction.details.jobChangeFrequency.toFixed(2)} 次/年
              </div>
              {prediction.details.jobChangeFrequency > 1 && (
                <Tag color="warning" style={{ marginTop: 4 }}>过于频繁</Tag>
              )}
            </div>
          </Col>
          <Col xs={12} md={6}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>跳槽风险分</div>
              <Progress
                percent={Math.round((prediction.details.jobHopScore / 60) * 100)}
                size="small"
                strokeColor="#fa8c16"
                format={() => `${prediction.details.jobHopScore}/60`}
              />
            </div>
          </Col>
          <Col xs={12} md={6}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>通勤风险分</div>
              <Progress
                percent={Math.round((prediction.details.commuteScore / 40) * 100)}
                size="small"
                strokeColor="#1890ff"
                format={() => `${prediction.details.commuteScore}/40`}
              />
            </div>
          </Col>
        </Row>
        <div style={{ marginTop: 12, fontSize: 12, color: '#999', textAlign: 'center' }}>
          加权公式：跳槽频率 × 60% + 通勤距离 × 40% = 最终得分
        </div>
      </Card>
    </div>
  );
}
