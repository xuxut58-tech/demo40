import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  LogOut,
  MessageSquare,
  PenSquare,
  Pin,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import {
  BUSINESS_TYPE_OPTIONS,
  BusinessType,
  CITY_OPTIONS,
  DEFAULT_FIXED_OPTIONS,
  DurianListing,
  formatQuantityDisplay,
  formatTimestamp,
  MerchantApplication,
  ResolvedFixedOptions,
  resolveQuantityKg,
} from '../types';
import { useAuth } from '../contexts/AuthContext';
import {
  archiveListing,
  deleteNonApprovedListing,
  fetchMyListings,
  fetchMyMerchantApplication,
  requestPinPromotion,
  submitMerchantApplication,
} from '../services/firestoreService';
import { formatFriendlyFirestoreError } from '../firebase';

interface ProfileViewProps {
  fixedOptions?: ResolvedFixedOptions;
  favoriteCount: number;
  onOpenDetail: (listing: DurianListing) => void;
  onListingsChanged: () => void;
  onGoPublish: () => void;
  onGoMessages: () => void;
  onGoFavorites: () => void;
}

function WeChatIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M9.5 4C5.36 4 2 6.82 2 10.3c0 1.98 1.09 3.74 2.79 4.9l-.7 2.1 2.43-1.22c.93.27 1.94.42 2.98.42.34 0 .67-.02 1-.05-.2-.59-.3-1.22-.3-1.87 0-3.28 3.06-5.94 6.84-5.94.28 0 .56.02.83.05C17.13 5.98 13.66 4 9.5 4zm-2.4 4.1a1.05 1.05 0 1 1 0 2.1 1.05 1.05 0 0 1 0-2.1zm4.8 0a1.05 1.05 0 1 1 0 2.1 1.05 1.05 0 0 1 0-2.1zM17 10.05c-3.31 0-6 2.27-6 5.07 0 2.8 2.69 5.08 6 5.08.82 0 1.6-.14 2.31-.39l1.94.97-.55-1.66c1.38-.95 2.3-2.39 2.3-4 0-2.8-2.69-5.07-6-5.07zm-1.95 3.1a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7zm3.9 0a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7z" />
    </svg>
  );
}

const STATUS_LABELS: Record<DurianListing['status'], { text: string; color: string }> = {
  pending: { text: '待审核', color: 'text-[#A96E19]' },
  approved: { text: '已发布', color: 'text-[#14533D]' },
  rejected: { text: '已驳回', color: 'text-red-700' },
  archived: { text: '已下架', color: 'text-[#78827C]' },
};

