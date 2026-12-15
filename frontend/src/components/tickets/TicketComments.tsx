import { useEffect, useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import type { ApiUser, Ticket, TicketComment } from '../../models';
import { addComment, listComments } from '../../services';
import { errorMessage, formatDateTime, roleLabel, userInitials } from '../../utils';

const MAX_LENGTH = 2000;

interface TicketCommentsProps {
  token: string;
  ticket: Ticket;
  currentUser: ApiUser;
  /** Called after a comment is saved, so the history can refresh. */
  onPosted?: () => void;
}

/** The conversation on a ticket between the employee and support staff. */
export function TicketComments({ token, ticket, currentUser, onPosted }: TicketCommentsProps) {
  const [comments, setComments] = useState<TicketComment[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [text, setText] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [postError, setPostError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setComments(null);
    setLoadError('');
    listComments(token, ticket)
      .then((list) => { if (!cancelled) setComments(list); })
      .catch((error) => { if (!cancelled) setLoadError(errorMessage(error)); });
    return () => { cancelled = true; };
  }, [token, ticket.recordId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    setIsPosting(true);
    setPostError('');
    try {
      const created = await addComment(token, ticket, body);
      setComments((current) => [...(current ?? []), created]);
      setText('');
      onPosted?.();
    } catch (error) {
      setPostError(errorMessage(error));
    } finally {
      setIsPosting(false);
    }
  }

  return (
    <div className="detail-comments">
      <div className="detail-section-title">Comments</div>
      {loadError && <p className="settings-feedback settings-feedback--error" role="alert">{loadError}</p>}
      {comments && !comments.length && <p className="hover-card-empty">No comments yet. Start the conversation below.</p>}
      {comments && comments.length > 0 && (
        <ul className="comment-list" aria-label="Comments">
          {comments.map((comment) => {
            const name = comment.author_name ?? 'Former user';
            return (
              <li key={comment.id} className={String(comment.author_id) === String(currentUser.id) ? 'comment comment--mine' : 'comment'}>
                <span className="update-avatar" aria-hidden="true">{userInitials(name)}</span>
                <div>
                  <strong>{name}</strong>
                  {comment.author_role && <em>{roleLabel(comment.author_role)}</em>}
                  <p>{comment.body}</p>
                  <time dateTime={comment.created_at}>{formatDateTime(comment.created_at)}</time>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <form className="comment-form" onSubmit={submit}>
        <label className="sr-only" htmlFor="new-comment">Write a comment</label>
        <textarea id="new-comment" value={text} onChange={(event) => setText(event.target.value)} maxLength={MAX_LENGTH} rows={3} placeholder="Write a comment…" />
        {postError && <p className="settings-feedback settings-feedback--error" role="alert">{postError}</p>}
        <button type="submit" className="button button-primary" disabled={isPosting || !text.trim()}><Send size={15} /> {isPosting ? 'Posting…' : 'Post comment'}</button>
      </form>
    </div>
  );
}
