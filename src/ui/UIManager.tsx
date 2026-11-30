import React, { useState } from 'react';
import {
  BoatId,
  CosmeticId,
  GameMode,
  GameSettings,
  Language,
  MapId,
  NetId,
  SeasonType,
  TimeOfDay,
  WeatherType,
} from '../types/game';
import { GameEngine } from '../game/GameEngine';
import { GameSnapshot } from '../game/GameState';
import { ProgressionManager } from '../game/ProgressionManager';
import { STRINGS } from '../i18n/strings';
import { FloatingPopups } from './components/FloatingPopups';
import { CollectionModal } from './screens/CollectionModal';
import { DockReturnModal } from './screens/DockReturnModal';
import { DuckMarketModal } from './screens/DuckMarketModal';
import { GameHUD } from './screens/GameHUD';
import { GarageModal } from './screens/GarageModal';
import { GuideModal } from './screens/GuideModal';
import { LeaderboardModal } from './screens/LeaderboardModal';
import { LoadingScreen } from './screens/LoadingScreen';
import { MainMenu } from './screens/MainMenu';
import { MobileGameHUD } from './screens/MobileGameHUD';
import { MobileMainMenu } from './screens/MobileMainMenu';
import { NPCDialogueModal } from './screens/NPCDialogueModal';
import { PauseMenu } from './screens/PauseMenu';
import { ResultMenu } from './screens/ResultMenu';
import { SettingsModal } from './screens/SettingsModal';
import { WorldSelectionModal } from './screens/WorldSelectionModal';
import { useResponsiveUI } from './ResponsiveUIManager';

type ModalType =
  | 'none'
  | 'worlds'
  | 'garage'
  | 'settings'
  | 'collection'
  | 'leaderboard'
  | 'guide';

interface UIManagerProps {
  snapshot: GameSnapshot;
  engine: GameEngine | null;
  onUpdateSave: (data: GameSnapshot['saveData']) => void;
}

