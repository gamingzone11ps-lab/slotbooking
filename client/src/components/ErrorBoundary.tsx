import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#0b0d12] flex items-center justify-center px-4">
          <Card className="w-full max-w-md text-center space-y-4 p-6">
            <h1 className="text-lg font-bold text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-zinc-400">
              Please reload the page to continue your booking.
            </p>
            <Button
              fullWidth
              onClick={() => window.location.reload()}
            >
              Reload Page
            </Button>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
