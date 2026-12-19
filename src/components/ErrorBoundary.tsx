import {Component, type ErrorInfo, type ReactNode} from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('Bouquet UI error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex h-[100dvh] w-screen flex-col items-center justify-center bg-[#080205] px-6 text-center text-[#fff0f5]">
          <h1 className="font-[var(--font-display)] text-3xl font-semibold tracking-wide">
            The language of love
          </h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#e8b8cc]">
            Something interrupted the view on this device. Tap below to reload the bouquet.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 h-11 cursor-pointer rounded-full border border-[#ffaacd]/45 bg-[#ff5096]/20 px-6 text-xs font-medium tracking-wider uppercase text-[#fff0f5] transition-colors hover:bg-[#ff5096]/35"
          >
            Reload bouquet
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