export function ProfileView({
  fixedOptions = DEFAULT_FIXED_OPTIONS,
  favoriteCount,
  onOpenDetail,
  onListingsChanged,
  onGoPublish,
  onGoMessages,
  onGoFavorites,
}: ProfileViewProps) {
  const {
    firebaseUser,
    profile,
    isAdmin,
    isVerifiedMerchant,
    authError,
    signIn,
    signInRedirect,
    logOut,
    updateDisplayName,
  } = useAuth();

  const [myListings, setMyListings] = useState<DurianListing[]>([]);
  const [application, setApplication] = useState<MerchantApplication | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showWechatNotice, setShowWechatNotice] = useState(false);

  // Edit display name
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  // Merchant application form
  const [companyName, setCompanyName] = useState('');
  const [licenseNo, setLicenseNo] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType>(fixedOptions.business_type[0] || '');
  const [warehouseCity, setWarehouseCity] = useState<string>(fixedOptions.city[0] || '');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [wechatId, setWechatId] = useState('');

  useEffect(() => {
    if (!fixedOptions.business_type.includes(businessType) && fixedOptions.business_type[0]) {
      setBusinessType(fixedOptions.business_type[0]);
    }
    if (!fixedOptions.city.includes(warehouseCity) && fixedOptions.city[0]) {
      setWarehouseCity(fixedOptions.city[0]);
    }
  }, [fixedOptions, businessType, warehouseCity]);
  const [submittingApp, setSubmittingApp] = useState(false);

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const [listingsData, appData] = await Promise.all([
        fetchMyListings(firebaseUser.uid),
        fetchMyMerchantApplication(firebaseUser.uid),
      ]);
      setMyListings(listingsData);
      setApplication(appData);
      if (appData && appData.status === 'rejected') {
        setCompanyName(appData.companyName);
        setLicenseNo(appData.licenseNo);
        setBusinessType(appData.businessType);
        setWarehouseCity(appData.warehouseCity);
        setContactName(appData.contactName);
        setPhone(appData.phone);
        setWechatId(appData.wechatId);
      }
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!firebaseUser || !profile) {
    return (
      <div className="max-w-lg mx-auto px-4 md:px-6 pt-8 md:pt-14 pb-24 space-y-4">
        <div className="bg-white border border-[#E3E7E3] rounded-2xl p-7 md:p-9 space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-xl md:text-2xl font-bold text-[#171C19]">榴联企服</h1>
            <p className="text-sm text-[#56605A] leading-relaxed">
              登录后可同步收藏清单、在线留言询盘、申请认证商户及发布冻榴莲肉供需信息。
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setShowWechatNotice((v) => !v)}
              className="w-full min-h-[48px] px-5 py-3 text-sm font-semibold text-white bg-[#07C160] hover:bg-[#06AD56] active:scale-[0.99] rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <WeChatIcon className="w-5 h-5" />
              <span>微信一键登录</span>
            </button>

            {showWechatNotice && (
              <div className="bg-[#F2FBF5] border border-[#BDE5CC] rounded-xl p-3.5 text-xs text-[#26543A] leading-relaxed space-y-1">
                <p className="font-semibold">当前环境暂未绑定微信小程序 AppID</p>
                <p>
                  网页预览暂无法直接唤起微信原生授权（wx.login）。接入微信小程序并配置 AppID 与开放平台后即可启用微信一键登录；当前请点击下方按钮使用 Google 账号体验完整功能。
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => void signIn()}
              className="w-full min-h-[46px] px-5 py-2.5 text-sm font-medium text-[#171C19] bg-[#F7F8F7] hover:bg-[#EAECE9] border border-[#E3E7E3] rounded-xl transition-colors cursor-pointer"
            >
              使用 Google 账号登录
            </button>

            <button
              type="button"
              onClick={() => void signInRedirect()}
              className="w-full min-h-[34px] text-xs font-medium text-[#56605A] hover:text-[#14533D] underline underline-offset-4 cursor-pointer"
            >
              弹窗打不开？改用当前页面跳转登录
            </button>

            {authError && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 text-xs text-red-700 leading-relaxed">
                {authError}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E3E7E3] rounded-2xl divide-y divide-[#E3E7E3] overflow-hidden">
          <button
            type="button"
            onClick={onGoFavorites}
            className="w-full min-h-[52px] px-5 flex items-center justify-between text-sm text-[#171C19] hover:bg-[#F7F8F7] cursor-pointer"
          >
            <span className="inline-flex items-center gap-3 font-medium">
              <Star className="w-4 h-4 text-[#A96E19]" />
              <span>我的收藏</span>
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-[#78827C] font-mono tabular-nums">
              {favoriteCount} 条
              <ChevronRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      </div>
    );
  }

  const remainingQuota = Math.max(0, profile.publishQuotaTotal - profile.publishQuotaUsed);
  const quotaPct =
    profile.publishQuotaTotal > 0
      ? Math.min(100, Math.round((profile.publishQuotaUsed / profile.publishQuotaTotal) * 100))
      : 0;

  const handleSaveName = async () => {
    if (!nameDraft.trim()) return;
    try {
      await updateDisplayName(nameDraft.trim());
      setEditingName(false);
      setNotice('昵称已更新。');
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    }
  };

  const handleApplyMerchant = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (companyName.trim().length < 2 || licenseNo.trim().length < 6) {
      setError('请填写完整的企业名称和至少 6 位的营业执照编号。');
      return;
    }
    setSubmittingApp(true);
    try {
      await submitMerchantApplication(
        firebaseUser.uid,
        {
          companyName: companyName.trim(),
          licenseNo: licenseNo.trim(),
          businessType,
          warehouseCity,
          contactName: contactName.trim(),
          phone: phone.trim(),
          wechatId: wechatId.trim(),
        },
        application?.status === 'rejected',
      );
      setNotice('认证申请已提交，请等待管理员审核开通。');
      await loadData();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleRequestPin = async (listing: DurianListing) => {
    setError(null);
    try {
      await requestPinPromotion(listing.id, '申请首页置顶推广 7 天');
      setNotice('置顶推广申请已提交至后台审核。');
      await loadData();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    }
  };

  const handleArchive = async (listingId: string) => {
    setError(null);
    try {
      await archiveListing(listingId);
      setNotice('信息已下架。');
      await loadData();
      onListingsChanged();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    }
  };

  const handleDelete = async (listingId: string) => {
    setError(null);
    try {
      await deleteNonApprovedListing(listingId);
      setNotice('信息已删除。');
      await loadData();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 pt-5 md:pt-8 pb-24 md:pb-16 space-y-8">
      {/* Account Summary Card */}
      <section className="bg-white border border-[#E3E7E3] rounded-2xl p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {editingName ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={60}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="h-9 px-3 border border-[#14533D] rounded-lg text-sm"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveName()}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#14533D] rounded-md cursor-pointer"
                >
                  保存
                </button>
                <button
                  type="button"
                  onClick={() => setEditingName(false)}
                  className="px-2.5 py-1.5 text-xs text-[#56605A] cursor-pointer"
                >
                  取消
                </button>
              </div>
            ) : (
              <>
                <h1 className="text-xl md:text-2xl font-bold text-[#171C19] truncate">
                  {profile.companyName || profile.displayName}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(profile.displayName);
                    setEditingName(true);
                  }}
                  className="text-xs text-[#56605A] hover:text-[#14533D] underline underline-offset-4 cursor-pointer"
                >
                  修改昵称
                </button>
              </>
            )}
          </div>

          <p className="text-xs md:text-sm text-[#56605A]">
            {isAdmin ? (
              <span className="inline-flex items-center gap-1 text-[#14533D] font-semibold">
                <ShieldCheck className="w-4 h-4" />
                平台管理员
              </span>
            ) : isVerifiedMerchant ? (
              <span className="inline-flex items-center gap-1 text-[#A96E19] font-semibold">
                <ShieldCheck className="w-4 h-4" />
                {profile.merchantBadge || '认证商户'}
              </span>
            ) : (
              <span>普通用户（仅可浏览与在线留言，联系方式已打码保护）</span>
            )}
            <span className="mx-2 text-[#CDD4CE]">·</span>
            <span className="font-mono text-[#78827C]">{firebaseUser.email}</span>
          </p>

          {(isVerifiedMerchant || isAdmin) && (
            <div className="pt-2 max-w-sm space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#56605A]">发布信息额度</span>
                <span className="font-mono tabular-nums text-[#171C19] font-medium">
                  {isAdmin
                    ? '不限额度'
                    : `剩余 ${remainingQuota} / ${profile.publishQuotaTotal} 条`}
                </span>
              </div>
              {!isAdmin && (
                <div className="h-2 bg-[#F0F2F0] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#14533D] rounded-full transition-all"
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void logOut()}
            className="min-h-[42px] px-4 py-2 text-xs font-medium text-[#56605A] bg-[#F0F2F0] hover:bg-[#E3E7E3] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>退出登录</span>
          </button>
        </div>
      </section>

      {/* Mini Program Quick Functions Menu */}
      <section className="bg-white border border-[#E3E7E3] rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#E3E7E3]">
          <h2 className="text-xs font-semibold text-[#56605A]">常用功能</h2>
        </div>
        <div className="grid grid-cols-3 gap-px bg-[#E3E7E3]">
          <button
            type="button"
            onClick={onGoPublish}
            className="min-h-[76px] p-4 bg-white flex flex-col items-center justify-center gap-1.5 hover:bg-[#F7F8F7] transition-colors cursor-pointer"
          >
            <PenSquare className="w-5 h-5 text-[#14533D]" strokeWidth={1.8} />
            <span className="text-xs font-semibold text-[#171C19] whitespace-nowrap">发布信息</span>
          </button>
          <button
            type="button"
            onClick={onGoMessages}
            className="min-h-[76px] p-4 bg-white flex flex-col items-center justify-center gap-1.5 hover:bg-[#F7F8F7] transition-colors cursor-pointer"
          >
            <MessageSquare className="w-5 h-5 text-[#14533D]" strokeWidth={1.8} />
            <span className="text-xs font-semibold text-[#171C19] whitespace-nowrap">在线留言</span>
          </button>
          <button
            type="button"
            onClick={onGoFavorites}
            className="min-h-[76px] p-4 bg-white flex flex-col items-center justify-center gap-1.5 hover:bg-[#F7F8F7] transition-colors cursor-pointer"
          >
            <Star className="w-5 h-5 text-[#A96E19]" strokeWidth={1.8} />
            <span className="text-xs font-semibold text-[#171C19] whitespace-nowrap font-mono tabular-nums">
              我的收藏 ({favoriteCount})
            </span>
          </button>
        </div>
      </section>

      {error && <p className="text-sm text-red-700">{error}</p>}
      {notice && <p className="text-sm text-[#14533D] font-medium">{notice}</p>}

      {/* Regular Member -> Merchant Verification Application */}
      {!isVerifiedMerchant && !isAdmin && (
        <section className="bg-white border border-[#E3E7E3] rounded-2xl p-6 md:p-8 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-[#171C19]">申请成为认证商户</h2>
            <p className="text-sm text-[#56605A] mt-1">
              认证商户享有专属标识、发布信息额度、查看完整联系方式及申请置顶推广权益。
            </p>
          </div>

          {application && application.status === 'pending' ? (
            <div className="bg-[#FAF3E6] border border-[#E6D1AC] rounded-xl p-5 space-y-1.5">
              <p className="text-sm font-semibold text-[#8C4D14]">商户认证资料审核中</p>
              <p className="text-xs text-[#56605A]">
                申请企业：{application.companyName} · 执照号：{application.licenseNo} · 常驻冷库：{application.warehouseCity}
              </p>
            </div>
          ) : (
            <form onSubmit={(e) => void handleApplyMerchant(e)} className="space-y-4">
              {application?.status === 'rejected' && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-800">
                  上次申请未通过：{application.reviewNote || '请补充完整资料后重新提交。'}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="app-company" className="block text-xs font-semibold text-[#171C19]">企业全称</label>
                  <input
                    id="app-company"
                    type="text"
                    required
                    maxLength={80}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="如：广州冷鲜源食品贸易有限公司"
                    className="w-full h-11 px-3.5 border border-[#E3E7E3] rounded-lg text-sm focus:outline-none focus:border-[#14533D]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="app-lic" className="block text-xs font-semibold text-[#171C19]">统一社会信用代码 / 执照号</label>
                  <input
                    id="app-lic"
                    type="text"
                    required
                    maxLength={40}
                    value={licenseNo}
                    onChange={(e) => setLicenseNo(e.target.value)}
                    placeholder="输入企业执照编号"
                    className="w-full h-11 px-3.5 border border-[#E3E7E3] rounded-lg text-sm font-mono focus:outline-none focus:border-[#14533D]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="app-btype" className="block text-xs font-semibold text-[#171C19]">主营身份</label>
                  <select
                    id="app-btype"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                    className="w-full h-11 px-3 border border-[#E3E7E3] rounded-lg text-sm bg-white focus:outline-none focus:border-[#14533D]"
                  >
                    {fixedOptions.business_type.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="app-city" className="block text-xs font-semibold text-[#171C19]">常驻冷库城市</label>
                  <select
                    id="app-city"
                    value={warehouseCity}
                    onChange={(e) => setWarehouseCity(e.target.value)}
                    className="w-full h-11 px-3 border border-[#E3E7E3] rounded-lg text-sm bg-white focus:outline-none focus:border-[#14533D]"
                  >
                    {fixedOptions.city.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="app-contact" className="block text-xs font-semibold text-[#171C19]">负责人姓名</label>
                  <input
                    id="app-contact"
                    type="text"
                    required
                    maxLength={40}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full h-11 px-3.5 border border-[#E3E7E3] rounded-lg text-sm focus:outline-none focus:border-[#14533D]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="app-phone" className="block text-xs font-semibold text-[#171C19]">联系手机号</label>
                  <input
                    id="app-phone"
                    type="tel"
                    required
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-11 px-3.5 border border-[#E3E7E3] rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-[#14533D]"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="app-wx" className="block text-xs font-semibold text-[#171C19]">微信号</label>
                  <input
                    id="app-wx"
                    type="text"
                    required
                    maxLength={60}
                    value={wechatId}
                    onChange={(e) => setWechatId(e.target.value)}
                    className="w-full h-11 px-3.5 border border-[#E3E7E3] rounded-lg text-sm font-mono focus:outline-none focus:border-[#14533D]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingApp}
                className="min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {submittingApp ? '提交中...' : application?.status === 'rejected' ? '重新提交认证' : '提交认证申请'}
              </button>
            </form>
          )}
        </section>
      )}

      {/* My Published Listings */}
      {(isVerifiedMerchant || isAdmin || myListings.length > 0) && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#171C19]">我发布的供需信息</h2>
            <button
              type="button"
              onClick={onGoPublish}
              className="text-xs font-semibold text-[#14533D] hover:underline underline-offset-4 cursor-pointer"
            >
              发布新信息
            </button>
          </div>

          {loading ? (
            <div className="h-24 bg-white border border-[#E3E7E3] rounded-2xl animate-pulse" />
          ) : myListings.length === 0 ? (
            <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center text-sm text-[#56605A]">
              暂未发布供需信息，点击上方「发布新信息」开始发布库存或采购需求。
            </div>
          ) : (
            <div className="bg-white border border-[#E3E7E3] rounded-2xl divide-y divide-[#E3E7E3] overflow-hidden">
              {myListings.map((item) => {
                const st = STATUS_LABELS[item.status];
                return (
                  <div
                    key={item.id}
                    className="p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className={`font-semibold ${st.color}`}>{st.text}</span>
                        {item.isPinned && (
                          <span className="text-[#A96E19] font-semibold">置顶中至 {item.pinnedUntil || '长期'}</span>
                        )}
                        {!item.isPinned && item.pinRequestStatus === 'requested' && (
                          <span className="text-[#A96E19]">置顶审核中</span>
                        )}
                        <span className="text-[#78827C]">
                          {item.type === 'sell' ? '库存出售' : '采购需求'} · {formatTimestamp(item.createdAt)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        className="text-sm md:text-base font-semibold text-[#171C19] hover:text-[#14533D] text-left truncate block max-w-full cursor-pointer"
                      >
                        {item.title}
                      </button>
                      <p className="text-xs text-[#56605A] font-mono tabular-nums">
                        {item.priceDisplay} · {formatQuantityDisplay(resolveQuantityKg(item), item.quantityPieces)} · {item.warehouseCity}
                      </p>
                      {item.status === 'rejected' && item.reviewNote && (
                        <p className="text-xs text-red-700 pt-0.5">驳回原因：{item.reviewNote}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {item.status === 'approved' && !item.isPinned && item.pinRequestStatus !== 'requested' && (
                        <button
                          type="button"
                          onClick={() => void handleRequestPin(item)}
                          className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#8C4D14] bg-[#FAF3E6] hover:bg-[#F3E5CA] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pin className="w-3.5 h-3.5" />
                          <span>申请置顶</span>
                        </button>
                      )}
                      {item.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => void handleArchive(item.id)}
                          className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#56605A] bg-[#F0F2F0] hover:bg-[#E3E7E3] rounded-lg cursor-pointer"
                        >
                          下架
                        </button>
                      )}
                      {item.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>删除</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
