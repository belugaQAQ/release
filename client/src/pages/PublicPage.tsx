import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { M3eAppBar } from '@m3e/react/app-bar';
import { M3eButton } from '@m3e/react/button';
import { M3eCard } from '@m3e/react/card';
import { M3eChip } from '@m3e/react/chips';
import { M3eDivider } from '@m3e/react/divider';
import { M3eFab } from '@m3e/react/fab';
import { M3eFormField } from '@m3e/react/form-field';
import { M3eHeading } from '@m3e/react/heading';
import { M3eIcon } from '@m3e/react/icon';
import { M3eIconButton } from '@m3e/react/icon-button';
import { M3eList, M3eListItem } from '@m3e/react/list';
import { M3eLinearProgressIndicator } from '@m3e/react/progress-indicator';
import { M3eButtonSegment, M3eSegmentedButton } from '@m3e/react/segmented-button';
import { apiJson, copyText, Echo, formatSize, notify, Release } from '../utils/api';

const EMPTY_RELEASE: Release = {
  version: '0.0.0.0',
  url: '',
  size: 0,
  changelog: '',
  sha256: '',
  releaseDate: '',
};

export default function PublicPage() {
  const navigate = useNavigate();
  const [release, setRelease] = useState<Release>(EMPTY_RELEASE);
  const [beta, setBeta] = useState(false);
  const [markdown, setMarkdown] = useState('');
  const [loadingRelease, setLoadingRelease] = useState(true);
  const [echoes, setEchoes] = useState<Echo[]>([]);
  const [echoText, setEchoText] = useState('');
  const [echoUser, setEchoUser] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serviceOk, setServiceOk] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingRelease(true);
    Promise.all([
      fetch(`/api/${beta ? 'beta.json' : 'latest.json'}`).then((r) => r.json()),
      fetch(`/api/${beta ? 'betamd.md' : 'changelog.md'}`).then((r) => r.text()),
    ])
      .then(([rel, md]) => {
        if (!active) return;
        setRelease(rel);
        setMarkdown(md);
        setServiceOk(true);
      })
      .catch(() => {
        if (active) setServiceOk(false);
      })
      .finally(() => {
        if (active) setLoadingRelease(false);
      });
    return () => {
      active = false;
    };
  }, [beta]);

  useEffect(() => {
    fetch('/api/echoes')
      .then((r) => r.json())
      .then((list) => {
        if (Array.isArray(list)) setEchoes(list);
      })
      .catch(() => {});
  }, []);

  const submitEcho = async () => {
    if (!echoText.trim() || !echoUser.trim()) {
      notify('请填写留言和称呼');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiJson<{ message?: string }>(
        await fetch('/api/echoes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: echoText.trim(), user: echoUser.trim() }),
        }),
      );
      notify(res.message || '留言已提交，等待审核');
      setEchoText('');
      setEchoUser('');
    } catch (error) {
      notify((error as Error).message || '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <M3eAppBar size="small" for="page-scroll">
        <div slot="title" className="app-brand">
          <img className="app-logo" src="/favicon.svg" alt="" />
          <span>StickyHomeworks2 API</span>
        </div>
        <M3eSegmentedButton slot="trailing" aria-label="发布通道">
          <M3eButtonSegment checked={!beta} onClick={() => setBeta(false)}>
            稳定版
          </M3eButtonSegment>
          <M3eButtonSegment checked={beta} onClick={() => setBeta(true)}>
            Beta
          </M3eButtonSegment>
        </M3eSegmentedButton>
      </M3eAppBar>

      {loadingRelease && (
        <M3eLinearProgressIndicator className="top-progress" indeterminate aria-label="正在加载版本信息" />
      )}

      <div id="page-scroll" className="page-scroll">
        <main>
          <section key={beta ? 'beta' : 'stable'} className="hero release-transition">
            <div className="hero-badges">
              <p className="eyebrow">{beta ? 'EARLY ACCESS' : 'LATEST RELEASE'}</p>
              <M3eChip>
                <M3eIcon slot="icon" name={beta ? 'science' : 'verified'} />
                {beta ? '测试通道' : '稳定通道'}
              </M3eChip>
            </div>

            <M3eHeading variant="display" size="large">
              {release.version}
            </M3eHeading>

            <p className="date">
              {release.releaseDate ? `发布于 ${new Date(release.releaseDate).toLocaleString()}` : '尚无发布记录'}
            </p>

            <div className="hero-actions">
              {release.url ? (
                <M3eButton href={release.url} target="_blank" variant="filled">
                  <M3eIcon slot="icon" name="download" />
                  下载更新{release.size ? ` (${formatSize(release.size)})` : ''}
                </M3eButton>
              ) : (
                <M3eButton variant="tonal" disabled>
                  <M3eIcon slot="icon" name="hourglass_empty" />
                  暂无可用安装包
                </M3eButton>
              )}
            </div>
          </section>

          <section className="grid">
            <M3eCard className="release-card" variant="elevated">
              <div slot="content">
                <M3eHeading variant="title" size="large" level={2}>
                  版本说明
                </M3eHeading>
                <div className="markdown-body">
                  <ReactMarkdown>{markdown || release.changelog || '暂无更新日志'}</ReactMarkdown>
                </div>
              </div>
            </M3eCard>

            <M3eCard className="meta-card" variant="outlined">
              <div slot="content">
                <M3eHeading variant="title" size="large" level={2}>
                  校验信息
                </M3eHeading>
                <M3eList>
                  <M3eListItem>
                    <span slot="overline">文件大小</span>
                    {release.size ? `${formatSize(release.size)} (${release.size.toLocaleString()} B)` : '—'}
                  </M3eListItem>
                  <M3eDivider />
                  <M3eListItem>
                    <span slot="overline">SHA-256</span>
                    <span className="hash" slot="supporting-text">
                      {release.sha256 || '—'}
                    </span>
                    {release.sha256 && (
                      <M3eIconButton
                        slot="trailing"
                        aria-label="复制 SHA-256"
                        onClick={() => copyText(release.sha256, ' SHA-256')}
                      >
                        <M3eIcon name="content_copy" />
                      </M3eIconButton>
                    )}
                  </M3eListItem>
                </M3eList>
              </div>
            </M3eCard>
          </section>

          <M3eCard className="echo" variant="filled">
            <div slot="content" className="echo-layout">
              <div className="echo-intro">
                <M3eHeading variant="headline" size="small" level={2}>
                  快来发个颠
                </M3eHeading>
                <p>分享你的精神状态，审核通过后会展示在下方回声洞。</p>

                {echoes.length > 0 ? (
                  <div className="echo-wall">
                    {echoes.map((item) => (
                      <div key={item.id} className="echo-bubble">
                        <div className="echo-bubble-header">
                          <span className="echo-avatar" aria-hidden="true">
                            {item.user.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="echo-bubble-author">{item.user}</span>
                          {item.created_at && (
                            <span className="echo-bubble-date">
                              {new Date(item.created_at).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        <p className="echo-bubble-text">{item.text}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="supporting-text echo-empty">还没有审核通过的留言，来当第一个吧～</p>
                )}
              </div>

              <div className="form">
                <M3eFormField variant="outlined">
                  <label slot="label" htmlFor="echo-user">
                    你的称呼
                  </label>
                  <input
                    id="echo-user"
                    value={echoUser}
                    onChange={(e) => setEchoUser(e.target.value)}
                  />
                </M3eFormField>
                <M3eFormField variant="outlined">
                  <label slot="label" htmlFor="echo-text">
                    想说点什么？
                  </label>
                  <textarea
                    id="echo-text"
                    value={echoText}
                    onChange={(e) => setEchoText(e.target.value)}
                  />
                </M3eFormField>
                <M3eButton onClick={submitEcho} variant="tonal" disabled={submitting}>
                  <M3eIcon slot="icon" name="send" />
                  {submitting ? '发送中…' : '发送留言'}
                </M3eButton>
              </div>
            </div>
          </M3eCard>

          <footer>
            {serviceOk ? '服务状态正常' : '暂时无法连接服务'} <span>·</span> StickyHomeworks2 API
          </footer>
        </main>
      </div>

      <M3eFab
        className="admin-entry"
        size="medium"
        variant="primary"
        aria-label="进入管理后台"
        onClick={() => navigate('/admin')}
      >
        <M3eIcon name="admin_panel_settings" />
        <span slot="label">管理后台</span>
      </M3eFab>
    </>
  );
}
