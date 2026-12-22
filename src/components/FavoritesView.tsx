import { LayoutGrid, List, Star } from 'lucide-react';
import {
  DurianListing,
  formatQuantityDisplay,
  formatSpecDisplay,
  formatTimestamp,
  resolveQuantityKg,
  ViewLayoutMode,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface FavoritesViewProps {
  listings: DurianListing[];
  favoriteIds: Set<string>;
  layoutMode: ViewLayoutMode;
  onToggleLayout: () => void;
  onToggleFavorite: (listingId: string) => void;
  onOpenDetail: (listing: DurianListing) => void;
  onGoHome: () => void;
}

export function FavoritesView({
  listings,
  favoriteIds,
  layoutMode,
  onToggleLayout,
  onToggleFavorite,
  onOpenDetail,
  onGoHome,
}: FavoritesViewProps) {
  const favorites = listings.filter((item) => favoriteIds.has(item.id));

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 pt-4 pb-24 md:pb-12 space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-[#E3E7E3] pb-3">
        <div>
          <h1 className="text-lg md:text-xl font-bold text-[#171C19]">我的收藏</h1>
          <p className="text-xs text-[#78827C] mt-0.5 font-mono tabular-nums">
            共 {favorites.length} 条关注信息
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleLayout}
          aria-label={layoutMode === 'grid' ? '切换为列表排列' : '切换为卡片排列'}
          className="h-9 min-w-[44px] px-3 bg-white border border-[#E3E7E3] rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#171C19] hover:border-[#14533D] cursor-pointer"
        >
          {layoutMode === 'grid' ? (
            <>
              <List className="w-4 h-4 text-[#14533D]" />
              <span>列表</span>
            </>
          ) : (
            <>
              <LayoutGrid className="w-4 h-4 text-[#14533D]" />
              <span>卡片</span>
            </>
          )}
        </button>
      </div>

      {favorites.length === 0 ? (
        <div className="bg-white border border-[#E3E7E3] rounded-2xl p-10 text-center space-y-3">
          <Star className="w-8 h-8 text-[#CDD4CE] mx-auto" strokeWidth={1.5} />
          <p className="text-sm font-semibold text-[#171C19]">暂无收藏的供需信息</p>
          <p className="text-xs text-[#56605A]">在首页点击信息右上角的星标，即可快捷收藏以便对比跟进。</p>
          <button
            type="button"
            onClick={onGoHome}
            className="mt-2 min-h-[40px] px-5 py-2 text-xs font-medium text-white bg-[#14533D] hover:bg-[#0F4230] rounded-lg cursor-pointer"
          >
            去首页逛逛
          </button>
        </div>
      ) : layoutMode === 'grid' ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3.5 md:gap-4">
          {favorites.map((item) => (
            <article
              key={item.id}
              onClick={() => onOpenDetail(item)}
              className="group flex flex-col bg-white rounded-xl overflow-hidden border border-[#E3E7E3] hover:shadow-md transition-all cursor-pointer"
            >
              <div className="aspect-[4/3] bg-[#F0F2F0] overflow-hidden relative">
                <ResilientImage
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(item.id);
                  }}
                  aria-label="取消收藏"
                  className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <Star className="w-4 h-4 text-[#A96E19]" fill="currentColor" />
                </button>
              </div>
              <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  <div className="text-[11px] text-[#56605A] truncate">
                    <span className={item.type === 'sell' ? 'text-[#14533D] font-semibold' : 'text-[#8C4D14] font-semibold'}>
                      {item.type === 'sell' ? '供货' : '求购'}
                    </span>
                    <span className="mx-1 text-[#CDD4CE]">·</span>
                    <span>{item.warehouseCity}</span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-semibold text-[#171C19] leading-snug line-clamp-2">
                    {item.title}
                  </h3>
                </div>
                <div className="space-y-1 pt-2 border-t border-[#F0F2F0]">
                  <p className="text-sm sm:text-base font-bold font-mono tabular-nums text-[#14533D]">
                    {item.priceDisplay}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-[#56605A] truncate">
                    {formatQuantityDisplay(resolveQuantityKg(item), item.quantityPieces)}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 md:gap-3.5">
          {favorites.map((item) => (
            <article
              key={item.id}
              onClick={() => onOpenDetail(item)}
              className="flex gap-3 bg-white rounded-xl p-2.5 sm:p-3 border border-[#E3E7E3] hover:shadow-md transition-all cursor-pointer"
            >
              <div className="w-24 h-24 rounded-lg overflow-hidden bg-[#F0F2F0] shrink-0">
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
                      <span className={item.type === 'sell' ? 'text-[#14533D] font-semibold' : 'text-[#8C4D14] font-semibold'}>
                        {item.type === 'sell' ? '供货' : '求购'}
                      </span>
                      <span className="mx-1 text-[#CDD4CE]">·</span>
                      <span>{item.warehouseCity}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#171C19] leading-snug line-clamp-2">
                      {item.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(item.id);
                    }}
                    aria-label="取消收藏"
                    className="w-8 h-8 -mr-1 -mt-1 flex items-center justify-center rounded-full hover:bg-[#F0F2F0] shrink-0 cursor-pointer"
                  >
                    <Star className="w-4 h-4 text-[#A96E19]" fill="currentColor" />
                  </button>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-bold font-mono tabular-nums text-[#14533D]">
                    {item.priceDisplay}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#56605A]">
                    {formatQuantityDisplay(resolveQuantityKg(item), item.quantityPieces)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#78827C]">
                  <span className="truncate">
                    {formatSpecDisplay(item.specBagKg, item.specBagsPerPiece, item.spec)}
                  </span>
                  <span className="font-mono tabular-nums shrink-0">{formatTimestamp(item.createdAt)}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
