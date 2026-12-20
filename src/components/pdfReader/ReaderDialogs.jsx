import React, { useState } from 'react';
import { X, Lock, Info, Keyboard } from 'lucide-react';

function DialogShell({ title, icon: Icon, onClose, isLight, children }) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10040,
        background: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '480px',
          borderRadius: '16px',
          background: isLight ? '#ffffff' : '#0f172a',
          color: isLight ? '#0f172a' : '#f8fafc',
          border: isLight ? '1px solid #e2e8f0' : '1px solid rgba(148, 163, 184, 0.25)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: isLight ? '1px solid #e2e8f0' : '1px solid rgba(148, 163, 184, 0.16)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.96rem' }}>
            {Icon && <Icon size={17} color="#6366f1" />}
            <span>{title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            style={{
              background: 'none',
              border: 'none',
              color: isLight ? '#64748b' : '#94a3b8',
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <X size={18} />
          </button>
        </div>
        <div style={{ padding: '18px', maxHeight: '72vh', overflowY: 'auto' }}>{children}</div>
      </div>
    </div>
  );
}

export function DocumentPropertiesDialog({ propsData, onClose, isLight }) {
  const rows = [
    ['Title', propsData.title],
    ['Author', propsData.author],
    ['Subject', propsData.subject],
    ['Creator', propsData.creator],
    ['Producer', propsData.producer],
    ['Page Count', String(propsData.pageCount)],
    ['PDF Version', propsData.pdfVersion]
  ];
  return (
    <DialogShell title="Document Properties" icon={Info} onClose={onClose} isLight={isLight}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
        <tbody>
          {rows.map(([label, val]) => (
            <tr
              key={label}
              style={{ borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid rgba(148,163,184,0.12)' }}
            >
              <td style={{ padding: '8px 4px', fontWeight: 700, color: isLight ? '#64748b' : '#94a3b8', width: '36%' }}>
                {label}
              </td>
              <td style={{ padding: '8px 4px', wordBreak: 'break-word' }}>{val}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DialogShell>
  );
}

export function ShortcutsHelpDialog({ onClose, isLight }) {
  const shortcuts = [
    ['Arrow Up / PageUp', 'Previous page'],
    ['Arrow Down / PageDown', 'Next page'],
    ['Arrow Left / Arrow Right', 'Previous / Next page'],
    ['Escape', 'Close protected reader'],
    ['Print / Save / View Source', 'Disabled in protected mode']
  ];
  return (
    <DialogShell title="Keyboard Shortcuts" icon={Keyboard} onClose={onClose} isLight={isLight}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.83rem' }}>
        {shortcuts.map(([keyCombo, desc]) => (
          <div
            key={keyCombo}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              padding: '6px 0',
              borderBottom: isLight ? '1px solid #f1f5f9' : '1px solid rgba(148,163,184,0.12)'
            }}
          >
            <span
              style={{
                fontFamily: 'monospace',
                fontSize: '0.76rem',
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: '6px',
                background: isLight ? '#eef2ff' : 'rgba(99,102,241,0.2)',
                color: isLight ? '#4338ca' : '#c7d2fe'
              }}
            >
              {keyCombo}
            </span>
            <span style={{ color: isLight ? '#334155' : '#cbd5e1', textAlign: 'right' }}>{desc}</span>
          </div>
        ))}
      </div>
    </DialogShell>
  );
}

export function PasswordPromptDialog({ errorText, onSubmitPassword, onCancel, isLight }) {
  const [pwd, setPwd] = useState('');
  return (
    <DialogShell title="Password-Protected PDF" icon={Lock} onClose={onCancel} isLight={isLight}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pwd) onSubmitPassword(pwd);
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
      >
        <p style={{ margin: 0, fontSize: '0.85rem', color: isLight ? '#475569' : '#cbd5e1' }}>
          This curriculum PDF requires a password to decrypt and display.
        </p>
        {errorText && (
          <div style={{ fontSize: '0.8rem', color: '#ef4444', fontWeight: 600 }}>{errorText}</div>
        )}
        <input
          type="password"
          value={pwd}
          onChange={(e) => setPwd(e.target.value)}
          placeholder="Enter document password"
          autoFocus
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: '10px',
            border: isLight ? '1px solid #cbd5e1' : '1px solid rgba(148,163,184,0.35)',
            background: isLight ? '#f8fafc' : '#1e293b',
            color: isLight ? '#0f172a' : '#f8fafc',
            outline: 'none'
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button
            type="button"
            onClick={onCancel}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid rgba(148,163,184,0.3)',
              background: 'transparent',
              color: isLight ? '#475569' : '#cbd5e1',
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              color: '#ffffff',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Unlock PDF
          </button>
        </div>
      </form>
    </DialogShell>
  );
}
