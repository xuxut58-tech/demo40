import { useState } from 'react';
import { ArrowLeft, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { ADMIN_EMAIL } from '../firebase';

interface AdminLoginViewProps {
  onBack?: () => void;
  standalone?: boolean;
}

export function AdminLoginView({ onBack, standalone = false }: AdminLoginViewProps) {
  const {
    firebaseUser,
    authReady,
    authError,
    clearAuthError,
    signIn,
    signInRedirect,
    logOut,
  } = useAuth();
  const [signingIn, setSigningIn] = useState(false);

  const handleAdminSignIn = async () => {
    clearAuthError();
    setSigningIn(true);
    try {
      await signIn();
    } finally {
      setSigningIn(false);
    }
  };

  const handleRedirectSignIn = async () => {
    clearAuthError();
    setSigningIn(true);
    try {
      await signInRedirect();
    } finally {
      setSigningIn(false);
    }
  };

  const handleSwitchAccount = async () => {
    clearAuthError();
    setSigningIn(true);
    try {
      // Do NOT await logOut() before signIn(): browsers block popups outside synchronous user click gesture.
      // googleProvider already sets prompt: 'select_account'.
      await signIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 md:px-6 pt-8 md:pt-14 pb-20 space-y-4">
      {!standalone && onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#56605A] hover:text-[#14533D] min-h-[36px] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>返回我的</span>
        </button>
      )}

      <div className="bg-white border border-[#E3E7E3] rounded-2xl p-7 md:p-9 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#EAF2EE] text-[#14533D] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" strokeWidth={1.8} />
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-[#171C19]">榴联企服 · 管理员登录</h1>
          <p className="text-sm text-[#56605A] leading-relaxed">
            独立管理后台入口，用于审核用户发布的信息、管理添加/删除固定数据以及管理普通用户与认证商户角色。
          </p>
        </div>

        <div className="border-t border-[#E3E7E3] pt-5 space-y-3 text-xs text-[#56605A]">
          <div className="flex items-start gap-2.5">
            <KeyRound className="w-4 h-4 text-[#14533D] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              授权管理员账号通过云端身份验证与数据库规则双重校验（仅授权邮箱{' '}
              <span className="font-mono text-[#171C19]">{ADMIN_EMAIL}</span> 或后台白名单账户可进入）。
            </p>
          </div>
        </div>

        {authError && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 text-xs text-red-700 leading-relaxed">
            {authError}
          </div>
        )}

        {!authReady ? (
          <div className="h-12 bg-[#F0F2F0] rounded-xl animate-pulse" />
        ) : !firebaseUser ? (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleAdminSignIn()}
              className="w-full min-h-[48px] px-5 py-3 text-sm font-semibold text-white bg-[#14533D] hover:bg-[#0F4230] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
            >
              {signingIn ? '正在验证登录...' : '使用管理员 Google 账号登录'}
            </button>
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleRedirectSignIn()}
              className="w-full min-h-[38px] text-xs font-medium text-[#56605A] hover:text-[#14533D] underline underline-offset-4 cursor-pointer disabled:opacity-60"
            >
              弹窗打不开？改用当前页面跳转登录
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-[#FAF3E6] border border-[#E6D1AC] rounded-xl p-4 space-y-1 text-xs">
              <p className="font-semibold text-[#8C4D14]">当前账号无管理员权限</p>
              <p className="text-[#56605A] font-mono break-all">
                已登录：{firebaseUser.email || firebaseUser.uid}
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSwitchAccount()}
                className="w-full min-h-[46px] px-5 py-2.5 text-sm font-semibold text-white bg-[#14533D] hover:bg-[#0F4230] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                {signingIn ? '正在切换账号...' : '切换管理员账号登录'}
              </button>

              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleRedirectSignIn()}
                className="w-full min-h-[36px] text-xs font-medium text-[#56605A] hover:text-[#14533D] underline underline-offset-4 cursor-pointer disabled:opacity-60"
              >
                弹窗打不开？改用当前页面跳转切换
              </button>

              <button
                type="button"
                onClick={() => void logOut()}
                className="w-full min-h-[42px] px-4 py-2 text-xs font-medium text-[#56605A] bg-[#F0F2F0] hover:bg-[#E3E7E3] rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>退出当前账号</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {standalone && (
        <p className="text-center text-[11px] text-[#78827C]">
          管理员独立访问地址：<span className="font-mono">/web/</span>
        </p>
      )}
    </div>
  );
}
