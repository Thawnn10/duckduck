import React from 'react';
import { Language } from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import { SaveMergePreview } from '../../online/SaveSyncService';
import { GlossyButton } from '../components/SpriteButton';

interface SaveMergeModalProps {
  language: Language;
  preview: SaveMergePreview;
  onChoose: (choice: 'merge' | 'cloud') => void;
}

export const SaveMergeModal: React.FC<SaveMergeModalProps> = ({ language, preview, onChoose }) => {
  const s = STRINGS[language];

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 32, 54, 0.68)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 55,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(520px, 95vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'auto',
          padding: '16px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div className="lake-panel-header" style={{ padding: '7px 16px', fontSize: 16, textAlign: 'center' }}>
          {s.saveMergeTitle}
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#5c3317', textAlign: 'center' }}>
          {s.saveMergeDesc}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div className="lake-card" style={{ padding: 10 }}>
            <div style={{ fontWeight: 800, fontSize: 13, color: '#0369a1', marginBottom: 4 }}>{s.localProgressLabel}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>⭐ {s.bestLabel}: {preview.localSummary.highScore}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>🪙 {s.coinsLabel}: {preview.localSummary.coins}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>🗺️ Maps: {preview.localSummary.unlockedMaps}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>⛵ Gear: {preview.localSummary.unlockedGear}</div>
          </div>

          <div className="lake-card" style={{ padding: 10 }}>
            <div style={{ fontWeight: 800, fontSize: 13, color: '#15803d', marginBottom: 4 }}>{s.cloudProgressLabel}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>⭐ {s.bestLabel}: {preview.cloudSummary.highScore}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>🪙 {s.coinsLabel}: {preview.cloudSummary.coins}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>🗺️ Maps: {preview.cloudSummary.unlockedMaps}</div>
            <div style={{ fontSize: 12, fontWeight: 700 }}>⛵ Gear: {preview.cloudSummary.unlockedGear}</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <GlossyButton
            color="green"
            label={s.mergeAndSyncBtn}
            width="100%"
            height={44}
            fontSize={14}
            onClick={() => onChoose('merge')}
          />
          <GlossyButton
            color="blue"
            label={s.keepCloudBtn}
            width="100%"
            height={40}
            fontSize={13}
            onClick={() => onChoose('cloud')}
          />
        </div>
      </div>
    </div>
  );
};
