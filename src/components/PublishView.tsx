import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_FIXED_OPTIONS,
  DurianOrigin,
  ListingType,
  maskPhone,
  maskWechat,
  PriceUnit,
  PRODUCT_IMAGES,
  ResolvedFixedOptions,
} from '../types';
import { useAuth } from '../contexts/AuthContext';
import { createListingWithContact } from '../services/firestoreService';
import { formatFriendlyFirestoreError } from '../firebase';
import { ResilientImage } from './ResilientImage';

interface PublishViewProps {
  fixedOptions?: ResolvedFixedOptions;
  onPublished: () => void;
  onGoProfile: () => void;
  onBack?: () => void;
}

const IMAGE_PRESETS = [
  { label: '金枕头整肉', url: PRODUCT_IMAGES.monthong },
  { label: '猫山王冻肉', url: PRODUCT_IMAGES.musangKing },
  { label: '烘焙榴莲泥', url: PRODUCT_IMAGES.paste },
  { label: '液氮急冻瓣', url: PRODUCT_IMAGES.ln2Lobes },
];

export function PublishView({
  fixedOptions = DEFAULT_FIXED_OPTIONS,
  onPublished,
  onGoProfile,
  onBack,
}: PublishViewProps) {
  const { firebaseUser, profile, isAdmin, isVerifiedMerchant, signIn, refreshProfile } = useAuth();

  const [type, setType] = useState<ListingType>('sell');
  const [title, setTitle] = useState('');
  const [variety, setVariety] = useState<string>(fixedOptions.variety[0] || '');
  const [grade, setGrade] = useState<string>(fixedOptions.grade[0] || '');
  const [origin, setOrigin] = useState<DurianOrigin>(fixedOptions.origin[0] || '泰国');
  const [specBagKg, setSpecBagKg] = useState('5');
  const [specBagsPerPiece, setSpecBagsPerPiece] = useState('2');
  const [quantityPieces, setQuantityPieces] = useState('1000');
  const [priceUnit, setPriceUnit] = useState<PriceUnit>('ton');
  const [priceAmount, setPriceAmount] = useState('56000');
  const [storageTemp, setStorageTemp] = useState('-18℃冷冻');
  const [warehouseCity, setWarehouseCity] = useState<string>(fixedOptions.city[0] || '');
  const [shelfLife, setShelfLife] = useState('18个月');

  useEffect(() => {
    if (!fixedOptions.variety.includes(variety) && fixedOptions.variety[0]) {
      setVariety(fixedOptions.variety[0]);
    }
    if (!fixedOptions.grade.includes(grade) && fixedOptions.grade[0]) {
      setGrade(fixedOptions.grade[0]);
    }
    if (!fixedOptions.origin.includes(origin) && fixedOptions.origin[0]) {
      setOrigin(fixedOptions.origin[0]);
    }
    if (!fixedOptions.city.includes(warehouseCity) && fixedOptions.city[0]) {
      setWarehouseCity(fixedOptions.city[0]);
    }
  }, [fixedOptions, variety, grade, origin, warehouseCity]);
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(IMAGE_PRESETS[0].url);
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [wechatId, setWechatId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  if (!firebaseUser || !profile) {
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
          <h1 className="text-xl font-bold text-[#171C19]">登录后发布供需信息</h1>
          <p className="text-sm text-[#56605A] leading-relaxed">
            榴联企服实行实名商户发布机制。请先登录账户，完成商户认证后即可使用发布额度发布库存出售或采购需求。
          </p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg transition-colors cursor-pointer"
          >
            立即登录
          </button>
        </div>
      </div>
    );
  }

  const remainingQuota = Math.max(0, profile.publishQuotaTotal - profile.publishQuotaUsed);
  const canPublish = isAdmin || (isVerifiedMerchant && remainingQuota > 0);

  if (!isAdmin && !isVerifiedMerchant) {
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
        <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 md:p-10 space-y-5">
          <div className="flex items-center gap-2 text-[#A96E19]">
            <Lock className="w-5 h-5" />
            <span className="text-sm font-semibold">普通用户权限提示</span>
          </div>
          <h1 className="text-xl font-bold text-[#171C19]">仅认证商户支持发布供需信息</h1>
          <p className="text-sm text-[#56605A] leading-relaxed">
            您当前为普通用户，可自由浏览供需大厅并向发布方在线留言询盘。如需发布冻榴莲肉库存出售或采购需求、查看完整联系方式及申请置顶推广，请提交认证商户资料由平台审核开通。
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#E3E7E3] text-xs">
            <div>
              <p className="font-semibold text-[#171C19]">专属标识</p>
              <p className="text-[#56605A] mt-1">企业名旁显示认证商户标志，提升交易信任。</p>
            </div>
            <div>
              <p className="font-semibold text-[#171C19]">发布额度</p>
              <p className="text-[#56605A] mt-1">通过后获赠信息发布额度，支持随时补额。</p>
            </div>
            <div>
              <p className="font-semibold text-[#171C19]">完整号码</p>
              <p className="text-[#56605A] mt-1">解锁供需信息完整电话与微信号直连对接。</p>
            </div>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoProfile}
              className="min-h-[44px] px-6 py-2.5 text-sm font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg transition-colors cursor-pointer"
            >
              前往申请认证商户
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!canPublish) {
    return (
      <div className="max-w-2xl mx-auto px-4 md:px-6 pt-10 pb-24">
        <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 md:p-10 space-y-4">
          <h1 className="text-xl font-bold text-[#171C19]">当前发布信息额度已用完</h1>
          <p className="text-sm text-[#56605A] leading-relaxed">
            您已使用 <span className="font-mono tabular-nums font-semibold text-[#171C19]">{profile.publishQuotaUsed}</span> /{' '}
            <span className="font-mono tabular-nums font-semibold text-[#171C19]">{profile.publishQuotaTotal}</span> 条发布额度。请联系平台管理员扩容后继续发布新信息。
          </p>
          <button
            type="button"
            onClick={onGoProfile}
            className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-[#171C19] bg-[#F0F2F0] hover:bg-[#E3E7E3] rounded-lg cursor-pointer"
          >
            返回个人中心查看我的发布
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessId(null);

    if (title.trim().length < 4) {
      setError('信息标题至少需要 4 个字。');
      return;
    }
    if (description.trim().length < 4) {
      setError('请填写更详细的货源或采购说明（至少 4 个字）。');
      return;
    }
    if (phone.trim().length < 6 || wechatId.trim().length < 2 || contactName.trim().length < 1) {
      setError('请完整填写联系人、手机号和微信号。');
      return;
    }

    const bagKg = Number(specBagKg) || 0;
    const bagsPerPiece = Math.round(Number(specBagsPerPiece) || 0);
    const pieces = Math.round(Number(quantityPieces) || 0);
    if (bagKg <= 0 || bagsPerPiece <= 0) {
      setError('请填写有效的包装规格（每袋重量与每件袋数须大于 0）。');
      return;
    }
    if (pieces <= 0) {
      setError('请填写有效的件数（须大于 0）。');
      return;
    }

    const totalKg = Math.round(bagKg * bagsPerPiece * pieces * 100) / 100;
    const specText = `${bagKg}kg×${bagsPerPiece}袋/件`;

    setSubmitting(true);
    try {
      const id = await createListingWithContact(profile, isAdmin, {
        type,
        title: title.trim(),
        variety,
        grade,
        origin,
        spec: specText,
        specBagKg: bagKg,
        specBagsPerPiece: bagsPerPiece,
        quantityTons: Math.max(0.001, totalKg / 1000),
        quantityKg: totalKg,
        quantityPieces: pieces,
        pricePerTon: priceUnit === 'negotiable' ? 0 : Number(priceAmount) || 0,
        priceUnit,
        storageTemp: storageTemp.trim() || '-18℃冷冻',
        warehouseCity,
        shelfLife: shelfLife.trim() || '18个月',
        description: description.trim(),
        imageUrl,
        contactName: contactName.trim(),
        phone: phone.trim(),
        wechatId: wechatId.trim(),
      });
      setSuccessId(id);
      setTitle('');
      setDescription('');
      await refreshProfile();
      onPublished();
    } catch (err) {
      setError(formatFriendlyFirestoreError(err));
    } finally {
      setSubmitting(false);
    }
  };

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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E3E7E3] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#171C19]">发布冻榴莲肉供需信息</h1>
          <p className="text-sm text-[#56605A] mt-1">
            {isAdmin
              ? '管理员发布信息将直接上线展示。'
              : '提交后将进入后台人工审核，确保真实有效后自动展示在供需大厅。'}
          </p>
        </div>
        <div className="text-xs text-[#56605A] shrink-0">
          {isAdmin ? (
            <span className="inline-flex items-center gap-1.5 text-[#14533D] font-medium">
              <ShieldCheck className="w-4 h-4" />
              平台管理员 · 额度不限
            </span>
          ) : (
            <span>
              剩余发布额度：
              <span className="font-mono tabular-nums font-bold text-[#14533D] text-sm mx-1">
                {remainingQuota}
              </span>
              / <span className="font-mono tabular-nums">{profile.publishQuotaTotal}</span>
            </span>
          )}
        </div>
      </div>

      {successId && (
        <div className="bg-[#EAF2EE] border border-[#BFD5C9] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[#14533D] font-medium">
            {isAdmin
              ? '信息已发布并上架至供需大厅！'
              : '信息已提交后台审核，审核通过后将自动展示。您可在「个人中心」查看审核进度。'}
          </p>
          <button
            type="button"
            onClick={onGoProfile}
            className="text-xs font-semibold text-[#14533D] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            查看我的发布
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white border border-[#E3E7E3] rounded-2xl p-5 md:p-8 space-y-6"
      >
        {/* Type selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#171C19]">信息类型</label>
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <button
              type="button"
              onClick={() => setType('sell')}
              className={`min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                type === 'sell'
                  ? 'bg-[#EAF2EE] border-[#14533D] text-[#14533D] font-semibold'
                  : 'bg-white border-[#E3E7E3] text-[#56605A] hover:text-[#171C19]'
              }`}
            >
              库存出售
            </button>
            <button
              type="button"
              onClick={() => setType('buy')}
              className={`min-h-[44px] px-4 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                type === 'buy'
                  ? 'bg-[#FAF3E6] border-[#A96E19] text-[#8C4D14] font-semibold'
                  : 'bg-white border-[#E3E7E3] text-[#56605A] hover:text-[#171C19]'
              }`}
            >
              采购需求
            </button>
          </div>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <label htmlFor="pub-title" className="block text-xs font-semibold text-[#171C19]">
            标题 <span className="text-[#78827C] font-normal">（4–80字，建议包含品种、等级与冷库城市）</span>
          </label>
          <input
            id="pub-title"
            type="text"
            maxLength={80}
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：泰国金枕头A级冻肉 广州江南冷库现货15吨"
            className="w-full h-11 px-3.5 bg-white border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
          />
        </div>

        {/* Core specs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="pub-variety" className="block text-xs font-semibold text-[#171C19]">品种</label>
            <select
              id="pub-variety"
              value={variety}
              onChange={(e) => setVariety(e.target.value)}
              className="w-full h-11 px-3 bg-white border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
            >
              {fixedOptions.variety.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pub-grade" className="block text-xs font-semibold text-[#171C19]">等级规格</label>
            <select
              id="pub-grade"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full h-11 px-3 bg-white border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
            >
              {fixedOptions.grade.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pub-origin" className="block text-xs font-semibold text-[#171C19]">产地</label>
            <select
              id="pub-origin"
              value={origin}
              onChange={(e) => setOrigin(e.target.value as DurianOrigin)}
              className="w-full h-11 px-3 bg-white border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
            >
              {fixedOptions.origin.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pub-bag-kg" className="block text-xs font-semibold text-[#171C19]">
                包装规格（每袋重量 × 每件袋数）
              </label>
              <span className="text-[11px] font-mono text-[#14533D]">
                {Number(specBagKg) > 0 && Number(specBagsPerPiece) > 0
                  ? `${Number(specBagKg)}kg×${Math.round(Number(specBagsPerPiece))}袋/件`
                  : '待填写'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  id="pub-bag-kg"
                  type="number"
                  min="0.01"
                  max="1000"
                  step="0.01"
                  required
                  value={specBagKg}
                  onChange={(e) => setSpecBagKg(e.target.value)}
                  aria-label="每袋重量（kg）"
                  placeholder="5"
                  className="w-full h-11 pl-3 pr-9 bg-white border border-[#E3E7E3] rounded-lg text-sm font-mono tabular-nums text-[#171C19] focus:outline-none focus:border-[#14533D]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#78827C] pointer-events-none">
                  kg
                </span>
              </div>
              <span className="text-sm font-medium text-[#56605A] shrink-0">×</span>
              <div className="relative flex-1">
                <input
                  id="pub-bags-piece"
                  type="number"
                  min="1"
                  max="1000"
                  step="1"
                  required
                  value={specBagsPerPiece}
                  onChange={(e) => setSpecBagsPerPiece(e.target.value)}
                  aria-label="每件袋数"
                  placeholder="2"
                  className="w-full h-11 pl-3 pr-12 bg-white border border-[#E3E7E3] rounded-lg text-sm font-mono tabular-nums text-[#171C19] focus:outline-none focus:border-[#14533D]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#78827C] pointer-events-none whitespace-nowrap">
                  袋/件
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pub-city" className="block text-xs font-semibold text-[#171C19]">冷库 / 交货地区</label>
            <select
              id="pub-city"
              value={warehouseCity}
              onChange={(e) => setWarehouseCity(e.target.value)}
              className="w-full h-11 px-3 bg-white border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
            >
              {fixedOptions.city.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pub-pieces" className="block text-xs font-semibold text-[#171C19]">数量（件）</label>
            <input
              id="pub-pieces"
              type="number"
              min="1"
              max="10000000"
              step="1"
              required
              value={quantityPieces}
              onChange={(e) => setQuantityPieces(e.target.value)}
              placeholder="输入件数"
              className="w-full h-11 px-3.5 bg-white border border-[#E3E7E3] rounded-lg text-sm font-mono tabular-nums text-[#171C19] focus:outline-none focus:border-[#14533D]"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pub-qty-kg" className="block text-xs font-semibold text-[#171C19]">
                数量（kg）
              </label>
              <span className="text-[11px] text-[#78827C]">根据件数 × 包装规格自动计算</span>
            </div>
            <div className="h-11 px-3.5 bg-[#F0F2F0] border border-[#E3E7E3] rounded-lg flex items-center justify-between">
              <span
                id="pub-qty-kg"
                className="text-sm font-bold font-mono tabular-nums text-[#14533D]"
              >
                {(
                  Math.round(
                    Math.max(0, Number(specBagKg) || 0) *
                      Math.max(0, Math.round(Number(specBagsPerPiece) || 0)) *
                      Math.max(0, Math.round(Number(quantityPieces) || 0)) *
                      100,
                  ) / 100
                ).toLocaleString('zh-CN')}{' '}
                kg
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#56605A]">
                {Number(specBagKg) || 0} × {Math.round(Number(specBagsPerPiece) || 0)} × {Math.round(Number(quantityPieces) || 0)}
              </span>
            </div>
          </div>
        </div>

        {/* Pricing & Cold chain */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="pub-punit" className="block text-xs font-semibold text-[#171C19]">计价方式</label>
            <select
              id="pub-punit"
              value={priceUnit}
              onChange={(e) => setPriceUnit(e.target.value as PriceUnit)}
              className="w-full h-11 px-3 bg-white border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
            >
              <option value="ton">元/吨</option>
              <option value="kg">元/kg</option>
              <option value="negotiable">面议报价</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pub-price" className="block text-xs font-semibold text-[#171C19]">参考报价（元）</label>
            <input
              id="pub-price"
              type="number"
              min="0"
              max="10000000"
              disabled={priceUnit === 'negotiable'}
              value={priceUnit === 'negotiable' ? '' : priceAmount}
              onChange={(e) => setPriceAmount(e.target.value)}
              placeholder={priceUnit === 'negotiable' ? '面议' : '输入报价'}
              className="w-full h-11 px-3.5 bg-white border border-[#E3E7E3] rounded-lg text-sm font-mono tabular-nums text-[#171C19] disabled:bg-[#F0F2F0] focus:outline-none focus:border-[#14533D]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pub-temp" className="block text-xs font-semibold text-[#171C19]">储藏温层</label>
            <input
              id="pub-temp"
              type="text"
              maxLength={30}
              value={storageTemp}
              onChange={(e) => setStorageTemp(e.target.value)}
              className="w-full h-11 px-3.5 bg-white border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pub-shelf" className="block text-xs font-semibold text-[#171C19]">保质期 / 产期</label>
            <input
              id="pub-shelf"
              type="text"
              maxLength={40}
              value={shelfLife}
              onChange={(e) => setShelfLife(e.target.value)}
              className="w-full h-11 px-3.5 bg-white border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
            />
          </div>
        </div>

        {/* Cover photo preset selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#171C19]">配图选择</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {IMAGE_PRESETS.map((preset) => {
              const selected = imageUrl === preset.url;
              return (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setImageUrl(preset.url)}
                  className={`rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                    selected ? 'border-[#14533D] ring-2 ring-[#14533D]/20' : 'border-[#E3E7E3] hover:border-[#CDD4CE]'
                  }`}
                >
                  <div className="aspect-[4/3] bg-[#F0F2F0]">
                    <ResilientImage src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                  </div>
                  <p className={`text-xs px-2.5 py-1.5 font-medium truncate ${selected ? 'text-[#14533D]' : 'text-[#56605A]'}`}>
                    {preset.label}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <label htmlFor="pub-desc" className="block text-xs font-semibold text-[#171C19]">
            详细说明（品质、检验检疫单据、起批要求、看货方式）
          </label>
          <textarea
            id="pub-desc"
            rows={4}
            maxLength={1000}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="请补充货源成熟度、出库批次、是否含税运费、看货验货方式等关键交易条件..."
            className="w-full p-3.5 bg-white border border-[#E3E7E3] rounded-xl text-sm text-[#171C19] focus:outline-none focus:border-[#14533D] resize-none"
          />
        </div>

        {/* Protected Contact Info */}
        <div className="pt-5 border-t border-[#E3E7E3] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#171C19]">交易联系方式（自动加密隔离存储）</h2>
            <span className="text-xs text-[#56605A]">
              普通用户仅可见打码预览：
              <span className="font-mono text-[#171C19] ml-1">
                {phone ? maskPhone(phone) : '138****8888'} / {wechatId ? maskWechat(wechatId) : 'wx****88'}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pub-cname" className="block text-xs font-semibold text-[#171C19]">联系人</label>
              <input
                id="pub-cname"
                type="text"
                maxLength={40}
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="如：林经理"
                className="w-full h-11 px-3.5 bg-white border border-[#E3E7E3] rounded-lg text-sm text-[#171C19] focus:outline-none focus:border-[#14533D]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pub-phone" className="block text-xs font-semibold text-[#171C19]">联系电话</label>
              <input
                id="pub-phone"
                type="tel"
                maxLength={30}
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="13800138000"
                className="w-full h-11 px-3.5 bg-white border border-[#E3E7E3] rounded-lg text-sm font-mono tabular-nums text-[#171C19] focus:outline-none focus:border-[#14533D]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pub-wx" className="block text-xs font-semibold text-[#171C19]">微信号</label>
              <input
                id="pub-wx"
                type="text"
                maxLength={60}
                required
                value={wechatId}
                onChange={(e) => setWechatId(e.target.value)}
                placeholder="用于微信直连洽谈"
                className="w-full h-11 px-3.5 bg-white border border-[#E3E7E3] rounded-lg text-sm font-mono text-[#171C19] focus:outline-none focus:border-[#14533D]"
              />
            </div>
          </div>
        </div>

        {error && <p className="text-sm text-red-700">{error}</p>}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[46px] px-7 py-2.5 text-sm font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {submitting ? '正在提交...' : isAdmin ? '立即发布上架' : '提交后台审核'}
          </button>
        </div>
      </form>
    </div>
  );
}
