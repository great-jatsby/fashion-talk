import React from 'react';

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Top-level fault-tolerance guard: ensures unexpected browser storage corruption,
 * third-party extension DOM mutations, or malformed shared state NEVER causes a white screen.
 */
export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected view error',
    };
  }

  handleReturnHome = () => {
    this.setState({ hasError: false, message: '' });
    window.location.assign('/');
  };

  handleResetLocalState = () => {
    try {
      const keepSession = localStorage.getItem('fashion-talk:session-token:v1');
      localStorage.clear();
      if (keepSession) {
        localStorage.setItem('fashion-talk:session-token:v1', keepSession);
      }
    } catch {
      // ignore
    }
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F2F1ED] text-[#18181A] p-6">
        <div className="max-w-md w-full rounded-3xl bg-white p-8 shadow-lg space-y-4 text-center">
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#7E7A72]">
            FASHION TALK · SAFE RECOVERY
          </p>
          <h1 className="text-xl font-semibold">We refreshed this studio view for you.</h1>
          <p className="text-xs text-[#55534E] leading-relaxed">
            A link or cached draft couldn’t be rendered ({this.state.message.slice(0, 90)}). Your
            account and published pieces are completely safe.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
            <button
              type="button"
              onClick={this.handleReturnHome}
              className="px-5 py-2.5 rounded-full bg-[#222225] text-white text-xs font-medium cursor-pointer"
            >
              Return to Explore
            </button>
            <button
              type="button"
              onClick={this.handleResetLocalState}
              className="px-5 py-2.5 rounded-full bg-[#E6E4DE] text-[#18181A] text-xs font-medium cursor-pointer"
            >
              Clear Draft Cache & Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
