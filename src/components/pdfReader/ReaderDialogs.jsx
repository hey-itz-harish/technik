import React, { useState } from 'react';
import { X, Lock, Info, Keyboard } from 'lucide-react';

/**
 * ============================================================================
 * Function      : DialogShell
 * Module / Part : Modal Dialog Container (ReaderDialogs)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx -> ReaderDialogs)
 * Description   : Reusable modal backdrop and dialog frame shared across PDF reader
 *                 dialogs, handling backdrop click dismissal and theme-aware styling.
 * Parameters    : {object} props - Component props
 *                 {string} props.title - Header title displayed in the dialog top bar
 *                 {React.ComponentType} [props.icon] - Optional Lucide icon component shown beside title
 *                 {Function} props.onClose - Callback invoked on backdrop click or close button press
 *                 {boolean} props.isLight - Whether light theme styles should be applied
 *                 {React.ReactNode} props.children - Dialog body content
 * Returns       : {JSX.Element} Fixed-position modal overlay and ARIA dialog container
 * Conditions    :
 *   - Condition 1: Stops click propagation on inner dialog box so content clicks do not trigger onClose
 *   - Condition 2: Renders Icon element only when props.icon is provided
 *   - Condition 3: Applies light or dark palette tokens based on isLight flag
 * Side Effects  : None (invokes onClose callback on user dismissal)
 * ============================================================================
 */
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

/**
 * ============================================================================
 * Function      : DocumentPropertiesDialog
 * Module / Part : Metadata Properties Dialog (ReaderDialogs)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx)
 * Description   : Displays sanitized PDF metadata fields (title, author, subject, creator,
 *                 producer, page count, and PDF version) in a two-column properties table.
 * Parameters    : {object} props - Component props
 *                 {object} props.propsData - Document metadata object built by buildDocumentProps
 *                 {Function} props.onClose - Callback invoked when the user closes the dialog
 *                 {boolean} props.isLight - Whether light theme colors are active
 * Returns       : {JSX.Element} DialogShell containing a metadata key-value table
 * Conditions    :
 *   - Condition 1: Converts numeric propsData.pageCount to string for consistent table cell rendering
 *   - Condition 2: Iterates all seven predefined metadata rows with row key bound to label
 *   - Condition 3: Switches border and label colors according to isLight
 * Side Effects  : None
 * ============================================================================
 */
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

/**
 * ============================================================================
 * Function      : ShortcutsHelpDialog
 * Module / Part : Keyboard Shortcuts Help Dialog (ReaderDialogs)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx)
 * Description   : Presents a reference list of allowed keyboard navigation keys and
 *                 restricted actions disabled inside the protected PDF reader mode.
 * Parameters    : {object} props - Component props
 *                 {Function} props.onClose - Callback invoked to dismiss the shortcuts dialog
 *                 {boolean} props.isLight - Whether light theme colors are active
 * Returns       : {JSX.Element} DialogShell listing keyboard shortcut badges and descriptions
 * Conditions    :
 *   - Condition 1: Maps static shortcuts array of [keyCombo, desc] tuples into styled rows
 *   - Condition 2: Highlights disabled export/inspection shortcuts in protected mode description
 *   - Condition 3: Applies theme-appropriate badge and text contrast based on isLight
 * Side Effects  : None
 * ============================================================================
 */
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

/**
 * ============================================================================
 * Function      : PasswordPromptDialog
 * Module / Part : PDF Password Entry Dialog (ReaderDialogs)
 * Used In Pages : /schools, /admin, /technik-portal (SecurePdfViewer.jsx)
 * Description   : Renders a password input form when a curriculum PDF requires decryption,
 *                 displaying validation error feedback and submit/cancel controls.
 * Parameters    : {object} props - Component props
 *                 {string} [props.errorText] - Optional error message shown when password attempt fails
 *                 {Function} props.onSubmitPassword - Callback receiving the entered password string
 *                 {Function} props.onCancel - Callback invoked when the user cancels unlocking
 *                 {boolean} props.isLight - Whether light theme colors are active
 * Returns       : {JSX.Element} DialogShell wrapping the controlled password unlock form
 * Conditions    :
 *   - Condition 1: Prevents default form submission and calls onSubmitPassword only when pwd is non-empty
 *   - Condition 2: Renders error alert text only when errorText is truthy
 *   - Condition 3: Keeps local pwd input state synchronized via controlled onChange handler
 * Side Effects  : Auto-focuses password input on mount and updates local React pwd state
 * ============================================================================
 */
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
