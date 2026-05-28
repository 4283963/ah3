import { useState, useEffect } from 'react';
import {
  Card,
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  message,
  Popconfirm,
  Row,
  Col,
  Statistic,
  Empty,
  Tooltip,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
} from '@ant-design/icons';
import { jobApi, Job } from '../api/jobs';

const { TextArea } = Input;
const { Option } = Select;

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [form] = Form.useForm();

  const loadJobs = () => {
    setLoading(true);
    jobApi
      .list()
      .then((res: any) => setJobs(res.jobs))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const handleCreate = () => {
    setEditingJob(null);
    form.resetFields();
    form.setFieldsValue({
      requiredSkills: [],
      requirements: [],
      status: 'OPEN',
    });
    setModalOpen(true);
  };

  const handleEdit = (job: Job) => {
    setEditingJob(job);
    form.setFieldsValue(job);
    setModalOpen(true);
  };

  const handleSubmit = async (values: any) => {
    try {
      const data = {
        ...values,
        requiredSkills: values.requiredSkills || [],
        requirements: values.requirements || [],
      };
      if (editingJob) {
        await jobApi.update(editingJob.id, data);
        message.success('岗位更新成功');
      } else {
        await jobApi.create(data);
        message.success('岗位创建成功');
      }
      setModalOpen(false);
      loadJobs();
    } catch (err: any) {
      message.error(err.error || '操作失败');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await jobApi.delete(id);
      message.success('删除成功');
      loadJobs();
    } catch (err: any) {
      message.error(err.error || '删除失败');
    }
  };

  const columns = [
    {
      title: '职位名称',
      dataIndex: 'title',
      key: 'title',
      render: (text: string) => <strong>{text}</strong>,
    },
    {
      title: '部门',
      dataIndex: 'department',
      key: 'department',
      render: (text: string) => text || '-',
    },
    {
      title: '最低学历',
      dataIndex: 'minEducation',
      key: 'minEducation',
      render: (level: string) => level ? <Tag color="blue">{eduLabel(level)}</Tag> : '不限',
    },
    {
      title: '工作年限',
      dataIndex: 'minWorkYears',
      key: 'minWorkYears',
      render: (years: number) => years != null ? `${years} 年以上` : '不限',
    },
    {
      title: '必备技能',
      dataIndex: 'requiredSkills',
      key: 'requiredSkills',
      render: (skills: string[]) => (
        <Space size={[4, 4]} wrap>
          {skills.slice(0, 3).map((s, i) => (
            <Tag key={i} color="cyan">{s}</Tag>
          ))}
          {skills.length > 3 && <Tooltip title={skills.join(', ')}>+{skills.length - 3}</Tooltip>}
        </Space>
      ),
    },
    {
      title: '匹配数',
      dataIndex: '_count',
      key: 'matchCount',
      render: (count: any) => <Tag color="purple">{count?.matches || 0}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const colorMap: Record<string, string> = {
          OPEN: 'green',
          CLOSED: 'default',
          DRAFT: 'orange',
        };
        return <Tag color={colorMap[status]}>{statusLabel(status)}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Job) => (
        <Space>
          <Button size="small" type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm title="确定删除该岗位？" onConfirm={() => handleDelete(record.id)}>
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
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={8}>
          <Card className="stat-card">
            <Statistic
              title="岗位总数"
              value={jobs.length}
              prefix={<FolderOpenOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8}>
          <Card className="stat-card">
            <Statistic
              title="在招岗位"
              value={jobs.filter(j => j.status === 'OPEN').length}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="stat-card">
            <Statistic
              title="已关闭"
              value={jobs.filter(j => j.status === 'CLOSED').length}
              valueStyle={{ color: '#8c8c8c' }}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="岗位列表"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            新建岗位
          </Button>
        }
      >
        {jobs.length === 0 ? (
          <Empty description="暂无岗位，点击右上角新建" style={{ padding: 48 }} />
        ) : (
          <Table
            columns={columns}
            dataSource={jobs}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10 }}
          />
        )}
      </Card>

      <Modal
        title={editingJob ? '编辑岗位' : '新建岗位'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={700}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="title" label="职位名称" rules={[{ required: true }]}>
                <Input placeholder="如：高级前端工程师" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="department" label="所属部门">
                <Input placeholder="如：技术部" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="description" label="职位描述">
            <TextArea rows={3} placeholder="职位的详细描述..." />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="minEducation" label="最低学历要求">
                <Select
                  allowClear
                  placeholder="不限"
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
              <Form.Item name="minWorkYears" label="最低工作年限">
                <InputNumber min={0} max={30} style={{ width: '100%' }} placeholder="不限" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="requiredSkills" label="必备技能（逗号分隔）">
            <Select
              mode="tags"
              style={{ width: '100%' }}
              placeholder="输入技能后回车"
              tokenSeparators={[',']}
            />
          </Form.Item>
          <Form.Item name="requirements" label="其他要求（每行一条）">
            <Select
              mode="tags"
              style={{ width: '100%' }}
              placeholder="输入要求后回车"
              tokenSeparators={[',']}
            />
          </Form.Item>
          <Form.Item name="status" label="状态">
            <Select
              options={[
                { value: 'OPEN', label: '招聘中' },
                { value: 'DRAFT', label: '草稿' },
                { value: 'CLOSED', label: '已关闭' },
              ]}
            />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              {editingJob ? '保存' : '创建'}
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

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    OPEN: '招聘中',
    CLOSED: '已关闭',
    DRAFT: '草稿',
  };
  return map[status] || status;
}
