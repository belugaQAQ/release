import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { M3eAppBar } from '@m3e/react/app-bar';
import { M3eFab } from '@m3e/react/fab';
import { M3eIcon } from '@m3e/react/icon';
import { M3eIconButton } from '@m3e/react/icon-button';
import { M3eNavItem } from '@m3e/react/nav-bar';
import { M3eNavRail, M3eNavRailToggle } from '@m3e/react/nav-rail';
import {
  apiJson,
  clearStoredKey,
  downloadJson,
  Echo,
  getAuthToken,
  KeyFile,
  loadStoredKey,
  notify,
  ReleaseForm,
  saveStoredKey,
} from '../utils/api';
import AuthenticationPage from './AuthenticationPage';
import EchoReviewPage from './EchoReviewPage';
import PublishPage from './PublishPage';
import SecurityPage from './SecurityPage';
import StoragePage from './StoragePage';

const EMPTY_FORM: ReleaseForm = {
  version: '',
  url: '',
  size: '',
  changelog: '',
  sha256: '',
};

export default function AdminPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [keyFile, setKeyFile] = useState<KeyFile | null>(() => loadStoredKey());
  const [known, setKnown] = useState<boolean | null>(null);
  const [authStatus, setAuthStatus] = useState('');
  const [form, setForm] = useState<ReleaseForm>(EMPTY_FORM);
  const [beta, setBeta] = useState(false);
  const [loadingRelease, setLoadingRelease] = useState(false);
  const [savingRelease, setSavingRelease] = useState(false);
  const [echoes, setEchoes] = useState<Echo[]>([]);
  const [approvedMode, setApprovedMode] = useState(false);

  const authToken = getAuthToken(keyFile);

  useEffect(() => {
    fetch('/api/verify-key')
      .then((r) => r.json())
      .then((data) => setKnown(Boolean(data.hasExistingKey)))
      .catch(() => setKnown(true));
  }, []);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    }),
    [authToken],
  );

  const loadRelease = useCallback(async () => {
    if (!authToken) return;
    setLoadingRelease(true);
    try {
      const [rel, md] = await Promise.all([
        fetch(`/api/${beta ? 'beta.json' : 'latest.json'}`).then((r) => r.json()),
        fetch(`/api/${beta ? 'betamd.md' : 'changelog.md'}`).then((r) => r.text()),
      ]);
      setForm({
        version: rel.version || '',
        url: rel.url || '',
        size: rel.size ? String(rel.size) : '',
        changelog: md || rel.changelog || '',
        sha256: rel.sha256 || '',
      });
    } catch {
      notify('无法读取发布数据');
    } finally {
      setLoadingRelease(false);
    }
  }, [authToken, beta]);

  useEffect(() => {
    loadRelease();
  }, [loadRelease]);

  const loadEchoes = useCallback(
    async (approved = approvedMode) => {
      if (!authToken) return;
      try {
        const res = await apiJson<{ echoes: Echo[] }>(
          await fetch(`/api/echoes-admin?approved=${approved}&_=${Date.now()}`, {
            headers: { ...authHeaders(), 'Cache-Control': 'no-cache' },
            cache: 'no-store',
          }),
        );
        setEchoes(res.echoes || []);
      } catch (error) {
        notify((error as Error).message || '读取回声洞失败');
      }
    },
    [approvedMode, authHeaders, authToken],
  );

  useEffect(() => {
    if (authToken && location.pathname.startsWith('/admin/echoes')) {
      loadEchoes(approvedMode);
    }
  }, [approvedMode, authToken, loadEchoes, location.pathname]);

  const importKey = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as KeyFile;
      await apiJson(
        await fetch('/api/verify-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ keyFile: parsed }),
        }),
      );
      saveStoredKey(parsed);
      setKeyFile(parsed);
      setAuthStatus('');
      notify('认证成功');
    } catch (error) {
      const message = (error as Error).message || '密钥文件无效';
      setAuthStatus(message);
      notify(message);
    }
  };

  const generateKey = async () => {
    try {
      const res = await apiJson<{ data: KeyFile }>(
        await fetch('/api/generate-key', { method: 'POST' }),
      );
      saveStoredKey(res.data);
      setKeyFile(res.data);
      downloadJson(res.data, 'stickyhomeworks-key.json');
      notify('密钥生成成功，请妥善保存下载的密钥文件');
    } catch (error) {
      const message = (error as Error).message || '密钥生成失败';
      setAuthStatus(message);
      notify(message);
    }
  };

  const saveObjectUrl = async (url: string, size: string, sha256: string, targetBeta: boolean) => {
    const [rel, md] = await Promise.all([
      fetch(`/api/${targetBeta ? 'beta.json' : 'latest.json'}`).then((r) => r.json()),
      fetch(`/api/${targetBeta ? 'betamd.md' : 'changelog.md'}`).then((r) => r.text()),
    ]);
    const next = { ...rel, url, size: Number(size), sha256 };
    if (!next.version || !next.size || !next.sha256) {
      throw new Error('该通道尚无完整版本信息，请先在发布管理中填写版本号');
    }
    await apiJson(
      await fetch('/api/update', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          data: { ...next, changelog: md || next.changelog || '' },
          beta: targetBeta,
        }),
      }),
    );
    notify(`${targetBeta ? 'Beta' : '正式'}版下载数据已自动保存`);
  };

  const submitRelease = async () => {
    if (
      !/^\d+\.\d+\.\d+\.\d+$/.test(form.version) ||
      !/^https?:\/\//.test(form.url) ||
      !/^\d+$/.test(form.size) ||
      Number(form.size) <= 0 ||
      !form.changelog.trim() ||
      !/^[\da-f]{64}$/i.test(form.sha256)
    ) {
      notify('请填写有效的版本、链接、大小、日志和 SHA-256');
      return;
    }

    setSavingRelease(true);
    try {
      const res = await apiJson<{ message?: string }>(
        await fetch('/api/update', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ data: { ...form, size: Number(form.size) }, beta }),
        }),
      );
      notify(res.message || '发布成功');
      await loadRelease();
    } catch (error) {
      notify((error as Error).message || '发布失败');
    } finally {
      setSavingRelease(false);
    }
  };

  const moderateEcho = async (id: Echo['id'], action: 'approve' | 'reject' | 'delete') => {
    try {
      const deleting = action === 'delete';
      const res = await apiJson<{ message?: string }>(
        await fetch(
          deleting
            ? `/api/echoes-admin?id=${encodeURIComponent(String(id))}&action=delete`
            : '/api/echoes-admin',
          {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ id, action }),
          },
        ),
      );
      setEchoes((prev) => prev.filter((item) => item.id !== id));
      notify(res.message || '操作成功');
    } catch (error) {
      notify((error as Error).message || '操作失败');
    }
  };

  const resetKey = async () => {
    if (!confirm('确定重置密钥？旧密钥将立即失效。')) return;
    try {
      const res = await apiJson<{ data: { newKeyFile: KeyFile } }>(
        await fetch('/api/reset-key', { method: 'POST', headers: authHeaders() }),
      );
      saveStoredKey(res.data.newKeyFile);
      setKeyFile(res.data.newKeyFile);
      downloadJson(res.data.newKeyFile, 'stickyhomeworks-key-reset.json');
      notify('密钥重置成功，请保存新密钥文件');
    } catch (error) {
      notify((error as Error).message || '密钥重置失败');
    }
  };

  const logout = () => {
    clearStoredKey();
    setKeyFile(null);
    notify('已退出管理员会话');
  };

  if (!keyFile) {
    return (
      <AuthenticationPage
        known={known}
        status={authStatus}
        onImport={importKey}
        onGenerate={generateKey}
        onExit={() => navigate('/')}
      />
    );
  }

  const currentPath = location.pathname;

  return (
    <>
      <M3eAppBar size="small">
        <div slot="title" className="app-brand">
          <img className="app-logo" src="/favicon.svg" alt="" />
          <span>StickyHomeworks2 API · 管理</span>
        </div>
        <M3eIconButton slot="trailing" aria-label="查看公开页面" onClick={() => navigate('/')}>
          <M3eIcon name="open_in_new" />
        </M3eIconButton>
      </M3eAppBar>

      <div className="admin-shell">
        <M3eNavRail id="admin-nav-rail" mode="auto" aria-label="管理导航">
          <M3eIconButton toggle>
            <M3eIcon name="menu" />
            <M3eIcon slot="selected" name="menu_open" />
            <M3eNavRailToggle for="admin-nav-rail" />
          </M3eIconButton>

          <M3eFab size="small" onClick={() => navigate('/')}>
            <M3eIcon name="arrow_back" />
            <span slot="label">返回前台</span>
          </M3eFab>

          <M3eNavItem
            selected={currentPath === '/admin' || currentPath.startsWith('/admin/publish')}
            onClick={() => navigate('/admin/publish')}
          >
            <M3eIcon slot="icon" name="edit" />
            发布管理
          </M3eNavItem>

          <M3eNavItem
            selected={currentPath.startsWith('/admin/storage')}
            onClick={() => navigate('/admin/storage')}
          >
            <M3eIcon slot="icon" name="cloud" />
            对象存储
          </M3eNavItem>

          <M3eNavItem
            selected={currentPath.startsWith('/admin/echoes')}
            onClick={() => navigate('/admin/echoes')}
          >
            <M3eIcon slot="icon" name="feedback" />
            回声管理
          </M3eNavItem>

          <M3eNavItem
            selected={currentPath.startsWith('/admin/security')}
            onClick={() => navigate('/admin/security')}
          >
            <M3eIcon slot="icon" name="settings" />
            安全设置
          </M3eNavItem>
        </M3eNavRail>

        <div className="admin-content">
          <Routes>
            <Route
              path="publish"
              element={
                <PublishPage
                  beta={beta}
                  form={form}
                  loading={loadingRelease}
                  saving={savingRelease}
                  onBeta={setBeta}
                  onChange={(key, value) => setForm((prev) => ({ ...prev, [key]: value }))}
                  onSubmit={submitRelease}
                />
              }
            />
            <Route
              path="storage"
              element={<StoragePage authToken={authToken} onUseUrl={saveObjectUrl} />}
            />
            <Route
              path="echoes"
              element={
                <EchoReviewPage
                  echoes={echoes}
                  approved={approvedMode}
                  onMode={setApprovedMode}
                  onRefresh={() => loadEchoes(approvedMode)}
                  onModerate={moderateEcho}
                />
              }
            />
            <Route
              path="security"
              element={
                <SecurityPage
                  keyId={keyFile.meta.keyId}
                  createdAt={keyFile.meta.createdAt}
                  onReset={resetKey}
                  onLogout={logout}
                />
              }
            />
            <Route path="*" element={<Navigate to="/admin/publish" replace />} />
          </Routes>
        </div>
      </div>
    </>
  );
}
