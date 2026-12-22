import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, MessageSquare, Send } from 'lucide-react';
import { formatTimestamp, ListingMessage } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserMessages, replyToMessage } from '../services/firestoreService';
import { formatFriendlyFirestoreError } from '../firebase';

interface MessagesViewProps {
  onBack?: () => void;
}

export function MessagesView({ onBack }: MessagesViewProps) {
  const { firebaseUser, isAdmin, signIn } = useAuth();
  const [messages, setMessages] = useState<ListingMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'received' | 'sent'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchUserMessages(firebaseUser.uid);
      setMessages(data);
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const filtered = useMemo(() => {
    if (!firebaseUser) return [];
    if (filter === 'received') return messages.filter((m) => m.listingOwnerId === firebaseUser.uid);
    if (filter === 'sent') return messages.filter((m) => m.senderId === firebaseUser.uid);
    return messages;
  }, [messages, filter, firebaseUser]);

  const handleReply = async (msg: ListingMessage) => {
    if (!firebaseUser) return;
    const text = (replyDrafts[msg.id] || '').trim();
    if (text.length < 2) return;
    setReplyingId(msg.id);
    setError(null);
    try {
      await replyToMessage(msg.id, firebaseUser.uid, text);
      setReplyDrafts((prev) => ({ ...prev, [msg.id]: '' }));
      await loadMessages();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setReplyingId(null);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="max-w-2xl mx-auto px-4 md:px-6 pt-5 md:pt-10 pb-24 space-y-4">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#56605A] hover:text-[#14533D] min-h-[36px] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回我的</span>
          </button>
        )}
        <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 md:p-10 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#171C19]">在线留言中心</h1>
          <p className="text-sm text-[#56605A] leading-relaxed">
            登录后可查看您发送的询盘留言与收到的商户报价回复。
          </p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg cursor-pointer"
          >
            立即登录
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 pt-4 md:pt-8 pb-24 md:pb-16 space-y-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#56605A] hover:text-[#14533D] min-h-[36px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回我的</span>
        </button>
      )}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E7E3] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#171C19]">在线留言</h1>
          <p className="text-sm text-[#56605A] mt-1">管理发出的采购/供货询盘及收到的客户咨询。</p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EAECE9] rounded-lg w-fit">
          {[
            { id: 'all' as const, label: '全部留言' },
            { id: 'received' as const, label: '收到的询盘' },
            { id: 'sent' as const, label: '我发出的' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[34px] px-3.5 py-1 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                filter === tab.id ? 'bg-white text-[#14533D] shadow-sm font-semibold' : 'text-[#56605A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-[#E3E7E3] rounded-2xl p-5 animate-pulse space-y-3">
              <div className="h-4 bg-[#EAECE9] rounded w-1/2" />
              <div className="h-4 bg-[#EAECE9] rounded w-5/6" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E3E7E3] rounded-2xl p-10 text-center space-y-2">
          <MessageSquare className="w-8 h-8 text-[#CDD4CE] mx-auto mb-2" strokeWidth={1.5} />
          <p className="text-base font-semibold text-[#171C19]">暂无相关留言记录</p>
          <p className="text-sm text-[#56605A]">前往「供需大厅」打开任意货源或求购信息即可发送在线留言。</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((msg) => {
            const isIncoming = msg.listingOwnerId === firebaseUser.uid;
            const roleLabel =
              msg.senderRole === 'admin'
                ? '平台管理员'
                : msg.senderRole === 'merchant'
                  ? '认证商户'
                  : '普通用户';

            return (
              <div
                key={msg.id}
                className="bg-white border border-[#E3E7E3] rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#56605A] pb-2.5 border-b border-[#F0F2F0]">
                  <span className="font-medium text-[#171C19] truncate max-w-[75%]">
                    {isIncoming ? '收到询盘' : '发出询盘'}
                    <span className="mx-1.5 text-[#CDD4CE]">·</span>
                    <span className="text-[#14533D]">{msg.listingTitle}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#78827C]">
                    {formatTimestamp(msg.createdAt)}
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-[#56605A]">
                    <span className="font-medium text-[#171C19]">{msg.senderName}</span>
                    <span className="mx-1.5 text-[#CDD4CE]">·</span>
                    <span>{roleLabel}</span>
                  </p>
                  <p className="text-sm text-[#171C19] leading-relaxed">{msg.content}</p>
                </div>

                {msg.replyContent ? (
                  <div className="bg-[#F7F8F7] rounded-xl p-3.5 text-sm space-y-1">
                    <p className="text-xs font-medium text-[#14533D]">发布方回复</p>
                    <p className="text-[#171C19] leading-relaxed">{msg.replyContent}</p>
                  </div>
                ) : (isIncoming || isAdmin) ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={500}
                      value={replyDrafts[msg.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [msg.id]: e.target.value }))}
                      placeholder="回复询盘内容或报价说明..."
                      className="flex-1 h-10 px-3.5 bg-[#F7F8F7] border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
                    />
                    <button
                      type="button"
                      disabled={replyingId === msg.id || !(replyDrafts[msg.id] || '').trim()}
                      onClick={() => void handleReply(msg)}
                      className="min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{replyingId === msg.id ? '发送中' : '回复'}</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[#78827C]">等待发布方回复...</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
