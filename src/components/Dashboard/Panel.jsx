export default function Panel({ title, children, className = '', headerRight }) {
  return (
    <div
      className={`bg-panel border border-border rounded panel-accent ${className}`.trim()}
    >
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <h2 className="text-sm font-medium text-accent font-sans">{title}</h2>
        {headerRight && <div>{headerRight}</div>}
      </div>
      <div className="px-4 pb-4 pt-0">
        {children}
      </div>
    </div>
  );
}
