'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { errorText, fieldClass, metaFetch } from './api';

type List<T> = { items: T[]; next?: string | null };
const socialUrl = '/api/meta/social/manage';
const publishUrl = '/api/meta/social/publishing';

function query(path: string, connectionId: string, params: Record<string, string> = {}) {
  return `${path}?${new URLSearchParams({ connection_id: connectionId, ...params })}`;
}

function dateLabel(value?: string) {
  return value ? new Date(value).toLocaleString() : '';
}

export function SocialInbox({ id, hasInstagram, canReply }: { id: string; hasInstagram: boolean; canReply: boolean }) {
  const [platform, setPlatform] = useState('messenger');
  return (
    <div className="space-y-3">
      <label className="block max-w-52 text-sm">Messaging channel
        <select className={fieldClass} value={platform} onChange={(event) => setPlatform(event.target.value)}>
          <option value="messenger">Messenger</option>
          {hasInstagram && <option value="instagram">Instagram</option>}
        </select>
      </label>
      <InboxChannel key={platform} id={id} platform={platform} canReply={canReply} />
    </div>
  );
}

type Thread = { id: string; updated_time?: string; customer?: { name?: string; username?: string } };
type Message = { id: string; created_time: string; outgoing: boolean; message?: string };

function InboxChannel({ id, platform, canReply }: { id: string; platform: string; canReply: boolean }) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selected, setSelected] = useState('');
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async (after = '') => {
    try {
      const result = await metaFetch<List<Thread>>(query(socialUrl, id, { view: 'inbox', platform, after }));
      setThreads((current) => after ? [...current, ...result.items] : result.items);
      setNext(result.next ?? null);
      setError('');
    } catch (error) {
      setError(errorText(error));
    } finally {
      setLoading(false);
    }
  }, [id, platform]);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(15rem,1fr)_minmax(0,2fr)]">
      <Card>
        <CardHeader><CardTitle>Conversations</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Button size="sm" variant="outline" onClick={() => load()}>Refresh</Button>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {!threads.length && !error && <p className="text-sm text-muted-foreground">{loading ? 'Loading conversations…' : 'No conversations yet.'}</p>}
          {threads.map((thread) => (
            <button key={thread.id} type="button" aria-pressed={selected === thread.id} onClick={() => setSelected(thread.id)}
              className="block w-full rounded-md border px-3 py-2 text-left text-sm aria-pressed:border-primary aria-pressed:bg-muted">
              <span className="block font-medium">{thread.customer?.name || thread.customer?.username || 'Conversation'}</span>
              <span className="text-xs text-muted-foreground">{dateLabel(thread.updated_time)}</span>
            </button>
          ))}
          {next && <Button size="sm" variant="outline" onClick={() => load(next)}>More conversations</Button>}
        </CardContent>
      </Card>
      {selected && <ThreadDetail key={selected} id={id} platform={platform} thread={selected} canReply={canReply} />}
    </div>
  );
}

