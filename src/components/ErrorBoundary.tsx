import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'Terjadi kendala saat memuat data cloud. Silakan coba muat ulang halaman.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) readable = parsed.error;
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0D12] text-[#F4F5F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-[#222938] bg-[#121720] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-[#F87171] shrink-0 mt-0.5" />
              <div>
                <h1 className="text-base font-semibold text-[#F4F5F7]">
                  Koneksi atau Tampilan Mengalami Kendala
                </h1>
                <p className="mt-1.5 text-sm text-[#9CA3AF] leading-relaxed">
                  {this.state.message}
                </p>
              </div>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E59A3C] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#f0a94d] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
