import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Database,
  Pin,
  PinOff,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  DurianListing,
  FIXED_OPTION_CATEGORY_LABELS,
  FixedOption,
  FixedOptionCategory,
  formatQuantityDisplay,
  formatTimestamp,
  ListingMessage,
  MerchantApplication,
  resolveQuantityKg,
  UserProfile,
} from '../types';
import { useAuth } from '../contexts/AuthContext';
import {
  addFixedOption,
  approveMerchantApplication,
  deleteFixedOption,
  deleteListingAndContact,
  fetchAllApplicationsForAdmin,
  fetchAllListingsForAdmin,
  fetchAllMessagesForAdmin,
  fetchAllUsersForAdmin,
  fetchFixedOptions,
  rejectMerchantApplication,
  reviewListing,
  seedDefaultFixedOptions,
  updatePinPromotion,
  updateUserRoleAndQuota,
} from '../services/firestoreService';
import { formatFriendlyFirestoreError } from '../firebase';
import { AdminLoginView } from './AdminLoginView';

interface AdminConsoleViewProps {
  onOpenDetail: (listing: DurianListing) => void;
  onPublicListingsChanged: () => void;
  onFixedOptionsChanged: () => void;
  onSeedData: () => Promise<void>;
  seeding: boolean;
  alreadySeeded: boolean;
  onPendingCountChange: (count: number) => void;
  onBack?: () => void;
}

type AdminSection = 'listings' | 'fixed_data' | 'merchants' | 'users' | 'messages';

