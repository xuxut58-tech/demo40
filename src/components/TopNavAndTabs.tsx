import { Home, Star, User } from 'lucide-react';
import { AppTab } from '../types';

interface TopNavAndTabsProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  favoriteCount?: number;
}

export function TopNav({ onSelectTab }: TopNavAndTabsProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E3E7E3]">
      <div className="max-w-7xl mx-auto flex items-center justify-center h-12 px-4 md:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectTab('market')}
          className="text-base md:text-[17px] font-bold tracking-tight text-[#14533D] whitespace-nowrap cursor-pointer"
        >
          榴联企服
        </button>
      </div>
    </header>
  );
}

export function MobileBottomTabs({
  activeTab,
  onSelectTab,
  favoriteCount = 0,
}: TopNavAndTabsProps) {
  const isProfileSection =
    activeTab === 'profile' ||
    activeTab === 'publish' ||
    activeTab === 'messages' ||
    activeTab === 'admin';

  const items: Array<{ id: AppTab; label: string; icon: typeof Home; active: boolean; count?: number }> = [
    { id: 'market', label: '首页', icon: Home, active: activeTab === 'market' },
    { id: 'favorites', label: '收藏', icon: Star, active: activeTab === 'favorites', count: favoriteCount },
    { id: 'profile', label: '我的', icon: User, active: isProfileSection },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E3E7E3] pb-safe"
      aria-label="底部主导航"
    >
      <div className="max-w-2xl mx-auto grid grid-cols-3 h-[56px] items-center">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] w-full transition-colors cursor-pointer ${
                item.active ? 'text-[#14533D]' : 'text-[#56605A] hover:text-[#171C19]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon
                  className="w-5 h-5"
                  strokeWidth={item.active ? 2.2 : 1.7}
                  fill={item.id === 'favorites' && item.active ? 'currentColor' : 'none'}
                />
                {item.id === 'favorites' && Boolean(item.count && item.count > 0) && (
                  <span className="absolute -top-1 -right-3.5 text-[10px] font-semibold font-mono text-[#A96E19] tabular-nums leading-none">
                    {item.count}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium mt-0.5 leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
