import React from 'react';
import SecurePdfViewer from './SecurePdfViewer';

/**
 * ============================================================================
 * Function      : SecurePdfReaderModal
 * Module / Part : Compatibility Modal Wrapper (SecurePdfReaderModal)
 * Used In Pages : /schools (SchoolStudyMaterials.jsx), /admin, /technik-portal (AdminStudyMaterialsManager.jsx) (legacy wrapper for SecurePdfViewer.jsx)
 * Description   : Compatibility wrapper preserving any legacy SecurePdfReaderModal imports
 *                 while routing all document viewing through the hardened SecurePdfViewer.
 * Parameters    : {object} props - Component props
 *                 {object|null} [props.material=null] - Study material record containing id, title, class_name, and subject_name
 *                 {object} [props.viewerInfo={}] - Viewer identity metadata (schoolCode, email, schoolName)
 *                 {Function} props.onClose - Callback invoked when the viewer modal closes
 * Returns       : {JSX.Element|null} Rendered SecurePdfViewer element or null when material.id is absent
 * Conditions    :
 *   - Condition 1: Returns null immediately if material?.id is falsy
 *   - Condition 2: Builds resolvedLabel from non-empty viewerInfo fields or falls back to 'Authorized Viewer'
 *   - Condition 3: Enables forAdmin mode strictly when viewerInfo?.schoolCode === 'TECHNIK-ADMIN'
 * Side Effects  : None (delegates document streaming and deterrence listeners to SecurePdfViewer)
 * ============================================================================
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
