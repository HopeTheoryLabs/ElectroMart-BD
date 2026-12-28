import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ElectroMartBD UI error boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F2F2EF] dark:bg-[#0A0B0D] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#111317] border border-[#D5D7D2] dark:border-[#252932] rounded-[2px] p-8 space-y-4">
            <div className="text-xs font-mono text-[#C93E0E] dark:text-[#FF6428]">
              Application recovery
            </div>
            <h1 className="text-xl font-bold text-[#101214] dark:text-[#F3F4F6]">
              The storefront view encountered an issue
            </h1>
            <p className="text-sm text-[#5A6068] dark:text-[#9198A4] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-5 rounded-[2px] bg-[#101214] dark:bg-[#F3F4F6] text-white dark:text-[#101214] text-xs font-semibold hover:bg-[#F2541B] dark:hover:bg-[#FF6428] dark:hover:text-[#101214] transition-colors"
            >
              Reload application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
