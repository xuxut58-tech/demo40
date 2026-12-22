import { FormEvent, useEffect, useState } from 'react';
import { Check, Copy, Lock, MessageSquare, Phone, ShieldCheck, Star, X } from 'lucide-react';
import {
  DurianListing,
  formatQuantityDisplay,
  formatSpecDisplay,
  formatTimestamp,
  ListingContact,
  resolveQuantityKg,
} from '../types';
import { useAuth } from '../contexts/AuthContext';
import { fetchListingContact, sendListingMessage } from '../services/firestoreService';
import { formatFriendlyFirestoreError } from '../firebase';
import { ResilientImage } from './ResilientImage';

interface ListingDetailSheetProps {
  listing: DurianListing | null;
  isFavorite: boolean;
  onToggleFavorite: (listingId: string) => void;
  onClose: () => void;
  onGoProfile: () => void;
  onMessageSent: () => void;
}

export function ListingDetailSheet({
  listing,
  isFavorite,
  onToggleFavorite,
  onClose,
  onGoProfile,
  onMessageSent,
}: ListingDetailSheetProps) {
  const { firebaseUser, profile, isAdmin, isVerifiedMerchant, signIn } = useAuth();
  const [contact, setContact] = useState<ListingContact | null>(null);
  const [loadingContact, setLoadingContact] = useState(false);
  const [copiedField, setCopiedField] = useState<'phone' | 'wechat' | null>(null);

  const [msgText, setMsgText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [msgFeedback, setMsgFeedback] = useState<string | null>(null);
  const [msgError, setMsgError] = useState<string | null>(null);

  const canRevealContact = Boolean(
    listing && firebaseUser && (isAdmin || isVerifiedMerchant || listing.ownerId === firebaseUser.uid),
  );

  useEffect(() => {
    if (!listing) return;
    setMsgText('');
    setMsgFeedback(null);
    setMsgError(null);
    setCopiedField(null);

    if (!canRevealContact) {
      setContact(null);
      return;
    }

    let cancelled = false;
    setLoadingContact(true);
    fetchListingContact(listing.id)
      .then((res) => {
        if (!cancelled) setContact(res);
      })
      .finally(() => {
        if (!cancelled) setLoadingContact(false);
      });
    return () => {
      cancelled = true;
    };
  }, [listing, canRevealContact]);

  if (!listing) return null;

  const handleCopy = async (val: string, field: 'phone' | 'wechat') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) {
      void signIn();
      return;
    }
    const content = msgText.trim();
    if (content.length < 2) {
      setMsgError('请输入至少 2 个字的留言内容。');
      return;
    }
    setSendingMsg(true);
    setMsgError(null);
    setMsgFeedback(null);
    try {
      await sendListingMessage(listing, profile, isAdmin, content);
      setMsgText('');
      setMsgFeedback('留言已发送，发布方可在「在线留言」中查收并回复。');
      onMessageSent();
    } catch (error) {
      setMsgError(formatFriendlyFirestoreError(error));
    } finally {
      setSendingMsg(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={listing.title}
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-3xl max-h-[92vh] bg-white rounded-t-3xl md:rounded-2xl overflow-hidden flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sheet Header */}
        <div className="flex items-center justify-between px-5 md:px-6 h-14 border-b border-[#E3E7E3] shrink-0">
          <div className="text-xs font-medium text-[#56605A] truncate">
            {listing.isPinned && <span className="text-[#A96E19] font-semibold mr-2">置顶推广</span>}
            <span className={listing.type === 'sell' ? 'text-[#14533D] font-semibold' : 'text-[#8C4D14] font-semibold'}>
              {listing.type === 'sell' ? '库存出售' : '采购需求'}
            </span>
            <span className="mx-1.5 text-[#CDD4CE]">·</span>
            <span>{formatTimestamp(listing.createdAt)}</span>
          </div>
          <div className="flex items-center gap-1 -mr-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(listing.id)}
              aria-label={isFavorite ? '取消收藏' : '收藏信息'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-[#F0F2F0] cursor-pointer"
            >
              <Star
                className={`w-5 h-5 ${isFavorite ? 'text-[#A96E19]' : 'text-[#56605A]'}`}
                fill={isFavorite ? 'currentColor' : 'none'}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭详情"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#56605A] hover:text-[#171C19] rounded-lg hover:bg-[#F0F2F0] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto flex-1 p-5 md:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-5 aspect-[4/3] rounded-xl overflow-hidden bg-[#F0F2F0] border border-[#E3E7E3]">
              <ResilientImage
                src={listing.imageUrl}
                alt={listing.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="md:col-span-7 space-y-4">
              <h2 className="text-lg md:text-xl font-bold text-[#171C19] leading-snug">
                {listing.title}
              </h2>
              <div className="flex items-baseline gap-4">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#14533D]">
                  {listing.priceDisplay}
                </span>
                <span className="text-sm font-medium font-mono tabular-nums text-[#56605A]">
                  数量 {formatQuantityDisplay(resolveQuantityKg(listing), listing.quantityPieces)}
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs pt-3 border-t border-[#E3E7E3]">
                <div>
                  <dt className="text-[#78827C]">品种</dt>
                  <dd className="text-[#171C19] font-medium mt-0.5">{listing.variety}</dd>
                </div>
                <div>
                  <dt className="text-[#78827C]">等级</dt>
                  <dd className="text-[#171C19] font-medium mt-0.5">{listing.grade}</dd>
                </div>
                <div>
                  <dt className="text-[#78827C]">产地</dt>
                  <dd className="text-[#171C19] font-medium mt-0.5">{listing.origin}</dd>
                </div>
                <div>
                  <dt className="text-[#78827C]">包装规格</dt>
                  <dd className="text-[#171C19] font-medium mt-0.5">
                    {formatSpecDisplay(listing.specBagKg, listing.specBagsPerPiece, listing.spec)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#78827C]">冷库地区</dt>
                  <dd className="text-[#171C19] font-medium mt-0.5">{listing.warehouseCity}</dd>
                </div>
                <div>
                  <dt className="text-[#78827C]">温层 / 保质期</dt>
                  <dd className="text-[#171C19] font-medium mt-0.5">
                    {listing.storageTemp} / {listing.shelfLife}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Description */}
          <div className="pt-4 border-t border-[#E3E7E3] space-y-2">
            <h3 className="text-sm font-semibold text-[#171C19]">货源 / 采购详情</h3>
            <p className="text-sm text-[#56605A] leading-relaxed whitespace-pre-line">
              {listing.description}
            </p>
          </div>

          {/* Publisher & Contact Privacy Gate */}
          <div className="bg-[#F7F8F7] border border-[#E3E7E3] rounded-xl p-4 md:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[#171C19] truncate">
                {listing.publisherName}
                {listing.publisherVerified && (
                  <span className="inline-flex items-center gap-1 ml-2 text-xs font-medium text-[#A96E19]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {listing.publisherBadge || '认证商户'}
                  </span>
                )}
              </div>
            </div>

            {canRevealContact ? (
              loadingContact ? (
                <p className="text-xs text-[#56605A]">正在安全读取联系方式...</p>
              ) : contact ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="flex items-center justify-between gap-2 bg-white border border-[#E3E7E3] rounded-lg px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#78827C]">联系人 / 电话（{contact.contactName}）</p>
                      <p className="text-sm font-semibold font-mono tabular-nums text-[#171C19] truncate">
                        {contact.phone}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy(contact.phone, 'phone')}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#14533D] hover:bg-[#EAF2EE] rounded-md cursor-pointer"
                      aria-label="复制手机号"
                    >
                      {copiedField === 'phone' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-white border border-[#E3E7E3] rounded-lg px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#78827C]">微信号</p>
                      <p className="text-sm font-semibold font-mono text-[#171C19] truncate">
                        {contact.wechatId}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy(contact.wechatId, 'wechat')}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#14533D] hover:bg-[#EAF2EE] rounded-md cursor-pointer"
                      aria-label="复制微信号"
                    >
                      {copiedField === 'wechat' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#56605A]">暂无完整联系方式记录，请通过下方留言对接。</p>
              )
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-[#56605A]">
                    <Phone className="w-4 h-4 text-[#78827C]" />
                    <span className="font-mono tabular-nums">{listing.maskedPhone}</span>
                  </span>
                  <span className="text-[#56605A]">
                    微信：<span className="font-mono">{listing.maskedWechat || '****'}</span>
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E3E7E3]">
                  <p className="text-xs text-[#56605A] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#A96E19] shrink-0" />
                    <span>普通用户联系方式已部分打码，完成商户认证后可查看完整号码。</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!firebaseUser) {
                        void signIn();
                      } else {
                        onClose();
                        onGoProfile();
                      }
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {firebaseUser ? '去认证商户' : '登录并认证'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Online Inquiry Message Form */}
          <form onSubmit={(e) => void handleSendMessage(e)} className="space-y-3 pt-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#14533D]" />
              <h3 className="text-sm font-semibold text-[#171C19]">在线留言询盘</h3>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder={
                firebaseUser
                  ? '请输入采购吨位、期望交期、验货方式或报价意向...'
                  : '请先登录后发送在线留言给发布方'
              }
              className="w-full p-3.5 bg-white border border-[#E3E7E3] rounded-xl text-sm text-[#171C19] placeholder:text-[#78827C] focus:outline-none focus:border-[#14533D] resize-none"
            />
            {msgError && <p className="text-xs text-red-700">{msgError}</p>}
            {msgFeedback && <p className="text-xs text-[#14533D] font-medium">{msgFeedback}</p>}
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#78827C] font-mono tabular-nums">
                {msgText.length}/500
              </span>
              <button
                type="submit"
                disabled={sendingMsg}
                className="min-h-[42px] px-5 py-2 text-sm font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {firebaseUser ? (sendingMsg ? '发送中...' : '发送留言') : '登录后留言'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
