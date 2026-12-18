import { M3eButton } from '@m3e/react/button';
import { M3eCard } from '@m3e/react/card';
import { M3eHeading } from '@m3e/react/heading';
import { M3eIcon } from '@m3e/react/icon';

type Props = {
  keyId: string;
  createdAt?: string;
  onReset: () => void;
  onLogout: () => void;
};

export default function SecurityPage({ keyId, createdAt, onReset, onLogout }: Props) {
  return (
    <M3eCard variant="outlined">
      <div slot="content" className="admin-card">
        <div>
          <M3eHeading variant="title" size="large" level={2}>
            安全设置
          </M3eHeading>
          <p className="supporting-text">
            当前密钥 ID：{keyId}
            {createdAt ? ` · 创建于 ${new Date(createdAt).toLocaleString()}` : ''}
          </p>
        </div>

        <p className="supporting-text">
          重置密钥后将立即吊销当前密钥并自动下载新的 `.json` 密钥文件，请妥善保管。
        </p>

        <div className="security-actions">
          <M3eButton onClick={onReset} variant="tonal">
            <M3eIcon slot="icon" name="key" />
            重置密钥
          </M3eButton>
          <M3eButton onClick={onLogout} variant="text">
            <M3eIcon slot="icon" name="logout" />
            退出当前会话
          </M3eButton>
        </div>
      </div>
    </M3eCard>
  );
}
