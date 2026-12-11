import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage =
        'Une erreur inattendue est survenue lors de la synchronisation avec la base de données.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          if (parsed.error.toLowerCase().includes('permission')) {
            friendlyMessage =
              'Accès refusé par les règles de sécurité de la base de données. Vérifiez votre compte connecté.';
          } else {
            friendlyMessage = parsed.error;
          }
        }
      } catch {
        // Keep friendly fallback
      }

      return (
        <div className="min-h-screen bg-[#07555b] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-blue-300/30 rounded-xl p-6 space-y-4 shadow-2xl">
            <p className="text-xs font-mono font-semibold text-red-700">
              Incident de synchronisation
            </p>
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Impossible d’afficher cette vue
            </h1>
            <p className="text-sm text-slate-600">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="px-4 py-2.5 min-h-[40px] text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-lg transition-colors cursor-pointer"
            >
              Réessayer
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
