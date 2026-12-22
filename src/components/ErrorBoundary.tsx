import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let displayMessage = '页面加载遇到异常，请刷新页面重试。';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error?.includes('Quota exceeded')) {
        displayMessage = '数据库今日配额已达上限，请明日再试。';
      } else if (parsed.error?.includes('Missing or insufficient permissions')) {
        displayMessage = '当前操作权限不足，请确认账号角色或重新登录。';
      }
    } catch {
      // Keep default Chinese message
    }
    return { hasError: true, message: displayMessage };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application error boundary caught:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F8F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E3E7E3] rounded-2xl p-8 text-center">
            <h1 className="text-lg font-semibold text-[#171C19] mb-2">系统提示</h1>
            <p className="text-sm text-[#56605A] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#14533D] rounded-lg hover:bg-[#0F4230] transition-colors cursor-pointer"
            >
              重新加载页面
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
