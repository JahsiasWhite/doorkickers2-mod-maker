import React, { useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import useThreeStage from './useThreeStage.js';
import KhmViewer from './KhmViewer.jsx';
import GlbConverter from './GlbConverter.jsx';

import './KHMConverter.css';

const TABS = [
  { id: 'view', label: 'View KHM' },
  { id: 'convert', label: 'Convert GLB → KHM' },
];

/**
 * KHM tools: a viewer for game models and a GLB to KHM converter. Both share
 * one 3D view; switching tabs clears the other tab's model. The open tab is
 * kept in the URL (?tab=convert) so it can be linked and survives a refresh.
 */
const KHMConverter = () => {
  const containerRef = useRef();
  const canvasRef = useRef();
  const stage = useThreeStage(containerRef, canvasRef);
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab'))
    ? params.get('tab')
    : 'view';

  return (
    <div ref={containerRef} className="khm-converter">
      <canvas ref={canvasRef} id="threeCanvas" />

      <div className="ui-container">
        <div className="tab-bar" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? 'active' : ''}
              onClick={() => setParams(t.id === 'view' ? {} : { tab: t.id })}
            >
              {t.label}
            </button>
          ))}
        </div>

        {stage && tab === 'view' && <KhmViewer key="view" stage={stage} />}
        {stage && tab === 'convert' && (
          <GlbConverter key="convert" stage={stage} />
        )}
      </div>
    </div>
  );
};

export default KHMConverter;