function ThreadDetail({ id, platform, thread, canReply }: { id: string; platform: string; thread: string; canReply: boolean }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState('');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const result = await metaFetch<List<Message>>(query(socialUrl, id, { view: 'thread', platform, id: thread }));
      setMessages(result.items);
      setError('');
    } catch (error) {
      setError(errorText(error));
    }
  }, [id, platform, thread]);

  useEffect(() => { void load(); }, [load]);

  async function send(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await metaFetch<{ id: string }>(socialUrl, 'POST', {
        action: 'send_message', connection_id: id, platform, thread_id: thread, message: value,
      });
      setMessages((current) => [...current, {
        id: response.id, outgoing: true, created_time: new Date().toISOString(), message: value,
      }]);
      setValue('');
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle>Messages</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="max-h-96 space-y-2 overflow-auto">
          {messages.map((message) => (
            <div key={message.id} className={`max-w-[85%] break-words rounded-lg px-3 py-2 text-sm ${message.outgoing ? 'ml-auto bg-primary/10' : 'bg-muted'}`}>
              <p className="whitespace-pre-wrap">{message.message || 'Attachment'}</p>
              <time className="text-xs text-muted-foreground">{dateLabel(message.created_time)}</time>
            </div>
          ))}
        </div>
        {canReply && !error && (
          <form className="flex gap-2" onSubmit={send}>
            <Input aria-label="Reply" placeholder="Write a reply" value={value} onChange={(event) => setValue(event.target.value)} maxLength={1000} required />
            <Button type="submit" disabled={busy || !value.trim()}>Send reply</Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

type Post = { id: string; message?: string; permalink_url?: string; created_time?: string };
type Comment = {
  id: string; from?: { name?: string }; message?: string; created_time?: string;
  is_hidden?: boolean; can_hide?: boolean; can_remove?: boolean;
};
type PageMetric = { name: string; title: string; values: Array<{ value: unknown; end_time: string }> };

export function FacebookPageTools({ id, canReply }: { id: string; canReply: boolean }) {
  const [tab, setTab] = useState<'comments' | 'insights'>('comments');
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button size="sm" variant={tab === 'comments' ? 'secondary' : 'ghost'} onClick={() => setTab('comments')}>Post comments</Button>
        <Button size="sm" variant={tab === 'insights' ? 'secondary' : 'ghost'} onClick={() => setTab('insights')}>Page insights</Button>
      </div>
      {tab === 'insights' ? <PageInsights id={id} /> : <PagePosts id={id} canReply={canReply} />}
    </div>
  );
}

function PagePosts({ id, canReply }: { id: string; canReply: boolean }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [postId, setPostId] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(async (after = '') => {
    try {
      const result = await metaFetch<List<Post>>(query(socialUrl, id, { view: 'posts', after }));
      setPosts((current) => after ? [...current, ...result.items] : result.items);
      setNext(result.next ?? null);
      setError('');
    } catch (error) { setError(errorText(error)); }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  return (
    <Card>
      <CardHeader><CardTitle>Facebook posts</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <label className="block text-sm">Post
          <select className={fieldClass} value={postId} onChange={(event) => setPostId(event.target.value)}>
            <option value="">Select a post</option>
            {posts.map((post) => <option key={post.id} value={post.id}>{dateLabel(post.created_time)} · {post.message?.slice(0, 90) || 'Media post'}</option>)}
          </select>
        </label>
        {next && <Button size="sm" variant="outline" onClick={() => load(next)}>More posts</Button>}
        {postId && <PostComments key={postId} id={id} postId={postId} canReply={canReply} />}
      </CardContent>
    </Card>
  );
}

function PostComments({ id, postId, canReply }: { id: string; postId: string; canReply: boolean }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (after = '') => {
    try {
      const result = await metaFetch<List<Comment>>(query(socialUrl, id, { view: 'comments', id: postId, after }));
      setComments((current) => after ? [...current, ...result.items] : result.items);
      setNext(result.next ?? null);
      setError('');
    } catch (error) { setError(errorText(error)); }
  }, [id, postId]);

  useEffect(() => { void load(); }, [load]);

  async function action(commentId: string, action: string, message?: string) {
    if (action === 'delete' && !window.confirm('Permanently delete this comment from Facebook?')) return;
    setBusy(true);
    try {
      await metaFetch(socialUrl, 'POST', { action, connection_id: id, post_id: postId, comment_id: commentId, message });
      setReplyTo('');
      toast.success(action === 'reply_comment' ? 'Reply published' : 'Comment updated');
      await load();
    } catch (error) { toast.error(errorText(error)); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!comments.length && !error && <p className="text-sm text-muted-foreground">No comments to display.</p>}
      {comments.map((comment) => (
        <div key={comment.id} className="space-y-2 rounded-md border p-3 text-sm">
          <p className="text-muted-foreground">{comment.from?.name || 'Facebook user'} · {dateLabel(comment.created_time)}{comment.is_hidden ? ' · Hidden' : ''}</p>
          <p className="break-words">{comment.message || 'Attachment'}</p>
          {canReply && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => setReplyTo(comment.id)}>Reply</Button>
              {comment.can_hide && <Button size="sm" variant="outline" disabled={busy} onClick={() => action(comment.id, comment.is_hidden ? 'unhide' : 'hide')}>{comment.is_hidden ? 'Unhide' : 'Hide'}</Button>}
              {comment.can_remove && <Button size="sm" variant="ghost" disabled={busy} onClick={() => action(comment.id, 'delete')}>Delete</Button>}
            </div>
          )}
          {replyTo === comment.id && (
            <form className="flex gap-2" onSubmit={(event) => {
              event.preventDefault();
              const message = String(new FormData(event.currentTarget).get('message') ?? '');
              void action(comment.id, 'reply_comment', message);
            }}>
              <Input aria-label="Public comment reply" name="message" maxLength={1000} required />
              <Button type="submit" disabled={busy}>Publish reply</Button>
            </form>
          )}
        </div>
      ))}
      {next && <Button size="sm" variant="outline" onClick={() => load(next)}>More comments</Button>}
    </div>
  );
}

function PageInsights({ id }: { id: string }) {
  const [days, setDays] = useState('30');
  const [metrics, setMetrics] = useState<PageMetric[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let mounted = true;
    void metaFetch<List<PageMetric>>(query(socialUrl, id, { view: 'insights', days })).then((data) => {
      if (mounted) { setMetrics(data.items); setError(''); }
    }).catch((error) => { if (mounted) setError(errorText(error)); });
    return () => { mounted = false; };
  }, [id, days]);

  return (
    <Card>
      <CardHeader><CardTitle>Page insights</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <label className="block max-w-44 text-sm">Time range
          <select className={fieldClass} value={days} onChange={(event) => setDays(event.target.value)}>
            <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
          </select>
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {!error && !metrics.length && <p className="text-sm text-muted-foreground">No insights returned for this range.</p>}
        {!error && <div className="grid gap-3 md:grid-cols-3">
          {metrics.map((metric) => (
            <details key={metric.name} className="rounded-md border p-3 text-sm" open>
              <summary className="cursor-pointer font-medium">{metric.title || metric.name}</summary>
              <div className="mt-2 max-h-56 space-y-1 overflow-auto">
                {metric.values.filter((value) => typeof value.value === 'number').slice().reverse().map((value) => (
                  <div key={value.end_time} className="flex justify-between gap-2 text-muted-foreground">
                    <span>{new Date(value.end_time).toLocaleDateString()}</span><span>{Number(value.value).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>}
      </CardContent>
    </Card>
  );
}

type PublishMedia = { id: string; caption?: string; media_type?: string; permalink?: string; timestamp?: string };
type Publications = {
  drafts: Array<{ request_id: string; result_id: string | null; status: string; created_at: string }>;
  media: PublishMedia[];
  stories: PublishMedia[];
  storyError?: string | null;
};

export function InstagramPublishing({ id, canPublish }: { id: string; canPublish: boolean }) {
  const [items, setItems] = useState<Publications>({ drafts: [], media: [], stories: [] });
  const [format, setFormat] = useState('photo');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [prepareId, setPrepareId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await metaFetch<Publications>(query(publishUrl, id)));
      setError('');
    } catch (error) { setError(errorText(error)); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const requestId = prepareId ?? crypto.randomUUID();
    setPrepareId(requestId);
    setBusy(true);
    try {
      await metaFetch(publishUrl, 'POST', {
        ...Object.fromEntries(new FormData(form)), action: 'prepare', request_id: requestId,
        format, connection_id: id,
      });
      form.reset();
      setPrepareId(null);
      toast.success('Media prepared. Select Publish when ready.');
      await load();
    } catch (error) { toast.error(errorText(error)); }
    finally { setBusy(false); }
  }

  async function publish(requestId: string) {
    if (!window.confirm('Publish this media to the connected Instagram profile now?')) return;
    setBusy(true);
    try {
      await metaFetch(publishUrl, 'POST', { action: 'publish', request_id: requestId, connection_id: id });
      toast.success('Published on Instagram');
      await load();
    } catch (error) { toast.error(errorText(error)); }
    finally { setBusy(false); }
  }

  const galleries = [{ heading: 'Recent posts', media: items.media }, { heading: 'Active Stories', media: items.stories }];
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Publish to Instagram</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {canPublish && (
            <form className="grid gap-3 md:grid-cols-2" onSubmit={prepare} onChange={() => setPrepareId(null)}>
              <label className="space-y-1 text-sm">Format
                <select className={fieldClass} value={format} onChange={(event) => setFormat(event.target.value)}>
                  <option value="photo">Photo post</option><option value="reel">Reel</option>
                  <option value="story_photo">Photo Story</option><option value="story_video">Video Story</option>
                </select>
              </label>
              <label className="space-y-1 text-sm">Public media URL<Input type="url" name="media_url" required maxLength={2048} placeholder="https://…" /></label>
              {!format.startsWith('story') && <label className="space-y-1 text-sm md:col-span-2">Caption<Input name="caption" maxLength={2200} /></label>}
              <Button type="submit" disabled={busy}>Prepare media</Button>
            </form>
          )}
          {items.drafts.map((draft) => (
            <div key={draft.request_id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm">
              <span>{dateLabel(draft.created_at)} · {draft.status === 'complete' ? 'Published' : draft.result_id ? 'Draft' : 'Preparing'}</span>
              {canPublish && draft.result_id && draft.status !== 'complete' && <Button size="sm" variant="outline" disabled={busy} onClick={() => publish(draft.request_id)}>Publish</Button>}
            </div>
          ))}
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {galleries.map(({ heading, media }) => (
          <Card key={heading}>
            <CardHeader><CardTitle>{heading}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {heading === 'Active Stories' && items.storyError && <p role="alert" className="text-destructive">{items.storyError}</p>}
              {!media.length && <p className="text-muted-foreground">No media to display.</p>}
              {media.map((item) => <p key={item.id}>{dateLabel(item.timestamp)} · {item.caption || item.media_type || 'Media'}
                {item.permalink && /^https:\/\/(?:www\.)?instagram\.com\//.test(item.permalink) &&
                  <a className="ml-2 underline" href={item.permalink} target="_blank" rel="noreferrer">View</a>}
              </p>)}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
