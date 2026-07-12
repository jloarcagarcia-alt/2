'use client';

import { useState, type FormEvent } from 'react';
import {
  addComment,
  removeComment,
  type CommentDto,
  type CommentableType,
} from '@/lib/api-client/comments';
import { ApiError } from '@/lib/api-client/http';
import type { UserDto } from '@/lib/api-client/auth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

export function CommentsPanel({
  accessToken,
  currentUser,
  entityType,
  entityId,
  comments,
  userName,
  onChange,
}: {
  accessToken: string | null;
  currentUser: UserDto | null;
  entityType: CommentableType;
  entityId: string;
  comments: CommentDto[];
  userName: (id: string | null) => string;
  onChange: (comments: CommentDto[]) => void;
}) {
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !content.trim()) return;
    setError(null);
    try {
      const comment = await addComment(accessToken, entityType, entityId, content.trim());
      onChange([...comments, comment]);
      setContent('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo publicar el comentario');
    }
  };

  const remove = async (commentId: string) => {
    if (!accessToken) return;
    try {
      await removeComment(accessToken, entityType, entityId, commentId);
      onChange(comments.filter((c) => c.id !== commentId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el comentario');
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {comments.length === 0 && (
        <p className="text-sm text-muted-foreground">Todavía no hay comentarios.</p>
      )}
      {comments.map((c) => {
        const canDelete =
          currentUser && (currentUser.id === c.userId || currentUser.role === 'ADMIN');
        return (
          <div key={c.id} className="text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium">{userName(c.userId)}</span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {new Date(c.createdAt).toLocaleString('es')}
                </span>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => void remove(c.id)}
                    className="text-xs text-muted-foreground hover:text-red-600"
                  >
                    Eliminar
                  </button>
                )}
              </div>
            </div>
            <p className="text-muted-foreground">{c.content}</p>
          </div>
        );
      })}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <form onSubmit={add} className="flex flex-col gap-2 border-t border-border pt-3">
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Escribe un comentario…"
        />
        <Button type="submit" size="sm" className="self-end" disabled={!content.trim()}>
          Comentar
        </Button>
      </form>
    </div>
  );
}
