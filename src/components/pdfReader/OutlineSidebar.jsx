import React, { useState } from 'react';
import { ChevronRight, ChevronDown, FileText } from 'lucide-react';

function OutlineNode({ item, depth, onNavigate, isLight }) {
  const [expanded, setExpanded] = useState(depth < 1);
  const hasChildren = Array.isArray(item.items) && item.items.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          paddingLeft: `${depth * 12 + 4}px`,
          paddingRight: '6px',
          paddingTop: '4px',
          paddingBottom: '4px',
          borderRadius: '6px'
        }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Collapse section' : 'Expand section'}
            style={{
              background: 'none',
              border: 'none',
              padding: '2px',
              cursor: 'pointer',
              color: isLight ? '#64748b' : '#94a3b8',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
        ) : (
          <span style={{ width: '17px', flexShrink: 0 }} />
        )}

        <button
          type="button"
          onClick={() => onNavigate(item)}
          title={item.title}
          style={{
            flex: 1,
            textAlign: 'left',
            background: 'none',
            border: 'none',
            padding: '3px 4px',
            cursor: 'pointer',
            fontSize: '0.79rem',
            fontWeight: 500,
            color: isLight ? '#1e293b' : '#e2e8f0',
            borderRadius: '4px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {item.title}
        </button>
      </div>

      {hasChildren && expanded && (
        <div>
          {item.items.map((child) => (
            <OutlineNode key={child.id} item={child} depth={depth + 1} onNavigate={onNavigate} isLight={isLight} />
          ))}
        </div>
      )}
    </div>
  );
}

const OutlineSidebar = React.memo(function OutlineSidebar({ outline, onNavigateItem, theme }) {
  const isLight = theme === 'light';

  if (!outline || outline.length === 0) {
    return (
      <div
        style={{
          padding: '24px 16px',
          textAlign: 'center',
          fontSize: '0.8rem',
          color: isLight ? '#64748b' : '#94a3b8'
        }}
      >
        <FileText size={24} style={{ margin: '0 auto 8px', opacity: 0.6 }} />
        <div>No document outline / table of contents found in this PDF.</div>
      </div>
    );
  }

  return (
    <div style={{ padding: '10px 8px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
      {outline.map((item) => (
        <OutlineNode key={item.id} item={item} depth={0} onNavigate={onNavigateItem} isLight={isLight} />
      ))}
    </div>
  );
});

export default OutlineSidebar;
