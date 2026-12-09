import { Component, type ErrorInfo, type ReactNode } from "react";

export class AppErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("Fieldwork app error", error, info); }
  render() {
    if (this.state.error) return <main className="center-page"><div className="state-card error-state"><h1>Không thể tải trang</h1><p>{this.state.error.message}</p><button className="primary-button" onClick={() => window.location.reload()}>Tải lại</button></div></main>;
    return this.props.children;
  }
}
