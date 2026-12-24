export function Placeholder({ title }: { title: string }) {
  return (
    <div className="wrap" style={{ paddingTop: 60 }}>
      <h1>Route Select</h1>
      <p className="muted">{title} — coming soon.</p>
    </div>
  );
}
