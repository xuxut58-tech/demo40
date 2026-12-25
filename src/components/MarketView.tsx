import { useMemo, useState } from 'react';
import { LayoutGrid, List, Search, ShieldCheck, Star, X } from 'lucide-react';
import {
  DurianListing,
  formatQuantityDisplay,
  formatSpecDisplay,
  formatTimestamp,
  ListingType,
  resolveQuantityKg,
  ViewLayoutMode,
} from '../types';
import { ResilientImage } from './ResilientImage';
import { useAuth } from '../contexts/AuthContext';

interface MarketViewProps {
  listings: DurianListing[];
  loading: boolean;
  layoutMode: ViewLayoutMode;
  onToggleLayout: () => void;
  favoriteIds: Set<string>;
  onToggleFavorite: (listingId: string) => void;
  onOpenDetail: (listing: DurianListing) => void;
  onSeedData: () => Promise<void>;
  seeding: boolean;
  alreadySeeded: boolean;
  onGoProfile: () => void;
}

export function MarketView({
  listings,
  loading,
  layoutMode,
  onToggleLayout,
  favoriteIds,
  onToggleFavorite,
  onOpenDetail,
  onSeedData,
  seeding,
  alreadySeeded,
  onGoProfile,
}: MarketViewProps) {
  const { isAdmin, isVerifiedMerchant, firebaseUser } = useAuth();
  const [typeFilter, setTypeFilter] = useState<'all' | ListingType>('all');
  const [searchText, setSearchText] = useState('');

  const verifiedMerchants = useMemo(() => {
    const map = new Map<string, { name: string; badge: string; city: string; count: number }>();
    for (const item of listings) {
      if (!item.publisherVerified) continue;
      const name = item.publisherName?.trim();
      if (!name) continue;
      const existing = map.get(name);
      if (existing) {
        existing.count += 1;
        if (!existing.badge && item.publisherBadge) existing.badge = item.publisherBadge;
        if (!existing.city && item.warehouseCity) existing.city = item.warehouseCity;
      } else {
        map.set(name, {
          name,
          badge: item.publisherBadge?.trim() || '',
          city: item.warehouseCity?.trim() || '',
          count: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [listings]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return listings.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.variety} ${item.grade} ${item.warehouseCity} ${item.publisherName} ${item.origin} ${item.spec}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [listings, typeFilter, searchText]);

  return (
    <div className="max-w-7xl mx-auto pb-24">
      {/* Minimal sticky search bar + layout toggle + 3-column tab bar */}
      <div className="sticky top-12 z-20 bg-[#F7F8F7]/95 backdrop-blur-md border-b border-[#E3E7E3] px-3 sm:px-4 md:px-6 lg:px-8 pt-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#78827C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="搜索金枕头、猫山王、冷库城市、商户..."
              className="w-full h-10 pl-9 pr-8 bg-white border border-[#E3E7E3] rounded-full text-sm text-[#171C19] placeholder:text-[#78827C] focus:outline-none focus:border-[#14533D]"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                aria-label="清空搜索"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center text-[#78827C] hover:text-[#171C19] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleLayout}
            aria-label={layoutMode === 'grid' ? '切换为列表排列' : '切换为卡片排列'}
            title={layoutMode === 'grid' ? '切换为列表排列' : '切换为卡片排列'}
            className="h-10 min-w-[44px] px-3 bg-white border border-[#E3E7E3] rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#171C19] hover:border-[#14533D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {layoutMode === 'grid' ? (
              <>
                <List className="w-4 h-4 text-[#14533D]" />
                <span className="hidden sm:inline">列表</span>
              </>
            ) : (
              <>
                <LayoutGrid className="w-4 h-4 text-[#14533D]" />
                <span className="hidden sm:inline">卡片</span>
              </>
            )}
          </button>
        </div>

        {/* 3-tab switcher: 全部 / 供货 / 求购 */}
        <div className="grid grid-cols-3 md:flex md:items-center md:gap-8 mt-2">
          {[
            { id: 'all' as const, label: '全部' },
            { id: 'sell' as const, label: '供货' },
            { id: 'buy' as const, label: '求购' },
          ].map((tab) => {
            const active = typeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`relative min-h-[40px] px-2 md:px-4 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'text-[#14533D] font-semibold' : 'text-[#56605A] hover:text-[#171C19]'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute bottom-0 left-1/4 right-1/4 md:left-2 md:right-2 h-[2px] bg-[#14533D] rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Verified Merchants Scrolling Strip */}
      {!loading && verifiedMerchants.length > 0 && (
        <div className="px-3 sm:px-4 md:px-6 lg:px-8 pt-2.5">
          <div className="bg-white border border-[#E3E7E3] rounded-xl h-10 px-3 flex items-center gap-2.5 overflow-hidden">
            <div className="flex items-center gap-1.5 shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#A96E19] shrink-0" />
              <span className="text-xs font-semibold text-[#171C19] whitespace-nowrap">认证商户</span>
            </div>
            <span className="w-px h-4 bg-[#E3E7E3] shrink-0" aria-hidden="true" />
            <div className="merchant-marquee flex-1 overflow-hidden">
              {verifiedMerchants.length >= 2 ? (
                <div className="merchant-marquee-track">
                  {[...verifiedMerchants, ...verifiedMerchants].map((merchant, idx) => {
                    const isClone = idx >= verifiedMerchants.length;
                    const isActive = searchText.trim() === merchant.name;
                    const meta = [merchant.badge, merchant.city].filter(Boolean).join(' · ');
                    return (
                      <button
                        key={`${merchant.name}-${idx}`}
                        type="button"
                        aria-hidden={isClone || undefined}
                        tabIndex={isClone ? -1 : 0}
                        onClick={() =>
                          setSearchText((prev) => (prev.trim() === merchant.name ? '' : merchant.name))
                        }
                        className={`inline-flex items-center gap-1.5 mr-6 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                          isActive
                            ? 'text-[#14533D] font-semibold'
                            : 'text-[#171C19] hover:text-[#14533D]'
                        }`}
                      >
                        <span className={isActive ? 'font-semibold' : 'font-medium'}>{merchant.name}</span>
                        {meta && (
                          <span className="text-[11px] text-[#78827C] font-normal">{meta}</span>
                        )}
                        <span className="text-[11px] text-[#A96E19] tabular-nums">
                          {merchant.count}条
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center overflow-hidden">
                  {verifiedMerchants.map((merchant) => {
                    const isActive = searchText.trim() === merchant.name;
                    const meta = [merchant.badge, merchant.city].filter(Boolean).join(' · ');
                    return (
                      <button
                        key={merchant.name}
                        type="button"
                        onClick={() =>
                          setSearchText((prev) => (prev.trim() === merchant.name ? '' : merchant.name))
                        }
                        className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                          isActive
                            ? 'text-[#14533D] font-semibold'
                            : 'text-[#171C19] hover:text-[#14533D]'
                        }`}
                      >
                        <span className={isActive ? 'font-semibold' : 'font-medium'}>{merchant.name}</span>
                        {meta && (
                          <span className="text-[11px] text-[#78827C] font-normal">{meta}</span>
                        )}
                        <span className="text-[11px] text-[#A96E19] tabular-nums">
                          {merchant.count}条
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Feed Content */}
      <div className="px-3 sm:px-4 md:px-6 lg:px-8 pt-3 md:pt-5">
        {loading ? (
          layoutMode === 'grid' ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div key={idx} className="bg-white border border-[#E3E7E3] rounded-xl overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] bg-[#EAECE9]" />
                  <div className="p-3 space-y-2">
                    <div className="h-3.5 bg-[#EAECE9] rounded w-1/2" />
                    <div className="h-4 bg-[#EAECE9] rounded w-5/6" />
                    <div className="h-3.5 bg-[#EAECE9] rounded w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((idx) => (
                <div key={idx} className="bg-white border border-[#E3E7E3] rounded-xl p-3 flex gap-3 animate-pulse">
                  <div className="w-24 h-24 rounded-lg bg-[#EAECE9] shrink-0" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="h-3.5 bg-[#EAECE9] rounded w-1/3" />
                    <div className="h-4 bg-[#EAECE9] rounded w-5/6" />
                    <div className="h-3.5 bg-[#EAECE9] rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )
        ) : filtered.length > 0 ? (
          layoutMode === 'grid' ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5 md:gap-4">
              {filtered.map((item) => {
                const isFav = favoriteIds.has(item.id);
                return (
                  <article
                    key={item.id}
                    onClick={() => onOpenDetail(item)}
                    className={`group flex flex-col bg-white rounded-xl overflow-hidden border transition-all duration-150 hover:shadow-md cursor-pointer ${
                      item.isPinned ? 'border-[#D7B57E]' : 'border-[#E3E7E3]'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-[#F0F2F0] overflow-hidden relative">
                      <ResilientImage
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(item.id);
                        }}
                        aria-label={isFav ? '取消收藏' : '收藏信息'}
                        className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${isFav ? 'text-[#A96E19]' : 'text-[#56605A]'}`}
                          fill={isFav ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>

                    <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-[11px] text-[#56605A] truncate">
                          {item.isPinned && (
                            <span className="text-[#A96E19] font-semibold mr-1">置顶</span>
                          )}
                          <span className={item.type === 'sell' ? 'text-[#14533D] font-semibold' : 'text-[#8C4D14] font-semibold'}>
                            {item.type === 'sell' ? '供货' : '求购'}
                          </span>
                          <span className="mx-1 text-[#CDD4CE]">·</span>
                          <span>{item.origin}</span>
                          <span className="mx-1 text-[#CDD4CE]">·</span>
                          <span>{item.warehouseCity}</span>
                        </div>

                        <h3 className="text-xs sm:text-sm font-semibold text-[#171C19] leading-snug line-clamp-2 group-hover:text-[#14533D]">
                          {item.title}
                        </h3>

                        <p className="text-[11px] text-[#78827C] truncate">
                          {formatSpecDisplay(item.specBagKg, item.specBagsPerPiece, item.spec)}
                        </p>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-[#F0F2F0]">
                        <div className="flex items-baseline justify-between gap-1.5">
                          <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-[#14533D] truncate">
                            {item.priceDisplay}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[#78827C] shrink-0">
                            {formatTimestamp(item.createdAt)}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono tabular-nums text-[#56605A] truncate">
                          {formatQuantityDisplay(resolveQuantityKg(item), item.quantityPieces)}
                        </p>
                        <div className="flex items-center justify-between gap-1.5 text-[11px] text-[#56605A]">
                          <span className="truncate">
                            {item.publisherName}
                            {item.publisherVerified && (
                              <span className="text-[#A96E19] font-medium ml-1">认证</span>
                            )}
                          </span>
                          {!isVerifiedMerchant && !isAdmin && (
                            <span className="font-mono tabular-nums text-[#78827C] shrink-0">
                              {item.maskedPhone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 md:gap-3.5">
              {filtered.map((item) => {
                const isFav = favoriteIds.has(item.id);
                return (
                  <article
                    key={item.id}
                    onClick={() => onOpenDetail(item)}
                    className={`group flex gap-3 bg-white rounded-xl p-2.5 sm:p-3 border transition-all duration-150 hover:shadow-md cursor-pointer ${
                      item.isPinned ? 'border-[#D7B57E]' : 'border-[#E3E7E3]'
                    }`}
                  >
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg overflow-hidden bg-[#F0F2F0] shrink-0">
                      <ResilientImage
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] text-[#56605A] truncate">
                            {item.isPinned && (
                              <span className="text-[#A96E19] font-semibold mr-1">置顶</span>
                            )}
                            <span className={item.type === 'sell' ? 'text-[#14533D] font-semibold' : 'text-[#8C4D14] font-semibold'}>
                              {item.type === 'sell' ? '供货' : '求购'}
                            </span>
                            <span className="mx-1 text-[#CDD4CE]">·</span>
                            <span>{item.origin}</span>
                            <span className="mx-1 text-[#CDD4CE]">·</span>
                            <span>{item.warehouseCity}</span>
                          </div>
                          <h3 className="text-sm font-semibold text-[#171C19] leading-snug line-clamp-2 group-hover:text-[#14533D]">
                            {item.title}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(item.id);
                          }}
                          aria-label={isFav ? '取消收藏' : '收藏信息'}
                          className="w-8 h-8 -mr-1 -mt-1 flex items-center justify-center rounded-full hover:bg-[#F0F2F0] shrink-0 cursor-pointer"
                        >
                          <Star
                            className={`w-4 h-4 ${isFav ? 'text-[#A96E19]' : 'text-[#78827C]'}`}
                            fill={isFav ? 'currentColor' : 'none'}
                          />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <span className="text-base font-bold font-mono tabular-nums text-[#14533D]">
                          {item.priceDisplay}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-[#56605A]">
                          {formatQuantityDisplay(resolveQuantityKg(item), item.quantityPieces)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#78827C]">
                        <span className="truncate">
                          {formatSpecDisplay(item.specBagKg, item.specBagsPerPiece, item.spec)}
                          <span className="mx-1 text-[#CDD4CE]">·</span>
                          {item.publisherName}
                          {item.publisherVerified && (
                            <span className="text-[#A96E19] font-medium ml-1">认证</span>
                          )}
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          {isVerifiedMerchant || isAdmin ? formatTimestamp(item.createdAt) : item.maskedPhone}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : listings.length === 0 ? (
          <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 md:p-10 text-center mt-2">
            <h2 className="text-base font-semibold text-[#171C19]">暂无已审核的发布信息</h2>
            <p className="text-xs sm:text-sm text-[#56605A] mt-2 max-w-md mx-auto leading-relaxed">
              {isAdmin
                ? '您当前为管理员，可一键导入 8 条精选示例供需数据。'
                : '供需信息经后台审核通过后将展示在此处，您可前往「我的」登录或发布信息。'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
              {isAdmin && !alreadySeeded && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void onSeedData()}
                  className="min-h-[42px] px-5 py-2 text-xs sm:text-sm font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {seeding ? '正在导入...' : '加载精选示例数据 (8条)'}
                </button>
              )}
              {!firebaseUser && (
                <button
                  type="button"
                  onClick={onGoProfile}
                  className="min-h-[42px] px-5 py-2 text-xs sm:text-sm font-medium text-white bg-[#07C160] hover:bg-[#06AD56] rounded-lg cursor-pointer"
                >
                  前往登录
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center mt-2">
            <p className="text-sm font-semibold text-[#171C19]">未找到匹配的信息</p>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setSearchText('');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium text-[#14533D] bg-[#EAF2EE] rounded-lg cursor-pointer"
            >
              清空筛选
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