export function AdminConsoleView({
  onOpenDetail,
  onPublicListingsChanged,
  onFixedOptionsChanged,
  onSeedData,
  seeding,
  alreadySeeded,
  onPendingCountChange,
  onBack,
}: AdminConsoleViewProps) {
  const { isAdmin, refreshProfile } = useAuth();
  const [section, setSection] = useState<AdminSection>('listings');
  const [listingStatusFilter, setListingStatusFilter] = useState<'all' | DurianListing['status']>('pending');

  const [listings, setListings] = useState<DurianListing[]>([]);
  const [applications, setApplications] = useState<MerchantApplication[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [messages, setMessages] = useState<ListingMessage[]>([]);
  const [fixedOptions, setFixedOptions] = useState<FixedOption[]>([]);

  const [newOptionCategory, setNewOptionCategory] = useState<FixedOptionCategory>('variety');
  const [newOptionLabel, setNewOptionLabel] = useState('');
  const [optionFilterCategory, setOptionFilterCategory] = useState<'all' | FixedOptionCategory>('all');
  const [seedingOptions, setSeedingOptions] = useState(false);

  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Per-row reject note drafts
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  const [quotaEdits, setQuotaEdits] = useState<Record<string, { role: 'member' | 'merchant'; verified: boolean; publish: number; pin: number; badge: string }>>({});

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [ls, apps, us, ms, opts] = await Promise.all([
        fetchAllListingsForAdmin(),
        fetchAllApplicationsForAdmin(),
        fetchAllUsersForAdmin(),
        fetchAllMessagesForAdmin(),
        fetchFixedOptions(),
      ]);
      setListings(ls);
      setApplications(apps);
      setUsers(us);
      setMessages(ms);
      setFixedOptions(opts);

      const pendingL = ls.filter((x) => x.status === 'pending').length;
      const pendingA = apps.filter((x) => x.status === 'pending').length;
      onPendingCountChange(pendingL + pendingA);

      const draftMap: Record<string, { role: 'member' | 'merchant'; verified: boolean; publish: number; pin: number; badge: string }> = {};
      us.forEach((u) => {
        draftMap[u.uid] = {
          role: u.role,
          verified: u.merchantVerified,
          publish: u.publishQuotaTotal,
          pin: u.pinQuotaTotal,
          badge: u.merchantBadge || '认证商户',
        };
      });
      setQuotaEdits(draftMap);
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, onPendingCountChange]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredListings = useMemo(() => {
    if (listingStatusFilter === 'all') return listings;
    return listings.filter((l) => l.status === listingStatusFilter);
  }, [listings, listingStatusFilter]);

  const pendingListingsCount = useMemo(() => listings.filter((l) => l.status === 'pending').length, [listings]);
  const pinRequestCount = useMemo(() => listings.filter((l) => l.pinRequestStatus === 'requested').length, [listings]);
  const pendingAppsCount = useMemo(() => applications.filter((a) => a.status === 'pending').length, [applications]);

  const filteredOptions = useMemo(() => {
    if (optionFilterCategory === 'all') return fixedOptions;
    return fixedOptions.filter((o) => o.category === optionFilterCategory);
  }, [fixedOptions, optionFilterCategory]);

  if (!isAdmin) {
    return <AdminLoginView onBack={onBack} />;
  }

  const handleReviewListing = async (id: string, status: 'approved' | 'rejected' | 'archived') => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const note =
        status === 'rejected'
          ? rejectNotes[id]?.trim() || '请补充清晰的冷库位置、检验单据及真实报价后重新提交。'
          : status === 'approved'
            ? '审核通过'
            : '管理员下架';
      await reviewListing(id, status, note);
      setNotice(status === 'approved' ? '信息已审核通过并上架。' : status === 'rejected' ? '已驳回该信息。' : '信息已下架。');
      await loadAll();
      onPublicListingsChanged();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePin = async (item: DurianListing, shouldPin: boolean) => {
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      await updatePinPromotion(item.id, shouldPin, shouldPin ? 'approved' : 'none', 7);
      setNotice(shouldPin ? '已设为置顶推广（7天）。' : '已取消置顶推广。');
      await loadAll();
      onPublicListingsChanged();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteListing = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setBusyId(id);
    setConfirmDeleteId(null);
    setError(null);
    try {
      await deleteListingAndContact(id);
      setNotice('记录及其联系方式已删除。');
      await loadAll();
      onPublicListingsChanged();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleAddOption = async (e: FormEvent) => {
    e.preventDefault();
    const label = newOptionLabel.trim();
    if (!label) {
      setError('请输入固定数据名称。');
      return;
    }
    const exists = fixedOptions.some(
      (opt) => opt.category === newOptionCategory && opt.label === label,
    );
    if (exists) {
      setError(`「${FIXED_OPTION_CATEGORY_LABELS[newOptionCategory]}」下已存在「${label}」。`);
      return;
    }
    setBusyId('add_opt');
    setError(null);
    setNotice(null);
    try {
      const nextSort =
        (fixedOptions.filter((o) => o.category === newOptionCategory).length + 1) * 10;
      await addFixedOption(newOptionCategory, label, nextSort);
      setNewOptionLabel('');
      setNotice(`已添加${FIXED_OPTION_CATEGORY_LABELS[newOptionCategory]}「${label}」。`);
      await loadAll();
      onFixedOptionsChanged();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOption = async (opt: FixedOption) => {
    setBusyId(opt.id);
    setError(null);
    setNotice(null);
    try {
      await deleteFixedOption(opt.id);
      setNotice(`已删除「${opt.label}」。`);
      await loadAll();
      onFixedOptionsChanged();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedDefaultOptions = async () => {
    setSeedingOptions(true);
    setError(null);
    setNotice(null);
    try {
      const added = await seedDefaultFixedOptions(fixedOptions);
      if (added > 0) {
        setNotice(`已导入 ${added} 条默认固定选项，现可自由增删管理。`);
      } else {
        setNotice('默认固定选项均已存在，无需重复导入。');
      }
      await loadAll();
      onFixedOptionsChanged();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setSeedingOptions(false);
    }
  };

  const handleApproveApp = async (app: MerchantApplication) => {
    setBusyId(app.uid);
    setError(null);
    try {
      await approveMerchantApplication(app, 20, 3, '认证商户');
      setNotice(`已批准 ${app.companyName} 成为认证商户，赠送 20 条发布额度。`);
      await loadAll();
      await refreshProfile();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectApp = async (uid: string) => {
    setBusyId(uid);
    setError(null);
    try {
      await rejectMerchantApplication(uid, rejectNotes[uid] || '执照编号或企业信息需核实后重提。');
      setNotice('已驳回该商户认证申请。');
      await loadAll();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveUserQuota = async (uid: string) => {
    const draft = quotaEdits[uid];
    if (!draft) return;
    setBusyId(uid);
    setError(null);
    try {
      await updateUserRoleAndQuota(
        uid,
        draft.role,
        draft.role === 'merchant' ? draft.verified : false,
        draft.publish,
        draft.pin,
        draft.badge,
      );
      setNotice('用户角色与额度已更新。');
      await loadAll();
      await refreshProfile();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedClick = async () => {
    await onSeedData();
    await loadAll();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 pt-4 md:pt-8 pb-24 md:pb-16 space-y-6">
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
      {/* Header & One-Time Seed Action */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3E7E3] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#171C19]">后台审核与商户管理</h1>
          <p className="text-sm text-[#56605A] mt-1">
            审核待上架供需信息、管理置顶推广、核验认证商户资质与发布额度。
          </p>
        </div>
        {!alreadySeeded && (
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedClick()}
            className="min-h-[42px] px-4 py-2 text-xs font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Database className="w-4 h-4" />
            <span>{seeding ? '正在导入...' : '加载精选示例数据 (8条)'}</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E3E7E3] bg-white rounded-xl divide-y lg:divide-y-0 divide-x divide-[#E3E7E3] overflow-hidden">
        <div className="p-4">
          <p className="text-xs text-[#56605A]">待审核信息</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#A96E19] mt-1">
            {pendingListingsCount}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#56605A]">置顶推广申请</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#171C19] mt-1">
            {pinRequestCount}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#56605A]">待审认证商户</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#A96E19] mt-1">
            {pendingAppsCount}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#56605A]">注册用户总数</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#14533D] mt-1">
            {users.length}
          </p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EAECE9] rounded-lg w-full sm:w-fit overflow-x-auto no-scrollbar">
        {[
          { id: 'listings' as const, label: `信息审核 (${listings.length})` },
          { id: 'fixed_data' as const, label: `固定数据 (${fixedOptions.length})` },
          { id: 'merchants' as const, label: `商户认证 (${pendingAppsCount})` },
          { id: 'users' as const, label: `用户与角色 (${users.length})` },
          { id: 'messages' as const, label: `全站留言 (${messages.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setSection(tab.id);
              setConfirmDeleteId(null);
            }}
            className={`min-h-[36px] px-4 py-1.5 text-xs md:text-sm font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              section === tab.id ? 'bg-white text-[#14533D] shadow-sm font-semibold' : 'text-[#56605A]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}
      {notice && <p className="text-sm text-[#14533D] font-medium">{notice}</p>}

      {loading ? (
        <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center text-sm text-[#56605A]">
          正在读取后台数据...
        </div>
      ) : section === 'listings' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              { id: 'pending' as const, label: '待审核' },
              { id: 'approved' as const, label: '已通过' },
              { id: 'rejected' as const, label: '已驳回' },
              { id: 'archived' as const, label: '已下架' },
              { id: 'all' as const, label: '全部记录' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setListingStatusFilter(st.id)}
                className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                  listingStatusFilter === st.id
                    ? 'bg-[#14533D] text-white font-medium'
                    : 'bg-white border border-[#E3E7E3] text-[#56605A]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {filteredListings.length === 0 ? (
            <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center text-sm text-[#56605A]">
              当前分类下暂无供需信息记录。
            </div>
          ) : (
            <div className="bg-white border border-[#E3E7E3] rounded-2xl divide-y divide-[#E3E7E3] overflow-hidden">
              {filteredListings.map((item) => (
                <div key={item.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span
                        className={`font-semibold ${
                          item.status === 'pending'
                            ? 'text-[#A96E19]'
                            : item.status === 'approved'
                              ? 'text-[#14533D]'
                              : item.status === 'rejected'
                                ? 'text-red-700'
                                : 'text-[#78827C]'
                        }`}
                      >
                        {item.status === 'pending'
                          ? '待审核'
                          : item.status === 'approved'
                            ? '已发布'
                            : item.status === 'rejected'
                              ? '已驳回'
                              : '已下架'}
                      </span>
                      {item.isPinned && <span className="text-[#A96E19] font-semibold">置顶推广中</span>}
                      {!item.isPinned && item.pinRequestStatus === 'requested' && (
                        <span className="text-[#A96E19] font-semibold">申请置顶待批</span>
                      )}
                      <span className="text-[#56605A]">
                        {item.type === 'sell' ? '库存出售' : '采购需求'} · {item.origin} · {item.warehouseCity}
                      </span>
                      <span className="text-[#78827C] font-mono tabular-nums">
                        {formatTimestamp(item.createdAt)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="text-base font-semibold text-[#171C19] hover:text-[#14533D] text-left cursor-pointer"
                    >
                      {item.title}
                    </button>

                    <p className="text-xs text-[#56605A]">
                      {item.publisherName} · <span className="font-mono tabular-nums">{item.priceDisplay}</span> ·{' '}
                      <span className="font-mono tabular-nums">
                        {formatQuantityDisplay(resolveQuantityKg(item), item.quantityPieces)}
                      </span>
                    </p>

                    {item.status === 'pending' && (
                      <input
                        type="text"
                        maxLength={200}
                        placeholder="驳回原因备注（可选）"
                        value={rejectNotes[item.id] || ''}
                        onChange={(e) => setRejectNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        className="mt-1 w-full max-w-md h-9 px-3 bg-[#F7F8F7] border border-[#E3E7E3] rounded-md text-xs focus:outline-none focus:border-[#14533D]"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.status !== 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleReviewListing(item.id, 'approved')}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>通过上架</span>
                      </button>
                    )}
                    {item.status === 'pending' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleReviewListing(item.id, 'rejected')}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>驳回</span>
                      </button>
                    )}
                    {item.status === 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleTogglePin(item, !item.isPinned)}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#8C4D14] bg-[#FAF3E6] hover:bg-[#F3E5CA] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        {item.isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                        <span>{item.isPinned ? '取消置顶' : '设为置顶'}</span>
                      </button>
                    )}
                    {item.status === 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleReviewListing(item.id, 'archived')}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#56605A] bg-[#F0F2F0] hover:bg-[#E3E7E3] rounded-lg cursor-pointer"
                      >
                        下架
                      </button>
                    )}
                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleDeleteListing(item.id)}
                          className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          确认删除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] px-2.5 py-1.5 text-xs text-[#56605A] hover:bg-[#F0F2F0] rounded-lg cursor-pointer"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDeleteListing(item.id)}
                        className="min-h-[36px] px-2.5 py-1.5 text-xs text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label="删除信息"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : section === 'fixed_data' ? (
        <div className="space-y-5">
          {/* Add Fixed Option Card */}
          <section className="bg-white border border-[#E3E7E3] rounded-2xl p-5 md:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#171C19]">添加固定数据选项</h2>
                <p className="text-xs text-[#56605A] mt-0.5">
                  维护发布表单与商户认证使用的标准下拉选项（品种、等级、产地、冷库城市、主营身份），保存后全站实时生效。
                </p>
              </div>
              <button
                type="button"
                disabled={seedingOptions}
                onClick={() => void handleSeedDefaultOptions()}
                className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-[#14533D] bg-[#EAF2EE] hover:bg-[#DCE9E2] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {seedingOptions ? '正在导入...' : '导入默认固定选项'}
              </button>
            </div>

            <form onSubmit={(e) => void handleAddOption(e)} className="flex flex-col sm:flex-row gap-3">
              <select
                value={newOptionCategory}
                onChange={(e) => setNewOptionCategory(e.target.value as FixedOptionCategory)}
                className="h-11 px-3 border border-[#E3E7E3] rounded-lg text-sm bg-white text-[#171C19] sm:w-44 focus:outline-none focus:border-[#14533D]"
              >
                {(Object.keys(FIXED_OPTION_CATEGORY_LABELS) as FixedOptionCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {FIXED_OPTION_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>

              <input
                type="text"
                maxLength={40}
                value={newOptionLabel}
                onChange={(e) => setNewOptionLabel(e.target.value)}
                placeholder={`输入新的${FIXED_OPTION_CATEGORY_LABELS[newOptionCategory]}名称`}
                className="flex-1 h-11 px-3.5 border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
              />

              <button
                type="submit"
                disabled={busyId === 'add_opt'}
                className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                <span>添加</span>
              </button>
            </form>
          </section>

          {/* Filter & Manage Fixed Options */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setOptionFilterCategory('all')}
                className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                  optionFilterCategory === 'all'
                    ? 'bg-[#14533D] text-white font-medium'
                    : 'bg-white border border-[#E3E7E3] text-[#56605A]'
                }`}
              >
                全部 ({fixedOptions.length})
              </button>
              {(Object.keys(FIXED_OPTION_CATEGORY_LABELS) as FixedOptionCategory[]).map((cat) => {
                const count = fixedOptions.filter((o) => o.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setOptionFilterCategory(cat)}
                    className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors ${
                      optionFilterCategory === cat
                        ? 'bg-[#14533D] text-white font-medium'
                        : 'bg-white border border-[#E3E7E3] text-[#56605A]'
                    }`}
                  >
                    {FIXED_OPTION_CATEGORY_LABELS[cat]} ({count})
                  </button>
                );
              })}
            </div>

            {filteredOptions.length === 0 ? (
              <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-[#171C19]">暂未配置云端固定选项</p>
                <p className="text-xs text-[#56605A]">
                  当前前台使用系统内置默认选项；点击上方「导入默认固定选项」或直接添加新选项即可启用自定义管理。
                </p>
              </div>
            ) : (
              <div className="bg-white border border-[#E3E7E3] rounded-2xl divide-y divide-[#E3E7E3] overflow-hidden">
                {filteredOptions.map((opt) => (
                  <div
                    key={opt.id}
                    className="px-4 md:px-5 py-3 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <span className="text-xs text-[#78827C] w-24 shrink-0">
                        {FIXED_OPTION_CATEGORY_LABELS[opt.category]}
                      </span>
                      <span className="text-sm font-medium text-[#171C19] truncate">
                        {opt.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === opt.id}
                      onClick={() => void handleDeleteOption(opt)}
                      className="min-h-[34px] px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>删除</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : section === 'merchants' ? (
        applications.length === 0 ? (
          <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center text-sm text-[#56605A]">
            暂无商户认证申请记录。
          </div>
        ) : (
          <div className="bg-white border border-[#E3E7E3] rounded-2xl divide-y divide-[#E3E7E3] overflow-hidden">
            {applications.map((app) => (
              <div key={app.uid} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs flex flex-wrap items-center gap-x-2">
                    <span
                      className={`font-semibold ${
                        app.status === 'pending'
                          ? 'text-[#A96E19]'
                          : app.status === 'approved'
                            ? 'text-[#14533D]'
                            : 'text-red-700'
                      }`}
                    >
                      {app.status === 'pending' ? '待审核' : app.status === 'approved' ? '已认证' : '已驳回'}
                    </span>
                    <span className="text-[#56605A]">{app.businessType} · {app.warehouseCity}</span>
                  </div>
                  <p className="text-base font-semibold text-[#171C19]">{app.companyName}</p>
                  <p className="text-xs text-[#56605A] font-mono">
                    执照号：{app.licenseNo} · 联系人：{app.contactName} · {app.phone} · 微信 {app.wechatId}
                  </p>
                  {app.status === 'pending' && (
                    <input
                      type="text"
                      maxLength={200}
                      placeholder="驳回原因（可选）"
                      value={rejectNotes[app.uid] || ''}
                      onChange={(e) => setRejectNotes((prev) => ({ ...prev, [app.uid]: e.target.value }))}
                      className="mt-1 w-full max-w-md h-9 px-3 bg-[#F7F8F7] border border-[#E3E7E3] rounded-md text-xs focus:outline-none focus:border-[#14533D]"
                    />
                  )}
                </div>

                {app.status === 'pending' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === app.uid}
                      onClick={() => void handleApproveApp(app)}
                      className="min-h-[38px] px-4 py-1.5 text-xs font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg cursor-pointer"
                    >
                      通过并赠20额度
                    </button>
                    <button
                      type="button"
                      disabled={busyId === app.uid}
                      onClick={() => void handleRejectApp(app.uid)}
                      className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                    >
                      驳回
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : section === 'users' ? (
        <div className="bg-white border border-[#E3E7E3] rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs md:text-sm border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#E3E7E3] text-[#56605A] font-medium bg-[#F7F8F7]">
                <th className="py-3 px-4">用户 / 企业</th>
                <th className="py-3 px-4">角色</th>
                <th className="py-3 px-4">专属标识</th>
                <th className="py-3 px-4 text-right">发布已用 / 总额度</th>
                <th className="py-3 px-4 text-right">置顶额度</th>
                <th className="py-3 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E7E3]">
              {users.map((u) => {
                const draft = quotaEdits[u.uid] || {
                  role: u.role,
                  verified: u.merchantVerified,
                  publish: u.publishQuotaTotal,
                  pin: u.pinQuotaTotal,
                  badge: u.merchantBadge || '认证商户',
                };
                return (
                  <tr key={u.uid} className="hover:bg-[#FAFBF9]">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#171C19]">{u.companyName || u.displayName}</p>
                      <p className="text-[11px] font-mono text-[#78827C] truncate max-w-[180px]">{u.uid}</p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={draft.role}
                        onChange={(e) => {
                          const newRole = e.target.value as 'member' | 'merchant';
                          setQuotaEdits((prev) => ({
                            ...prev,
                            [u.uid]: {
                              ...draft,
                              role: newRole,
                              verified: newRole === 'merchant',
                              publish: newRole === 'merchant' && draft.publish === 0 ? 20 : draft.publish,
                            },
                          }));
                        }}
                        className="h-9 px-2.5 border border-[#E3E7E3] rounded-md text-xs bg-white"
                      >
                        <option value="member">普通用户</option>
                        <option value="merchant">认证商户</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        maxLength={30}
                        disabled={draft.role !== 'merchant'}
                        value={draft.role === 'merchant' ? draft.badge : ''}
                        onChange={(e) =>
                          setQuotaEdits((prev) => ({
                            ...prev,
                            [u.uid]: { ...draft, badge: e.target.value },
                          }))
                        }
                        placeholder={draft.role === 'merchant' ? '认证商户' : '—'}
                        className="h-9 w-28 px-2.5 border border-[#E3E7E3] rounded-md text-xs disabled:bg-[#F0F2F0]"
                      />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <span className="text-[#56605A] mr-1.5">{u.publishQuotaUsed} /</span>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={draft.publish}
                        onChange={(e) =>
                          setQuotaEdits((prev) => ({
                            ...prev,
                            [u.uid]: { ...draft, publish: Number(e.target.value) || 0 },
                          }))
                        }
                        className="h-9 w-20 px-2 border border-[#E3E7E3] rounded-md text-right text-xs"
                      />
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        value={draft.pin}
                        onChange={(e) =>
                          setQuotaEdits((prev) => ({
                            ...prev,
                            [u.uid]: { ...draft, pin: Number(e.target.value) || 0 },
                          }))
                        }
                        className="h-9 w-16 px-2 border border-[#E3E7E3] rounded-md text-right text-xs"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        disabled={busyId === u.uid}
                        onClick={() => void handleSaveUserQuota(u.uid)}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-md cursor-pointer disabled:opacity-50"
                      >
                        保存
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : messages.length === 0 ? (
        <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center text-sm text-[#56605A]">
          平台暂无在线留言记录。
        </div>
      ) : (
        <div className="bg-white border border-[#E3E7E3] rounded-2xl divide-y divide-[#E3E7E3] overflow-hidden">
          {messages.map((m) => (
            <div key={m.id} className="p-4 md:p-5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#56605A]">
                <span className="font-medium text-[#171C19]">
                  {m.senderName} → <span className="text-[#14533D]">{m.listingTitle}</span>
                </span>
                <span className="font-mono tabular-nums text-[#78827C]">{formatTimestamp(m.createdAt)}</span>
              </div>
              <p className="text-sm text-[#171C19]">{m.content}</p>
              {m.replyContent && (
                <p className="text-xs text-[#56605A] bg-[#F7F8F7] rounded-lg px-3 py-2">
                  回复：{m.replyContent}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
