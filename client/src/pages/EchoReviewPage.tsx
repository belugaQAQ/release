import { M3eButton } from '@m3e/react/button';
import { M3eCard } from '@m3e/react/card';
import { M3eHeading } from '@m3e/react/heading';
import { M3eIcon } from '@m3e/react/icon';
import { M3eList, M3eListItem } from '@m3e/react/list';
import { M3eButtonSegment, M3eSegmentedButton } from '@m3e/react/segmented-button';
import { Echo } from '../utils/api';

type Props = {
  echoes: Echo[];
  approved: boolean;
  onMode: (approved: boolean) => void;
  onRefresh: () => void;
  onModerate: (id: Echo['id'], action: 'approve' | 'reject' | 'delete') => void;
};

export default function EchoReviewPage({
  echoes,
  approved,
  onMode,
  onRefresh,
  onModerate,
}: Props) {
  return (
    <M3eCard variant="outlined">
      <div slot="content" className="admin-card">
        <div className="admin-section-title">
          <div>
            <M3eHeading variant="title" size="large" level={2}>
              {approved ? '已通过回声洞' : '待审核回声洞'}（{echoes.length}）
            </M3eHeading>
            <p className="supporting-text">
              {approved ? '已公开展示在首页回声洞的留言' : '需要管理员审核后才会公开展示'}
            </p>
          </div>

          <div className="admin-actions">
            <M3eSegmentedButton aria-label="回声状态筛选">
              <M3eButtonSegment checked={!approved} onClick={() => onMode(false)}>
                待审核
              </M3eButtonSegment>
              <M3eButtonSegment checked={approved} onClick={() => onMode(true)}>
                已通过
              </M3eButtonSegment>
            </M3eSegmentedButton>
            <M3eButton onClick={onRefresh} variant="tonal">
              <M3eIcon slot="icon" name="refresh" />
              刷新
            </M3eButton>
          </div>
        </div>

        {echoes.length === 0 ? (
          <div className="storage-empty">
            <M3eIcon name="forum" />
            <p>{approved ? '暂无已通过留言' : '暂无待审核留言'}</p>
          </div>
        ) : (
          <M3eList>
            {echoes.map((item) => (
              <M3eListItem key={item.id}>
                <span slot="overline">{item.user}</span>
                <span slot="supporting-text">
                  {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
                </span>
                <span>{item.text}</span>
                <span slot="trailing" className="echo-trailing">
                  {approved ? (
                    <M3eButton onClick={() => onModerate(item.id, 'delete')} variant="text">
                      删除
                    </M3eButton>
                  ) : (
                    <>
                      <M3eButton onClick={() => onModerate(item.id, 'approve')} variant="tonal">
                        同意
                      </M3eButton>
                      <M3eButton onClick={() => onModerate(item.id, 'reject')} variant="text">
                        拒绝
                      </M3eButton>
                    </>
                  )}
                </span>
              </M3eListItem>
            ))}
          </M3eList>
        )}
      </div>
    </M3eCard>
  );
}
