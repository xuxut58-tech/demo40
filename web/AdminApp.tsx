import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, LogOut, ShieldCheck } from 'lucide-react';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { AdminConsoleView } from '../src/components/AdminConsoleView';
import { AdminLoginView } from '../src/components/AdminLoginView';
import { ListingDetailSheet } from '../src/components/ListingDetailSheet';
import {
  checkAlreadySeeded,
  seedInitialDurianListings,
} from '../src/services/firestoreService';
import { DurianListing } from '../src/types';

function AdminShell() {
  const { firebaseUser, isAdmin, authReady, logOut } = useAuth();
  const [selectedListing, setSelectedListing] = useState<DurianListing | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [seeding, setSeeding] = useState(false);
  const [alreadySeeded, setAlreadySeeded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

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

  const handleSeedData = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    setSeeding(true);
    try {
      const count = await seedInitialDurianListings(firebaseUser.uid);
      if (count > 0) {
        setAlreadySeeded(true);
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
  }, [firebaseUser, isAdmin, showToast]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F7] text-[#171C19]">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E3E7E3]">
        <div className="max-w-7xl mx-auto h-14 px-4 md:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#14533D] shrink-0" />
            <span className="text-base font-bold tracking-tight text-[#171C19] whitespace-nowrap truncate">
              榴联企服 · 管理后台
            </span>
            {isAdmin && pendingCount > 0 && (
              <span className="hidden sm:inline text-xs font-mono tabular-nums text-[#A96E19] font-semibold whitespace-nowrap">
                待处理 {pendingCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="../index.html"
              className="text-xs font-medium text-[#56605A] hover:text-[#14533D] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>返回前台</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            {authReady && firebaseUser && (
              <button
                type="button"
                onClick={() => void logOut()}
                className="min-h-[34px] px-3 py-1.5 text-xs font-medium text-[#56605A] bg-[#F0F2F0] hover:bg-[#E3E7E3] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">退出</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {!authReady ? (
          <div className="max-w-md mx-auto px-4 pt-20">
            <div className="bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center text-sm text-[#56605A]">
              正在检查管理员登录状态...
            </div>
          </div>
        ) : !isAdmin ? (
          <AdminLoginView standalone />
        ) : (
          <AdminConsoleView
            onOpenDetail={setSelectedListing}
            onPublicListingsChanged={() => undefined}
            onFixedOptionsChanged={() => showToast('固定数据已更新并同步至前台。')}
            onSeedData={handleSeedData}
            seeding={seeding}
            alreadySeeded={alreadySeeded}
            onPendingCountChange={setPendingCount}
          />
        )}
      </main>

      <footer className="border-t border-[#E3E7E3] bg-white py-4">
        <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#78827C]">
          <span>榴联企服独立管理后台（/web/）</span>
          <span>仅限平台授权管理员账号操作</span>
        </div>
      </footer>

      <ListingDetailSheet
        listing={selectedListing}
        isFavorite={false}
        onToggleFavorite={() => undefined}
        onClose={() => setSelectedListing(null)}
        onGoProfile={() => undefined}
        onMessageSent={() => showToast('留言已发送。')}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 bg-[#171C19] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export function AdminApp() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AdminShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
