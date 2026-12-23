/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MobileBottomTabs, TopNav } from './components/TopNavAndTabs';
import { MarketView } from './components/MarketView';
import { FavoritesView } from './components/FavoritesView';
import { ListingDetailSheet } from './components/ListingDetailSheet';
import { PublishView } from './components/PublishView';
import { MessagesView } from './components/MessagesView';
import { ProfileView } from './components/ProfileView';
import {
  addUserFavorite,
  checkAlreadySeeded,
  fetchApprovedListings,
  fetchFixedOptions,
  fetchUserFavorites,
  removeUserFavorite,
  seedInitialDurianListings,
} from './services/firestoreService';
import {
  AppTab,
  DEFAULT_FIXED_OPTIONS,
  DurianListing,
  ResolvedFixedOptions,
  resolveFixedOptions,
  ViewLayoutMode,
} from './types';

const LAYOUT_STORAGE_KEY = 'jinzhenhui_layout';
const FAVORITES_STORAGE_KEY = 'jinzhenhui_favorites';

function readStoredLayout(): ViewLayoutMode {
  try {
    const val = localStorage.getItem(LAYOUT_STORAGE_KEY);
    return val === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function readStoredFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((x): x is string => typeof x === 'string'));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

function writeStoredFavorites(ids: Set<string>) {
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

function AppShell() {
  const { firebaseUser, isAdmin, authReady, authError, clearAuthError } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('market');
  const [layoutMode, setLayoutMode] = useState<ViewLayoutMode>(readStoredLayout);
  const [listings, setListings] = useState<DurianListing[]>([]);
  const [fixedOptions, setFixedOptions] = useState<ResolvedFixedOptions>(DEFAULT_FIXED_OPTIONS);
  const [loadingListings, setLoadingListings] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(readStoredFavorites);
  const [selectedListing, setSelectedListing] = useState<DurianListing | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [alreadySeeded, setAlreadySeeded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadFixedOptions = useCallback(async () => {
    try {
      const items = await fetchFixedOptions();
      setFixedOptions(resolveFixedOptions(items));
    } catch (error) {
      console.error('Failed to load fixed options:', error);
    }
  }, []);

  const loadPublicListings = useCallback(async () => {
    setLoadingListings(true);
    try {
      const items = await fetchApprovedListings();
      setListings(items);
    } catch (error) {
      console.error('Failed to load approved listings:', error);
    } finally {
      setLoadingListings(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadPublicListings();
    void loadFixedOptions();
  }, [authReady, loadPublicListings, loadFixedOptions]);

  // Sync favorites from Firestore when signed in; keep localStorage fallback for guests
  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      setFavoriteIds(readStoredFavorites());
      return;
    }
    let active = true;
    fetchUserFavorites(firebaseUser.uid)
      .then((serverIds) => {
        if (!active) return;
        const serverSet = new Set(serverIds);
        setFavoriteIds(serverSet);
        writeStoredFavorites(serverSet);
      })
      .catch((err) => {
        console.error('Failed to fetch favorites:', err);
      });
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!isAdmin) return;
    checkAlreadySeeded().then(setAlreadySeeded).catch(() => setAlreadySeeded(false));
  }, [isAdmin]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  const handleToggleLayout = useCallback(() => {
    setLayoutMode((prev) => {
      const next: ViewLayoutMode = prev === 'grid' ? 'list' : 'grid';
      try {
        localStorage.setItem(LAYOUT_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleToggleFavorite = useCallback(
    async (listingId: string) => {
      const wasFav = favoriteIds.has(listingId);
      const nextSet = new Set(favoriteIds);
      if (wasFav) {
        nextSet.delete(listingId);
      } else {
        nextSet.add(listingId);
      }
      setFavoriteIds(nextSet);
      writeStoredFavorites(nextSet);

      if (firebaseUser) {
        try {
          if (wasFav) {
            await removeUserFavorite(firebaseUser.uid, listingId);
            showToast('已取消收藏');
          } else {
            await addUserFavorite(firebaseUser.uid, listingId);
            showToast('已加入收藏');
          }
        } catch (err) {
          console.error('Failed to sync favorite:', err);
          // Revert optimistic update on failure
          const reverted = new Set(nextSet);
          if (wasFav) {
            reverted.add(listingId);
          } else {
            reverted.delete(listingId);
          }
          setFavoriteIds(reverted);
          writeStoredFavorites(reverted);
          showToast('收藏同步失败，请稍后重试');
        }
      } else {
        showToast(wasFav ? '已取消收藏' : '已加入收藏（登录可云端同步）');
      }
    },
    [favoriteIds, firebaseUser, showToast],
  );

  const handleSeedData = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    setSeeding(true);
    try {
      const count = await seedInitialDurianListings(firebaseUser.uid);
      if (count > 0) {
        setAlreadySeeded(true);
        await loadPublicListings();
        showToast(`已成功导入 ${count} 条冻榴莲肉示例供需数据。`);
      } else {
        setAlreadySeeded(true);
        showToast('示例数据此前已导入过。');
      }
    } catch (err) {
      console.error('Seeding error:', err);
      showToast('示例数据导入失败，请稍后重试。');
    } finally {
      setSeeding(false);
    }
  }, [firebaseUser, isAdmin, loadPublicListings, showToast]);

  const handleSelectTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F7] text-[#171C19]">
      <TopNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        favoriteCount={favoriteIds.size}
      />

      {authError && (
        <div className="max-w-7xl mx-auto w-full px-4 md:px-6 lg:px-8 pt-3">
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs text-red-800">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="font-medium underline cursor-pointer"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'market' && (
          <MarketView
            listings={listings}
            loading={loadingListings}
            layoutMode={layoutMode}
            onToggleLayout={handleToggleLayout}
            favoriteIds={favoriteIds}
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
            onOpenDetail={setSelectedListing}
            onGoProfile={() => handleSelectTab('profile')}
            onSeedData={handleSeedData}
            seeding={seeding}
            alreadySeeded={alreadySeeded}
          />
        )}

        {activeTab === 'favorites' && (
          <FavoritesView
            listings={listings}
            favoriteIds={favoriteIds}
            layoutMode={layoutMode}
            onToggleLayout={handleToggleLayout}
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
            onOpenDetail={setSelectedListing}
            onGoHome={() => handleSelectTab('market')}
          />
        )}

        {activeTab === 'publish' && (
          <PublishView
            fixedOptions={fixedOptions}
            onPublished={() => {
              void loadPublicListings();
              showToast('供需信息提交成功。');
            }}
            onGoProfile={() => handleSelectTab('profile')}
            onBack={() => handleSelectTab('profile')}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView onBack={() => handleSelectTab('profile')} />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            fixedOptions={fixedOptions}
            favoriteCount={favoriteIds.size}
            onOpenDetail={setSelectedListing}
            onListingsChanged={() => void loadPublicListings()}
            onGoPublish={() => handleSelectTab('publish')}
            onGoMessages={() => handleSelectTab('messages')}
            onGoFavorites={() => handleSelectTab('favorites')}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-[#E3E7E3] bg-white pt-6 pb-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 flex items-center justify-between text-xs text-[#78827C]">
          <span>榴联企服 · 冻榴莲肉库存出售与采购需求信息平台</span>
          <span>平台提示：交易前请核验冷链检疫单据与现场验货，谨防私下提前转账风险。</span>
        </div>
      </footer>

      <MobileBottomTabs
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        favoriteCount={favoriteIds.size}
      />

      <ListingDetailSheet
        listing={selectedListing}
        isFavorite={selectedListing ? favoriteIds.has(selectedListing.id) : false}
        onToggleFavorite={(id) => void handleToggleFavorite(id)}
        onClose={() => setSelectedListing(null)}
        onGoProfile={() => handleSelectTab('profile')}
        onMessageSent={() => showToast('在线留言已发送。')}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#171C19] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
