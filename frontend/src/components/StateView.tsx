export function LoadingState() {
  return (
    <div className="state-card">
      <span className="spinner" />
      Đang tải dữ liệu tour...
    </div>
  );
}
export function EmptyState({
  text = "Chưa có tour phù hợp.",
}: {
  text?: string;
}) {
  return <div className="state-card">{text}</div>;
}
export function ErrorState({ message }: { message: string }) {
  return <div className="state-card error-state">{message}</div>;
}
