import { useCallback, useEffect, useRef, useState } from 'react';
import { M3eButton } from '@m3e/react/button';
import { M3eCard } from '@m3e/react/card';
import { M3eDialog, M3eDialogAction } from '@m3e/react/dialog';
import { M3eHeading } from '@m3e/react/heading';
import { M3eIcon } from '@m3e/react/icon';
import { M3eIconButton } from '@m3e/react/icon-button';
import { M3eLinearProgressIndicator } from '@m3e/react/progress-indicator';
import { apiJson, copyText, formatSize, notify, S3ObjectItem } from '../utils/api';

type Props = {
  authToken: string;
  onUseUrl: (url: string, size: string, sha256: string, beta: boolean) => Promise<void>;
};

function fileIconName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (['zip', '7z', 'tar', 'gz'].includes(ext)) return 'folder_zip';
  if (['exe', 'msi', 'dmg', 'deb', 'appimage'].includes(ext)) return 'install_desktop';
  return 'insert_drive_file';
}

export default function StoragePage({ authToken, onUseUrl }: Props) {
  const [items, setItems] = useState<S3ObjectItem[]>([]);
  const [prefix, setPrefix] = useState('');
  const [marker, setMarker] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState('');
  const [selectedData, setSelectedData] = useState<{ size: number; sha256: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<any>(null);

  const authHeaders = { Authorization: `Bearer ${authToken}` };

  const load = useCallback(
    async (nextMarker = '') => {
      setLoading(true);
      try {
        const res = await apiJson<{ data: { items: S3ObjectItem[]; marker: string } }>(
          await fetch(
            `/api/s3/objects?prefix=${encodeURIComponent(prefix)}&marker=${encodeURIComponent(nextMarker)}`,
            { headers: authHeaders },
          ),
        );
        setItems((prev) => (nextMarker ? [...prev, ...res.data.items] : res.data.items));
        setMarker(res.data.marker || '');
      } catch (error) {
        notify((error as Error).message || '读取对象列表失败');
      } finally {
        setLoading(false);
      }
    },
    [prefix, authToken],
  );

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (file: File) => {
    setUploading(true);
    notify(`正在上传 ${file.name}…`);
    try {
      const key = `${prefix || 'uploads/'}${Date.now()}-${file.name}`;
      const ext = file.name.split('.').pop()?.toLowerCase() || 'zip';
      const contentType = file.type || 'application/octet-stream';

      const tokenRes = await apiJson<{ data: { uploadUrl: string } }>(
        await fetch('/api/s3/upload-token', {
          method: 'POST',
          headers: { ...authHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, extension: ext, contentType }),
        }),
      );

      const uploadRes = await fetch(tokenRes.data.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file,
      });

      if (!uploadRes.ok) {
        throw new Error(`S3 上传失败 (${uploadRes.status})`);
      }

      notify('上传成功');
      await load();
    } catch (error) {
      notify((error as Error).message || '上传失败');
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const remove = async (key: string) => {
    if (!confirm(`确定删除对象「${key}」？`)) return;
    try {
      await apiJson(
        await fetch(`/api/s3/objects?key=${encodeURIComponent(key)}`, {
          method: 'DELETE',
          headers: authHeaders,
        }),
      );
      setItems((prev) => prev.filter((item) => item.key !== key));
      notify('对象已删除');
    } catch (error) {
      notify((error as Error).message || '删除失败');
    }
  };

  const openDataDialog = async (item: S3ObjectItem) => {
    setSelectedUrl(item.url);
    setSaving(true);
    notify('正在计算文件 SHA-256…');
    try {
      const res = await apiJson<{ data: { size: number; sha256: string } }>(
        await fetch(`/api/s3/object-data?key=${encodeURIComponent(item.key)}`, {
          headers: authHeaders,
        }),
      );
      setSelectedData(res.data);
      requestAnimationFrame(() => dialogRef.current?.show());
    } catch (error) {
      notify((error as Error).message || '读取对象摘要失败');
    } finally {
      setSaving(false);
    }
  };

  const saveData = async (beta: boolean) => {
    if (!selectedData) return;
    setSaving(true);
    try {
      await onUseUrl(selectedUrl, String(selectedData.size), selectedData.sha256, beta);
      dialogRef.current?.hide();
    } catch (error) {
      notify((error as Error).message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const crumbs = prefix ? prefix.split('/').filter(Boolean) : [];

  return (
    <M3eCard
      variant="outlined"
      className={dragging ? 'storage-drop-active' : ''}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file && !uploading) upload(file);
      }}
    >
      <div slot="content" className="admin-card storage-manager">
        <div className="storage-manager-header">
          <div>
            <M3eHeading variant="title" size="large" level={2}>
              S3 对象存储
            </M3eHeading>
            <p className="supporting-text">
              支持拖放文件到此处上传 · 当前上传目录：{prefix || 'uploads/'}
            </p>
          </div>
          <div className="storage-manager-actions">
            <input
              ref={fileInput}
              className="auth-file-input"
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload(file);
              }}
            />
            <M3eButton
              variant="filled"
              disabled={uploading}
              onClick={() => fileInput.current?.click()}
            >
              <M3eIcon slot="icon" name="upload" />
              {uploading ? '上传中…' : '上传文件'}
            </M3eButton>
            <M3eButton variant="tonal" onClick={() => load()} disabled={loading}>
              <M3eIcon slot="icon" name="refresh" />
              刷新
            </M3eButton>
          </div>
        </div>

        {(uploading || saving) && (
          <M3eLinearProgressIndicator indeterminate aria-label="处理中" />
        )}

        <div className="storage-breadcrumb">
          <M3eButton
            variant="text"
            onClick={() => {
              setPrefix('');
              setMarker('');
            }}
          >
            根目录
          </M3eButton>
          {crumbs.map((crumb, index) => {
            const value = `${crumbs.slice(0, index + 1).join('/')}/`;
            return (
              <span key={value}>
                <M3eIcon name="chevron_right" />
                <M3eButton
                  variant="text"
                  onClick={() => {
                    setPrefix(value);
                    setMarker('');
                  }}
                >
                  {crumb}
                </M3eButton>
              </span>
            );
          })}
        </div>

        <div className="storage-table">
          <div className="storage-table-head">
            <span>名称</span>
            <span>大小</span>
            <span>修改时间</span>
            <span>操作</span>
          </div>

          {loading ? (
            <div className="storage-empty">
              <M3eLinearProgressIndicator indeterminate aria-label="正在加载对象列表" />
              <p>读取中…</p>
            </div>
          ) : items.length === 0 ? (
            <div className="storage-empty">
              <M3eIcon name="folder_off" />
              <p>此文件夹为空，可将安装包拖放到此处上传</p>
            </div>
          ) : (
            items.map((item) =>
              item.type === 'directory' ? (
                <button
                  type="button"
                  className="storage-row storage-directory"
                  key={item.key}
                  onClick={() => {
                    setPrefix(item.key);
                    setMarker('');
                  }}
                >
                  <span>
                    <M3eIcon name="folder" />
                    {item.name}
                  </span>
                  <span>—</span>
                  <span>—</span>
                  <span>打开目录</span>
                </button>
              ) : (
                <div className="storage-row" key={item.key}>
                  <span>
                    <M3eIcon name={fileIconName(item.name)} />
                    {item.name}
                  </span>
                  <span>{formatSize(item.size)}</span>
                  <span>{item.updatedAt ? new Date(item.updatedAt).toLocaleString() : '—'}</span>
                  <span className="storage-actions">
                    <M3eIconButton
                      aria-label="复制下载链接"
                      onClick={() => copyText(item.url, '下载链接')}
                    >
                      <M3eIcon name="content_copy" />
                    </M3eIconButton>
                    <M3eButton variant="text" disabled={saving} onClick={() => openDataDialog(item)}>
                      填入数据
                    </M3eButton>
                    <M3eButton variant="text" onClick={() => remove(item.key)}>
                      删除
                    </M3eButton>
                  </span>
                </div>
              ),
            )
          )}
        </div>

        {marker && (
          <M3eButton variant="text" onClick={() => load(marker)}>
            加载更多
          </M3eButton>
        )}

        <M3eDialog
          ref={dialogRef}
          id="storage-link-dialog"
          dismissible
          onClosed={() => {
            setSelectedUrl('');
            setSelectedData(null);
          }}
        >
          <span slot="header">选择发布通道</span>
          <div className="storage-dialog-content">
            <p>将自动保存下载链接、文件大小和 SHA-256。</p>
            {selectedData && (
              <p>
                大小：{formatSize(selectedData.size)}，SHA-256：{selectedData.sha256}
              </p>
            )}
            <M3eButton variant="tonal" disabled={saving} onClick={() => saveData(false)}>
              <M3eIcon slot="icon" name="public" />
              正式版
            </M3eButton>
            <M3eButton variant="tonal" disabled={saving} onClick={() => saveData(true)}>
              <M3eIcon slot="icon" name="science" />
              Beta 版
            </M3eButton>
          </div>
          <div slot="actions">
            <M3eButton variant="text" disabled={saving}>
              <M3eDialogAction return-value="cancel">取消</M3eDialogAction>
            </M3eButton>
          </div>
        </M3eDialog>
      </div>
    </M3eCard>
  );
}