export const UIManager: React.FC<UIManagerProps> = ({ snapshot, engine, onUpdateSave }) => {
  const [modal, setModal] = useState<ModalType>('none');
  const [selectedMode, setSelectedMode] = useState<GameMode>(snapshot.mode);
  const [loading, setLoading] = useState(true);
  const { phase, hud, perf, lastResult, saveData, toasts, interactionModal } = snapshot;
  const lang = saveData.settings.language;
  const vp = useResponsiveUI(saveData.settings.uiLayout);

  const clickSfx = () => engine?.playUiSound();

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    engine?.applySettings(patch);
  };

  const handleBuyOrEquipBoat = (id: BoatId) => {
    clickSfx();
    const res = ProgressionManager.buyOrEquipBoat(saveData, id);
    if (res.ok) {
      onUpdateSave(res.updated);
      engine?.equipBoat(id, res.updated.boatUpgrades[id] ?? 1);
    }
  };

  const handleUpgradeBoat = (id: BoatId) => {
    clickSfx();
    const res = ProgressionManager.upgradeBoat(saveData, id);
    if (res.ok) {
      onUpdateSave(res.updated);
      if (res.updated.equippedBoat === id) {
        engine?.equipBoat(id, res.updated.boatUpgrades[id] ?? 1);
      }
    }
  };

  const handleBuyOrEquipNet = (id: NetId) => {
    clickSfx();
    const res = ProgressionManager.buyOrEquipNet(saveData, id);
    if (res.ok) {
      onUpdateSave(res.updated);
      engine?.equipNet(id);
    }
  };

  const handleBuyOrToggleCosmetic = (id: CosmeticId) => {
    clickSfx();
    const res = ProgressionManager.buyOrToggleCosmetic(saveData, id);
    if (res.ok) {
      onUpdateSave(res.updated);
      engine?.syncCosmetics(res.updated.enabledCosmetics);
    }
  };

  const handleUnlockMap = (mapId: MapId) => {
    clickSfx();
    const res = ProgressionManager.unlockMapWithCoins(saveData, mapId);
    if (res.ok) {
      onUpdateSave(res.updated);
      engine?.selectEnvironment(
        mapId,
        res.updated.selectedWeather,
        res.updated.selectedTime,
        res.updated.selectedSeason,
      );
    }
  };

  return (
    <div className="ui-layer">
      {loading && <LoadingScreen language={lang} onComplete={() => setLoading(false)} />}

      {phase === 'menu' &&
        (vp.deviceProfile === 'pc' ? (
          <MainMenu
            saveData={saveData}
            mode={selectedMode}
            onSelectMode={(m) => {
              clickSfx();
              setSelectedMode(m);
            }}
            onPlay={() => {
              setModal('none');
              engine?.startNewGame(selectedMode);
            }}
            onOpenWorlds={() => {
              clickSfx();
              setModal('worlds');
            }}
            onOpenGarage={() => {
              clickSfx();
              setModal('garage');
            }}
            onOpenSettings={() => {
              clickSfx();
              setModal('settings');
            }}
            onOpenCollection={() => {
              clickSfx();
              setModal('collection');
            }}
            onOpenLeaderboard={() => {
              clickSfx();
              setModal('leaderboard');
            }}
            onOpenGuide={() => {
              clickSfx();
              setModal('guide');
            }}
            onToggleLanguage={(nextLang: Language) => {
              clickSfx();
              handleUpdateSettings({ language: nextLang });
            }}
            onToggleSound={() => {
              handleUpdateSettings({ sfxMuted: !saveData.settings.sfxMuted });
            }}
            onToggleMusic={() => {
              handleUpdateSettings({ musicMuted: !saveData.settings.musicMuted });
            }}
          />
        ) : (
          <MobileMainMenu
            saveData={saveData}
            mode={selectedMode}
            viewport={vp}
            onSelectMode={(m) => {
              clickSfx();
              setSelectedMode(m);
            }}
            onPlay={() => {
              setModal('none');
              engine?.startNewGame(selectedMode);
            }}
            onOpenWorlds={() => {
              clickSfx();
              setModal('worlds');
            }}
            onOpenGarage={() => {
              clickSfx();
              setModal('garage');
            }}
            onOpenSettings={() => {
              clickSfx();
              setModal('settings');
            }}
            onOpenCollection={() => {
              clickSfx();
              setModal('collection');
            }}
            onOpenLeaderboard={() => {
              clickSfx();
              setModal('leaderboard');
            }}
            onOpenGuide={() => {
              clickSfx();
              setModal('guide');
            }}
            onToggleLanguage={(nextLang: Language) => {
              clickSfx();
              handleUpdateSettings({ language: nextLang });
            }}
            onToggleSound={() => {
              handleUpdateSettings({ sfxMuted: !saveData.settings.sfxMuted });
            }}
            onToggleMusic={() => {
              handleUpdateSettings({ musicMuted: !saveData.settings.musicMuted });
            }}
          />
        ))}

      {(phase === 'playing' || phase === 'paused') &&
        (vp.deviceProfile === 'pc' ? (
          <GameHUD
            hud={hud}
            perf={perf}
            showFps={saveData.settings.showFpsCounter}
            language={lang}
            showJoystickOnDesktop={saveData.settings.showJoystickOnDesktop}
            onPause={() => engine?.pauseGame()}
            onCatch={() => engine?.triggerCatch()}
            onDock={() => engine?.tryDockOrDeliver()}
            onCycleCamera={() => engine?.cycleCameraView()}
            onJoystickMove={(x, y) => engine?.setVirtualJoystick(x, y)}
          />
        ) : (
          <MobileGameHUD
            hud={hud}
            perf={perf}
            showFps={saveData.settings.showFpsCounter}
            language={lang}
            viewport={vp}
            onPause={() => engine?.pauseGame()}
            onCatch={() => engine?.triggerCatch()}
            onDock={() => engine?.tryDockOrDeliver()}
            onCycleCamera={() => engine?.cycleCameraView()}
            onJoystickMove={(x, y) => engine?.setVirtualJoystick(x, y)}
          />
        ))}

      <FloatingPopups toasts={toasts} isMobile={vp.isMobile} />

      {hud.transitionBanner && hud.transitionBanner.active && (
        <div
          className="anim-pop-in"
          style={{
            position: 'absolute',
            top: vp.isMobile ? 54 : 74,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: vp.isMobile ? '6px 16px' : '8px 24px',
            borderRadius: 16,
            background: 'rgba(14, 52, 84, 0.88)',
            border: '2px solid #fde047',
            color: '#ffffff',
            textAlign: 'center',
            pointerEvents: 'none',
            zIndex: 48,
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
          }}
        >
          <div style={{ fontFamily: 'var(--font-display)', fontSize: vp.isMobile ? 15 : 19, fontWeight: 700, color: '#fef08a' }}>
            {hud.transitionBanner.title}
          </div>
          <div style={{ fontSize: vp.isMobile ? 11 : 12.5, fontWeight: 700, color: '#e0f2fe' }}>
            {hud.transitionBanner.subtitle}
          </div>
        </div>
      )}

      {phase === 'playing' && interactionModal?.type === 'npc' && (
        <NPCDialogueModal
          npcId={interactionModal.npcId}
          saveData={saveData}
          currentMapId={hud.mapId}
          onOpenShop={(tab) => engine?.openShopModal(tab)}
          onOpenDuckMarket={() => engine?.openDuckMarket()}
          onClose={() => engine?.closeInteractionModal()}
        />
      )}

      {phase === 'playing' && interactionModal?.type === 'duck_market' && (
        <DuckMarketModal
          saveData={saveData}
          currentMapId={hud.mapId}
          onSellDucks={(sel) => engine?.sellDucks(sel) ?? 0}
          onClose={() => engine?.closeInteractionModal()}
        />
      )}

      {phase === 'playing' && interactionModal?.type === 'shop' && (
        <GarageModal
          saveData={saveData}
          initialTab={interactionModal.tab}
          shopTitle={interactionModal.tab === 'boats' ? STRINGS[lang].shopBoatName : STRINGS[lang].shopNetName}
          onBuyOrEquipBoat={handleBuyOrEquipBoat}
          onUpgradeBoat={handleUpgradeBoat}
          onBuyOrEquipNet={handleBuyOrEquipNet}
          onBuyOrToggleCosmetic={handleBuyOrToggleCosmetic}
          onClose={() => engine?.closeInteractionModal()}
        />
      )}

      {phase === 'playing' && interactionModal?.type === 'dock_confirm' && (
        <DockReturnModal
          saveData={saveData}
          onConfirmReturnToMenu={() => engine?.confirmDockReturnToMenu()}
          onKeepExploring={() => engine?.closeInteractionModal()}
        />
      )}

      {phase === 'paused' && modal === 'none' && (
        <PauseMenu
          language={lang}
          uiLayout={saveData.settings.uiLayout}
          onResume={() => engine?.resumeGame()}
          onRestart={() => engine?.startNewGame(snapshot.mode)}
          onOpenSettings={() => {
            clickSfx();
            setModal('settings');
          }}
          onBackToMenu={() => {
            setModal('none');
            engine?.returnToMenu();
          }}
        />
      )}

      {phase === 'result' && lastResult && (
        <ResultMenu
          result={lastResult}
          totalCoins={saveData.coins}
          language={lang}
          uiLayout={saveData.settings.uiLayout}
          onPlayAgain={() => engine?.startNewGame(snapshot.mode)}
          onBackToMenu={() => engine?.returnToMenu()}
        />
      )}

      {modal === 'worlds' && (
        <WorldSelectionModal
          saveData={saveData}
          mode={selectedMode}
          onSelectEnvironment={(mId: MapId, w: WeatherType, t: TimeOfDay, sn: SeasonType) => {
            clickSfx();
            engine?.selectEnvironment(mId, w, t, sn);
          }}
          onSelectMode={(m: GameMode) => {
            clickSfx();
            setSelectedMode(m);
          }}
          onUnlockMap={handleUnlockMap}
          onPlayNow={() => {
            setModal('none');
            engine?.startNewGame(selectedMode);
          }}
          onClose={() => {
            clickSfx();
            setModal('none');
          }}
        />
      )}

      {modal === 'garage' && (
        <GarageModal
          saveData={saveData}
          onBuyOrEquipBoat={handleBuyOrEquipBoat}
          onUpgradeBoat={handleUpgradeBoat}
          onBuyOrEquipNet={handleBuyOrEquipNet}
          onBuyOrToggleCosmetic={handleBuyOrToggleCosmetic}
          onClose={() => {
            clickSfx();
            setModal('none');
          }}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          settings={saveData.settings}
          onUpdate={handleUpdateSettings}
          onClose={() => {
            clickSfx();
            setModal('none');
          }}
        />
      )}

      {modal === 'collection' && (
        <CollectionModal
          saveData={saveData}
          onClose={() => {
            clickSfx();
            setModal('none');
          }}
        />
      )}

      {modal === 'leaderboard' && (
        <LeaderboardModal
          saveData={saveData}
          onClose={() => {
            clickSfx();
            setModal('none');
          }}
        />
      )}

      {modal === 'guide' && (
        <GuideModal
          language={lang}
          uiLayout={saveData.settings.uiLayout}
          onClose={() => {
            clickSfx();
            setModal('none');
          }}
        />
      )}
    </div>
  );
};
