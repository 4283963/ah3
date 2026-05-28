import { useState } from 'react';
import {
  Card,
  Typography,
  Upload,
  Button,
  Space,
  message,
  Tag,
  Descriptions,
  Row,
  Col,
  Divider,
  Spin,
  Alert,
  List,
  Progress,
  Result,
  Statistic,
} from 'antd';
import {
  InboxOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FileImageOutlined,
  UploadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileOutlined,
  CloudUploadOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { candidateApi, BatchUploadResult } from '../api/candidates';

const { Title, Text } = Typography;
const { Dragger } = Upload;

export default function UploadPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [parsedData, setParsedData] = useState<any>(null);
  const [savedCandidate, setSavedCandidate] = useState<any>(null);
  const [batchResults, setBatchResults] = useState<BatchUploadResult[]>([]);
  const [batchProgress, setBatchProgress] = useState(0);
  const [activeTab, setActiveTab] = useState<'single' | 'batch'>('single');
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  const handleUpload = async (file: File) => {
    setLoading(true);
    setParsedData(null);
    setSavedCandidate(null);
    try {
      const res: any = await candidateApi.upload(file);
      setSavedCandidate(res.candidate);
      message.success('简历上传并解析成功！');
    } catch (err: any) {
      message.error(err.error || '上传失败');
    } finally {
      setLoading(false);
    }
    return false;
  };

  const handleParseOnly = async (file: File) => {
    setLoading(true);
    setParsedData(null);
    setSavedCandidate(null);
    try {
      const res: any = await candidateApi.parseOnly(file);
      setParsedData(res.data);
      message.info('解析完成，确认无误后可保存到候选人库');
    } catch (err: any) {
      message.error(err.error || '解析失败');
    } finally {
      setLoading(false);
    }
    return false;
  };

  const handleBatchUpload = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setBatchLoading(true);
    setBatchResults([]);
    setBatchProgress(0);

    try {
      const res: any = await candidateApi.batchUpload(fileArray);
      setBatchResults(res.results);
      message.success(res.message);
      setBatchProgress(100);
    } catch (err: any) {
      message.error(err.error || '批量上传失败');
    } finally {
      setBatchLoading(false);
      setPendingFiles([]);
    }

    return false;
  };

  const beforeBatchUpload = (file: File, fileList: File[]) => {
    if (fileList.length > 50) {
      message.warning('最多只能上传 50 个文件');
      return Upload.LIST_IGNORE;
    }
    return true;
  };

  const displayData = savedCandidate || parsedData;

  const successCount = batchResults.filter(r => r.success).length;
  const failCount = batchResults.filter(r => !r.success).length;

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card
            title="上传简历"
            className="stat-card"
            tabList={[
              { key: 'single', tab: '单个上传' },
              { key: 'batch', tab: '批量上传' },
            ]}
            activeTabKey={activeTab}
            onTabChange={key => setActiveTab(key as 'single' | 'batch')}
          >
            <Alert
              type="info"
              showIcon
              message={
                activeTab === 'single'
                  ? '支持 PDF、Word（.doc/.docx）、图片（.jpg/.png）格式'
                  : '支持批量上传最多 50 个文件，单个文件失败不影响其他文件'
              }
              style={{ marginBottom: 16 }}
            />

            {activeTab === 'single' ? (
              <>
                <Dragger
                  multiple={false}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.bmp,.tiff"
                  beforeUpload={handleUpload}
                  showUploadList={false}
                  style={{ padding: 24 }}
                >
                  <p className="ant-upload-drag-icon">
                    <InboxOutlined style={{ fontSize: 48, color: '#1677ff' }} />
                  </p>
                  <p className="ant-upload-text">点击或拖拽文件到此区域上传</p>
                  <p className="ant-upload-hint">
                    上传后将自动解析简历内容并保存到候选人库
                  </p>
                </Dragger>

                <Divider plain>
                  <Text type="secondary">或者</Text>
                </Divider>

                <Dragger
                  multiple={false}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.bmp,.tiff"
                  beforeUpload={handleParseOnly}
                  showUploadList={false}
                  style={{ padding: 16, borderColor: '#faad14' }}
                >
                  <p className="ant-upload-drag-icon">
                    <UploadOutlined style={{ fontSize: 36, color: '#faad14' }} />
                  </p>
                  <p className="ant-upload-text">仅解析预览</p>
                  <p className="ant-upload-hint" style={{ color: '#faad14' }}>
                    预览解析结果，不保存到候选人库
                  </p>
                </Dragger>
              </>
            ) : (
              <>
                <Dragger
                  multiple
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.bmp,.tiff"
                  beforeUpload={beforeBatchUpload}
                  customRequest={({ file, onSuccess }) => {
                    setPendingFiles(prev => [...prev, file as File]);
                    onSuccess?.('ok');
                    return { abort() {} };
                  }}
                  showUploadList={false}
                  style={{ padding: 32 }}
                >
                  <p className="ant-upload-drag-icon">
                    <CloudUploadOutlined style={{ fontSize: 48, color: '#52c41a' }} />
                  </p>
                  <p className="ant-upload-text">点击或拖拽多个文件到此区域</p>
                  <p className="ant-upload-hint">
                    支持 PDF、Word、图片格式，最多 50 个文件
                  </p>
                </Dragger>

                {pendingFiles.length > 0 && !batchLoading && (
                  <div style={{ marginTop: 16, textAlign: 'center' }}>
                    <Alert
                      type="info"
                      showIcon
                      message={`已选择 ${pendingFiles.length} 个文件，点击下方按钮开始批量解析`}
                      style={{ marginBottom: 12 }}
                    />
                    <Space>
                      <Button type="primary" icon={<CloudUploadOutlined />} onClick={() => handleBatchUpload(pendingFiles)}>
                        开始批量解析
                      </Button>
                      <Button onClick={() => setPendingFiles([])}>清除选择</Button>
                    </Space>
                  </div>
                )}

                {batchLoading && (
                  <div style={{ marginTop: 16 }}>
                    <Progress
                      percent={batchProgress}
                      status="active"
                      showInfo={false}
                    />
                    <div style={{ textAlign: 'center', marginTop: 8 }}>
                      <Spin size="small" />{' '}
                      <Text type="secondary">正在批量解析，请稍候...</Text>
                    </div>
                  </div>
                )}

                {batchResults.length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    <Row gutter={[16, 16]}>
                      <Col span={12}>
                        <Statistic
                          title="成功"
                          value={successCount}
                          valueStyle={{ color: '#52c41a' }}
                          prefix={<CheckCircleOutlined />}
                        />
                      </Col>
                      <Col span={12}>
                        <Statistic
                          title="失败"
                          value={failCount}
                          valueStyle={{ color: '#ff4d4f' }}
                          prefix={<CloseCircleOutlined />}
                        />
                      </Col>
                    </Row>
                  </div>
                )}
              </>
            )}

            <div style={{ marginTop: 24, textAlign: 'center' }}>
              <Space>
                <Tag icon={<FilePdfOutlined />} color="red">PDF</Tag>
                <Tag icon={<FileWordOutlined />} color="blue">Word</Tag>
                <Tag icon={<FileImageOutlined />} color="green">图片 OCR</Tag>
              </Space>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          {activeTab === 'single' ? (
            <Card
              title="解析结果"
              extra={
                savedCandidate && (
                  <Button
                    type="primary"
                    icon={<CheckCircleOutlined />}
                    onClick={() => navigate(`/candidates/${savedCandidate.id}`)}
                  >
                    查看详情
                  </Button>
                )
              }
            >
              {loading ? (
                <div style={{ textAlign: 'center', padding: 48 }}>
                  <Spin size="large" tip="正在解析简历..." />
                </div>
              ) : displayData ? (
                <div>
                  <Descriptions column={1} bordered size="small">
                    <Descriptions.Item label="姓名">
                      {displayData.name || '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="邮箱">
                      {displayData.email || '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="电话">
                      {displayData.phone || '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="学历">
                      {displayData.education ? (
                        <Tag color="blue">{eduLabel(displayData.education)}</Tag>
                      ) : '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="工作年限">
                      {displayData.workYears != null ? `${displayData.workYears} 年` : '-'}
                    </Descriptions.Item>
                  </Descriptions>

                  {displayData.skills?.length > 0 && (
                    <>
                      <Divider orientation="left">提取的技能</Divider>
                      <Space size={[6, 6]} wrap>
                        {displayData.skills.map((s: string, i: number) => (
                          <Tag key={i} color="cyan">{s}</Tag>
                        ))}
                      </Space>
                    </>
                  )}

                  {displayData.tags?.length > 0 && (
                    <>
                      <Divider orientation="left">分类标签</Divider>
                      <Space size={[6, 6]} wrap>
                        {displayData.tags.map((t: string, i: number) => (
                          <Tag key={i} color="purple">{t}</Tag>
                        ))}
                      </Space>
                    </>
                  )}

                  {displayData.experiences?.length > 0 && (
                    <>
                      <Divider orientation="left">工作经历</Divider>
                      {displayData.experiences.map((exp: any, i: number) => (
                        <Card
                          key={i}
                          size="small"
                          title={exp.position}
                          style={{ marginBottom: 8, borderRadius: 8 }}
                        >
                          <Text>{exp.company}</Text>
                          {exp.startDate && (
                            <div>
                              <Text type="secondary">
                                {new Date(exp.startDate).toLocaleDateString()} -{' '}
                                {exp.endDate ? new Date(exp.endDate).toLocaleDateString() : '至今'}
                              </Text>
                            </div>
                          )}
                        </Card>
                      ))}
                    </>
                  )}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: 48 }}>
                  <Text type="secondary">上传简历后将在此显示解析结果</Text>
                </div>
              )}
            </Card>
          ) : (
            <Card title="批量上传结果">
              {batchLoading ? (
                <div style={{ textAlign: 'center', padding: 48 }}>
                  <Spin size="large" tip="正在批量解析..." />
                </div>
              ) : batchResults.length > 0 ? (
                <List
                  itemLayout="horizontal"
                  dataSource={batchResults}
                  renderItem={item => (
                    <List.Item
                      actions={
                        item.success
                          ? [
                              <Button
                                key="view"
                                type="link"
                                size="small"
                                icon={<RightOutlined />}
                                onClick={() => navigate(`/candidates/${item.candidate?.id}`)}
                              >
                                查看
                              </Button>,
                            ]
                          : []
                      }
                    >
                      <List.Item.Meta
                        avatar={
                          item.success ? (
                            <CheckCircleOutlined style={{ fontSize: 20, color: '#52c41a' }} />
                          ) : (
                            <CloseCircleOutlined style={{ fontSize: 20, color: '#ff4d4f' }} />
                          )
                        }
                        title={
                          <Space>
                            <FileOutlined />
                            {item.fileName}
                            {item.success && (
                              <Tag color="green">
                                {item.candidate?.name || '解析成功'}
                              </Tag>
                            )}
                          </Space>
                        }
                        description={
                          item.success ? (
                            <Space size={[8, 4]} wrap>
                              {item.candidate?.education && (
                                <Tag color="blue">
                                  {eduLabel(item.candidate.education)}
                                </Tag>
                              )}
                              {item.candidate?.workYears != null && (
                                <Tag>{item.candidate.workYears} 年经验</Tag>
                              )}
                              {item.candidate?.skills?.slice(0, 3).map((s: string, i: number) => (
                                <Tag key={i} color="cyan">{s}</Tag>
                              ))}
                            </Space>
                          ) : (
                            <Text type="danger">{item.error}</Text>
                          )
                        }
                      />
                    </List.Item>
                  )}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: 48 }}>
                  <Result
                    icon={<CloudUploadOutlined style={{ color: '#1677ff' }} />}
                    title="准备批量上传"
                    subTitle="在左侧选择多个简历文件后开始解析"
                  />
                </div>
              )}
            </Card>
          )}
        </Col>
      </Row>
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
