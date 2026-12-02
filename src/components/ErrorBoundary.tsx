import React from 'react';
import { AlertTriangle, Copy, FolderOpen, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Fontastic UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-background p-6 text-foreground">
        <div className="max-w-md rounded-xl border bg-card p-6 shadow-lg space-y-4">
          <div className="flex items-center gap-3 text-destructive">
            <AlertTriangle className="h-6 w-6 shrink-0" />
            <h1 className="text-lg font-semibold">Something went wrong</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Fontastic ran into an unexpected interface error. Your font files are completely safe
            and untouched.
          </p>
          {this.state.error && (
            <pre className="max-h-32 overflow-auto rounded-md bg-muted p-3 text-xs font-mono text-foreground">
              {this.state.error.message}
            </pre>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload App
            </button>
            <button
              onClick={() => void window.electronAPI?.app.copyDiagnostics()}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-accent"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Diagnostics
            </button>
            <button
              onClick={() => void window.electronAPI?.app.openLogsFolder()}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-accent"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Open Logs
            </button>
          </div>
        </div>
      </div>
    );
  }
}
