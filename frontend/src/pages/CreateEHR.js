import React, { useState } from 'react';
import { Form, Input, Card, Button, message, Steps } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';

const { TextArea } = Input;
const { Step } = Steps;

const CreateEHR = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const { user } = useAuth();
  const navigate = useNavigate();

  // 步骤定义
  const steps = [
    {
      title: '填写病历信息',
      description: '输入诊断、处方和检查报告'
    },
    {
      title: '确认信息',
      description: '确认病历信息无误'
    },
    {
      title: '完成',
      description: '病历已成功创建并上链'
    }
  ];

  // 表单字段
  const formFields = [
    {
      name: 'patientAddress',
      label: '患者以太坊地址',
      rules: [
        { required: true, message: '请输入患者以太坊地址' }
      ],
      component: <Input placeholder="请输入患者的以太坊地址，例如：0x742d35Cc6634C0532925a3b844Bc9e85856868" />
    },
    {
      name: 'diagnosis',
      label: '诊断结果',
      rules: [
        { required: true, message: '请输入诊断结果' }
      ],
      component: <TextArea rows={4} placeholder="请输入诊断结果" />
    },
    {
      name: 'prescription',
      label: '处方信息',
      rules: [
        { required: true, message: '请输入处方信息' }
      ],
      component: <TextArea rows={4} placeholder="请输入处方信息" />
    },
    {
      name: 'labReports',
      label: '检查报告',
      rules: [
        { required: true, message: '请输入检查报告' }
      ],
      component: <TextArea rows={4} placeholder="请输入检查报告信息" />
    }
  ];

  // 下一步
  const handleNext = () => {
    if (currentStep === 0) {
      form.validateFields()
        .then(() => {
          setCurrentStep(1);
        })
        .catch(errorInfo => {
          console.log('表单验证失败:', errorInfo);
        });
    } else if (currentStep === 1) {
      handleSubmit();
    }
  };

  // 上一步
  const handlePrev = () => {
    setCurrentStep(currentStep - 1);
  };

  // 提交表单
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      // 调用后端 API 创建病历
      const response = await axios.post('/api/ehr/create', {
        patientAddress: values.patientAddress,
        doctorAddress: user.address,
        diagnosis: values.diagnosis,
        prescription: values.prescription,
        labReports: values.labReports
      });

      if (response.data.success) {
        message.success('电子病历创建成功！数据已加密并上链');
        setCurrentStep(2);
      } else {
        message.error(response.data.message || '创建病历失败');
      }
    } catch (error) {
      console.error('创建病历失败:', error);
      message.error(error.response?.data?.message || '创建病历失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  // 重置
  const handleReset = () => {
    form.resetFields();
    setCurrentStep(0);
  };

  // 获取表单值用于预览
  const getFormValues = () => {
    return form.getFieldsValue();
  };

  return (
    <div>
      <Card title="新建电子病历">
        {/* 步骤条 */}
        <Steps current={currentStep} style={{ marginBottom: '32px' }}>
          {steps.map((step, index) => (
            <Step
              key={index}
              title={step.title}
              description={step.description}
            />
          ))}
        </Steps>

        {/* 步骤内容 */}
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          {/* 步骤 1：填写表单 */}
          {currentStep === 0 && (
            <Form
              form={form}
              layout="vertical"
              size="large"
            >
              {formFields.map((field, index) => (
                <Form.Item
                  key={index}
                  name={field.name}
                  label={field.label}
                  rules={field.rules}
                >
                  {field.component}
                </Form.Item>
              ))}

              {/* 医生信息显示 */}
              <div style={{ padding: '16px', background: '#f5f5f5', borderRadius: '4px', marginTop: '16px' }}>
                <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>医生信息（自动获取）</div>
                <div>
                  <span style={{ fontWeight: 'bold' }}>医生姓名：</span>
                  {user.name}
                </div>
                <div>
                  <span style={{ fontWeight: 'bold' }}>医生地址：</span>
                  <span className="address-text">{user.address}</span>
                </div>
              </div>
            </Form>
          )}

          {/* 步骤 2：确认信息 */}
          {currentStep === 1 && (
            <div>
              <div style={{ marginBottom: '16px', fontWeight: 'bold' }}>请确认以下信息：</div>
              
              <Card type="inner" title="病历信息">
                <Form layout="vertical">
                  {formFields.map((field, index) => (
                    <Form.Item key={index} label={field.label}>
                      <div style={{ whiteSpace: 'pre-wrap' }}>
                        {getFormValues()[field.name] || '未填写'}
                      </div>
                    </Form.Item>
                  ))}
                </Form>
              </Card>

              <Card type="inner" title="数据处理说明" style={{ marginTop: '16px' }}>
                <ol style={{ paddingLeft: '20px', margin: 0 }}>
                  <li style={{ marginBottom: '8px' }}>
                    <strong>加密：</strong>
                    病历内容将使用 AES-256 对称加密算法加密
                  </li>
                  <li style={{ marginBottom: '8px' }}>
                    <strong>存储：</strong>
                    加密后的数据将存储在 IPFS 上
                  </li>
                  <li style={{ marginBottom: '8px' }}>
                    <strong>上链：</strong>
                    数据的哈希值将记录在以太坊区块链上，确保不可篡改
                  </li>
                  <li>
                    <strong>访问控制：</strong>
                    只有患者和您有权限访问，其他医生需要向患者申请授权
                  </li>
                </ol>
              </Card>
            </div>
          )}

          {/* 步骤 3：完成 */}
          {currentStep === 2 && (
            <div style={{ textAlign: 'center', padding: '32px' }}>
              <div style={{ fontSize: '48px', color: '#52c41a', marginBottom: '16px' }}>
                ✓
              </div>
              <h3 style={{ marginBottom: '8px' }}>电子病历创建成功！</h3>
              <p style={{ color: '#666', marginBottom: '24px' }}>
                您的病历已成功创建并加密存储，哈希值已记录在区块链上。
              </p>
              
              <Card type="inner" style={{ textAlign: 'left', marginBottom: '24px' }}>
                <h4 style={{ marginBottom: '12px' }}>数据安全保障</h4>
                <ul style={{ color: '#666', paddingLeft: '20px', margin: 0 }}>
                  <li style={{ marginBottom: '8px' }}>病历内容已用 AES-256 加密</li>
                  <li style={{ marginBottom: '8px' }}>加密数据存储在 IPFS 上</li>
                  <li style={{ marginBottom: '8px' }}>数据哈希值已上链，不可篡改</li>
                  <li>所有操作已记录在审计日志中</li>
                </ul>
              </Card>

              <div style={{ textAlign: 'center' }}>
                <Button
                  type="primary"
                  size="large"
                  onClick={() => navigate('/ehr-list')}
                  style={{ marginRight: '16px' }}
                >
                  查看病历列表
                </Button>
                <Button
                  size="large"
                  onClick={handleReset}
                >
                  继续创建
                </Button>
              </div>
            </div>
          )}

          {/* 操作按钮 */}
          {currentStep < 2 && (
            <div style={{ marginTop: '32px', textAlign: 'center' }}>
              {currentStep > 0 && (
                <Button
                  style={{ margin: '0 8px' }}
                  onClick={handlePrev}
                  size="large"
                >
                  上一步
                </Button>
              )}
              <Button
                type="primary"
                onClick={handleNext}
                loading={loading}
                size="large"
                style={{ margin: '0 8px' }}
              >
                {currentStep === steps.length - 2 ? '提交创建' : '下一步'}
              </Button>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

export default CreateEHR;
