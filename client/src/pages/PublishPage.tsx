import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { M3eButton } from '@m3e/react/button';
import { M3eCard } from '@m3e/react/card';
import { M3eFormField } from '@m3e/react/form-field';
import { M3eHeading } from '@m3e/react/heading';
import { M3eIcon } from '@m3e/react/icon';
import { M3eLinearProgressIndicator } from '@m3e/react/progress-indicator';
import { M3eButtonSegment, M3eSegmentedButton } from '@m3e/react/segmented-button';
import { formatSize, ReleaseForm } from '../utils/api';

type Props = {
  beta: boolean;
  form: ReleaseForm;
  loading: boolean;
  saving: boolean;
  onBeta: (value: boolean) => void;
  onChange: (key: keyof ReleaseForm, value: string) => void;
  onSubmit: () => void;
};

const FIELDS: Array<{ key: keyof Omit<ReleaseForm, 'changelog'>; label: string; hint: string }> = [
  { key: 'version', label: '版本号', hint: '格式: x.x.x.x（如 1.2.0.0）' },
  { key: 'url', label: '下载链接', hint: '必须以 http:// 或 https:// 开头' },
  { key: 'size', label: '文件大小（字节）', hint: '正整数' },
  { key: 'sha256', label: 'SHA-256', hint: '64 位十六进制哈希值' },
];

function validateField(key: keyof ReleaseForm, value: string): string {
  if (!value.trim()) return '';
  if (key === 'version' && !/^\d+\.\d+\.\d+\.\d+$/.test(value.trim())) {
    return '格式需为 x.x.x.x';
  }
  if (key === 'url' && !/^https?:\/\//i.test(value.trim())) {
    return '需包含 http(s)://';
  }
  if (key === 'size' && (!/^\d+$/.test(value.trim()) || Number(value) <= 0)) {
    return '需为正整数';
  }
  if (key === 'sha256' && !/^[\da-f]{64}$/i.test(value.trim())) {
    return `当前 ${value.trim().length}/64 位`;
  }
  return '';
}

export default function PublishPage({
  beta,
  form,
  loading,
  saving,
  onBeta,
  onChange,
  onSubmit,
}: Props) {
  const [preview, setPreview] = useState(false);
  const parsedSize = /^\d+$/.test(form.size.trim()) ? Number(form.size.trim()) : 0;

  return (
    <M3eCard variant="elevated">
      <div slot="content" className="admin-card">
        <div className="admin-section-title">
          <div>
            <M3eHeading variant="title" size="large" level={2}>
              发布管理
            </M3eHeading>
            <p className="supporting-text">
              编辑{beta ? '测试版 (Beta)' : '正式版 (Stable)'}更新清单与更新日志
            </p>
          </div>
          <M3eSegmentedButton aria-label="编辑通道">
            <M3eButtonSegment checked={!beta} onClick={() => onBeta(false)}>
              稳定版
            </M3eButtonSegment>
            <M3eButtonSegment checked={beta} onClick={() => onBeta(true)}>
              Beta
            </M3eButtonSegment>
          </M3eSegmentedButton>
        </div>

        {loading ? (
          <div className="loading-block">
            <M3eLinearProgressIndicator indeterminate aria-label="正在读取发布信息" />
            <p className="supporting-text">读取发布信息中…</p>
          </div>
        ) : (
          <div className="admin-form">
            {FIELDS.map(({ key, label, hint }) => {
              const error = validateField(key, form[key]);
              const sizeDisplay =
                key === 'size' && parsedSize > 0 ? `≈ ${formatSize(parsedSize)}` : '';
              return (
                <div key={key} className="field-group">
                  <M3eFormField variant="outlined">
                    <label slot="label" htmlFor={`publish-${key}`}>
                      {label}
                    </label>
                    <input
                      id={`publish-${key}`}
                      value={form[key]}
                      onChange={(e) => onChange(key, e.target.value)}
                    />
                  </M3eFormField>
                  <span className={`field-hint ${error ? 'field-hint-error' : ''}`}>
                    {error || sizeDisplay || hint}
                  </span>
                </div>
              );
            })}

            <div className="changelog-section">
              <div className="changelog-toolbar">
                <span className="supporting-text">更新日志（支持 Markdown）</span>
                <M3eSegmentedButton aria-label="日志视图">
                  <M3eButtonSegment checked={!preview} onClick={() => setPreview(false)}>
                    编辑
                  </M3eButtonSegment>
                  <M3eButtonSegment checked={preview} onClick={() => setPreview(true)}>
                    预览
                  </M3eButtonSegment>
                </M3eSegmentedButton>
              </div>

              {preview ? (
                <div className="changelog-preview markdown-body">
                  <ReactMarkdown>{form.changelog || '*暂无内容*'}</ReactMarkdown>
                </div>
              ) : (
                <M3eFormField variant="outlined">
                  <label slot="label" htmlFor="publish-changelog">
                    更新日志
                  </label>
                  <textarea
                    id="publish-changelog"
                    value={form.changelog}
                    onChange={(e) => onChange('changelog', e.target.value)}
                  />
                </M3eFormField>
              )}
            </div>

            <M3eButton variant="filled" disabled={saving} onClick={onSubmit}>
              <M3eIcon slot="icon" name="publish" />
              {saving ? '保存中…' : `发布到${beta ? ' Beta ' : '正式'}通道`}
            </M3eButton>
          </div>
        )}
      </div>
    </M3eCard>
  );
}
