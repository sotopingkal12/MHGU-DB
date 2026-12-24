import React from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error('[MHGU Desk ErrorBoundary]', error);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    const reload = () => window.location.reload();
    try {
      const keepTheme = localStorage.getItem('mhgu_guild_theme');
      const keepLang = localStorage.getItem('mhgu_guild_lang');
      localStorage.clear();
      if (keepTheme) localStorage.setItem('mhgu_guild_theme', keepTheme);
      if (keepLang) localStorage.setItem('mhgu_guild_lang', keepLang);
    } catch {
      // ignore
    }
    try {
      const tasks: Promise<unknown>[] = [];
      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
        tasks.push(
          navigator.serviceWorker
            .getRegistrations()
            .then((regs) => Promise.all(regs.map((r) => r.unregister()))),
        );
      }
      if ('caches' in window && window.caches.keys) {
        tasks.push(
          window.caches.keys().then((keys) => Promise.all(keys.map((k) => window.caches.delete(k)))),
        );
      }
      Promise.allSettled(tasks).then(reload);
    } catch {
      reload();
    }
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        className="desk-grid-bg min-h-screen w-full flex items-center justify-center p-4"
        role="alert"
      >
        <div className="platinum-window w-full max-w-[440px]">
          <div className="platinum-titlebar h-[28px] px-2 flex items-center justify-center select-none">
            <span className="px-2 bg-[var(--surface)] text-[12px] font-bold text-[var(--text)]">
              MHGU Desk — Error
            </span>
          </div>
          <div className="p-5 space-y-4">
            <p className="text-sm font-semibold text-[var(--text)]">
              Terjadi kesalahan saat memuat aplikasi.
            </p>
            <div className="panel-well p-2.5 font-mono text-[11px] break-words text-[var(--bad)] max-h-36 overflow-auto">
              {this.state.error.message || String(this.state.error)}
            </div>
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="keycap-btn h-9 px-3 text-xs"
              >
                Reset Data & Muat Ulang
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="keycap-accent h-9 px-4 text-xs"
              >
                Muat Ulang
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
