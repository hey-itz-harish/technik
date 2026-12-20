import React from 'react';
import SecurePdfViewer from './SecurePdfViewer';

/**
 * Compatibility wrapper preserving any legacy SecurePdfReaderModal imports
 * while routing all document viewing through the hardened SecurePdfViewer.
 */
export default function SecurePdfReaderModal({ material = null, viewerInfo = {}, onClose }) {
  if (!material?.id) return null;
  const resolvedLabel =
    [viewerInfo?.schoolCode, viewerInfo?.email, viewerInfo?.schoolName].filter(Boolean).join(' • ') ||
    'Authorized Viewer';
  const subtitle = [material.class_name, material.subject_name].filter(Boolean).join(' • ');

  return (
    <SecurePdfViewer
      documentId={material.id}
      viewerLabel={resolvedLabel}
      title={material.title}
      subtitle={subtitle}
      forAdmin={viewerInfo?.schoolCode === 'TECHNIK-ADMIN'}
      onClose={onClose}
    />
  );
}
