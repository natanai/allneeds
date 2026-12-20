import { Action, Notice } from '../../ui';
import type { SharedFeedResources } from '../../app/appResources';

export function MoreStrategies({ feed, loading, onMore }: {
  feed: SharedFeedResources;
  loading: boolean;
  onMore: () => void;
}) {
  if (!feed.nextCursor) return null;
  return (
    <>
      {feed.error && !loading ? <Notice role="status">{feed.error}</Notice> : null}
      <Action type="button" disabled={loading} onClick={onMore}>
        {loading ? 'Loading…' : 'Load more strategies'}
      </Action>
    </>
  );
}
