import React from 'react';

const CATEGORY_COLORS = {
  compliance: 'border-l-emerald-500',
  lending: 'border-l-blue-400',
  yield: 'border-l-amber-400',
  protocol: 'border-l-violet-400',
};

export default function WidgetWrapper({
  widgetId,
  component,
  title,
  category,
  isLocked,
  onRemove,
}) {
  const Component = component;
  const headerBaseClasses =
    'flex items-center justify-between px-3 py-1.5 border-b border-border';
  const headerClasses = `${headerBaseClasses} ${
    !isLocked ? 'widget-drag-handle cursor-grab active:cursor-grabbing' : ''
  }`;
  const accentClass = CATEGORY_COLORS[category] || 'border-l-accent';

  return (
    <div
      id={widgetId ?? undefined}
      className={`h-full flex flex-col bg-panel border border-border rounded panel-accent overflow-hidden border-l-2 ${accentClass} group`}
    >
      <div className={headerClasses}>
        <span className="text-sm font-medium text-primary tracking-tight truncate">
          {title}
        </span>
        {!isLocked && (
          <button
            type="button"
            onClick={onRemove}
            className="text-muted hover:text-danger text-xs ml-2 opacity-0 group-hover:opacity-100 transition-opacity"
            title="Remove widget"
          >
            ✕
          </button>
        )}
      </div>
      <div className="flex-1 overflow-auto">
        {Component ? <Component /> : null}
      </div>
    </div>
  );
}

