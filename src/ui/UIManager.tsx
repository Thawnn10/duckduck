import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  AvatarFrameId,
  BoatId,
  CosmeticId,
  FlagId,
  GameMode,
  GameSettings,
  Language,
  MapId,
  NetId,
  SeasonType,
  TimeOfDay,
  TrailId,
  WeatherType,
} from '../types/game';
import { GameEngine } from '../game/GameEngine';
import { GameSnapshot } from '../game/GameState';
import { ProgressionManager } from '../game/ProgressionManager';
import { STRINGS } from '../i18n/strings';
import { apiRequest } from '../online/apiClient';
import { OnlineSnapshot, OnlineStore } from '../online/OnlineStore';
import { FloatingPopups } from './components/FloatingPopups';
import { MultiplayerOverlay } from './components/MultiplayerOverlay';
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

const AuthModal = lazy(() => import('./screens/AuthModal').then((m) => ({ default: m.AuthModal })));
const SaveMergeModal = lazy(() => import('./screens/SaveMergeModal').then((m) => ({ default: m.SaveMergeModal })));
const ProfileModal = lazy(() => import('./screens/ProfileModal').then((m) => ({ default: m.ProfileModal })));
const FriendsModal = lazy(() => import('./screens/FriendsModal').then((m) => ({ default: m.FriendsModal })));
const LobbyModal = lazy(() => import('./screens/LobbyModal').then((m) => ({ default: m.LobbyModal })));
const AchievementsModal = lazy(() =>
  import('./screens/AchievementsModal').then((m) => ({ default: m.AchievementsModal })),
);
const DailyMissionsModal = lazy(() =>
  import('./screens/DailyMissionsModal').then((m) => ({ default: m.DailyMissionsModal })),
);
const MultiplayerResultModal = lazy(() =>
  import('./screens/MultiplayerResultModal').then((m) => ({ default: m.MultiplayerResultModal })),
);

type ModalType =
  | 'none'
  | 'worlds'
  | 'garage'
  | 'settings'
  | 'collection'
  | 'leaderboard'
  | 'guide'
  | 'auth'
  | 'profile'
  | 'friends'
  | 'lobby'
  | 'achievements'
  | 'dailies';

interface UIManagerProps {
  snapshot: GameSnapshot;
  engine: GameEngine | null;
  online: OnlineSnapshot;
  onlineStore: OnlineStore;
  onUpdateSave: (data: GameSnapshot['saveData']) => void;
}

export const UIManager: React.FC<UIManagerProps> = ({
  snapshot,
  engine,
  online,
  onlineStore,
  onUpdateSave,
}) => {
  const [modal, setModal] = useState<ModalType>('none');
  const [selectedMode, setSelectedMode] = useState<GameMode>(snapshot.mode);
  const [loading, setLoading] = useState(true);
  const { phase, hud, perf, lastResult, saveData, toasts, interactionModal, mpHud } = snapshot;
  const lang = saveData.settings.language;
  const vp = useResponsiveUI(saveData.settings.uiLayout);

  useEffect(() => {
    if (phase === 'playing' && modal === 'lobby') {
      setModal('none');
    }
  }, [phase, modal]);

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

  const handleBuyOrEquipTrail = (id: TrailId) => {
    clickSfx();
    const res = ProgressionManager.buyOrEquipTrail(saveData, id);
    if (res.ok) {
      onUpdateSave(res.updated);
      engine?.equipTrail(id);
    }
  };

  const handleBuyOrEquipFlag = (id: FlagId) => {
    clickSfx();
    const res = ProgressionManager.buyOrEquipFlag(saveData, id);
    if (res.ok) {
      onUpdateSave(res.updated);
      engine?.equipFlag(id);
    }
  };

  const handleBuyOrEquipFrame = (id: AvatarFrameId) => {
    clickSfx();
    const res = ProgressionManager.buyOrEquipFrame(saveData, id);
    if (res.ok) {
      onUpdateSave(res.updated);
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
    <div className={saveData.settings.reduceMotion ? 'ui-layer reduce-motion' : 'ui-layer'}>
      {loading && <LoadingScreen language={lang} onComplete={() => setLoading(false)} />}

      {phase === 'menu' &&
        (vp.deviceProfile === 'pc' ? (
          <MainMenu
            saveData={saveData}
            mode={selectedMode}
            online={online}
            onSelectMode={(m) => {
              clickSfx();
              setSelectedMode(m);
            }}
            onPlay={() => {
              setModal('none');
              engine?.startNewGame(selectedMode);
            }}
            onOpenLobby={() => {
              clickSfx();
              setModal('lobby');
            }}
            onOpenAuth={() => {
              clickSfx();
              setModal('auth');
            }}
            onOpenProfile={() => {
              clickSfx();
              setModal('profile');
            }}
            onOpenFriends={() => {
              clickSfx();
              setModal('friends');
            }}
            onOpenAchievements={() => {
              clickSfx();
              setModal('achievements');
            }}
            onOpenDailies={() => {
              clickSfx();
              setModal('dailies');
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
            online={online}
            viewport={vp}
            onSelectMode={(m) => {
              clickSfx();
              setSelectedMode(m);
            }}
            onPlay={() => {
              setModal('none');
              engine?.startNewGame(selectedMode);
            }}
            onOpenLobby={() => {
              clickSfx();
              setModal('lobby');
            }}
            onOpenAuth={() => {
              clickSfx();
              setModal('auth');
            }}
            onOpenProfile={() => {
              clickSfx();
              setModal('profile');
            }}
            onOpenFriends={() => {
              clickSfx();
              setModal('friends');
            }}
            onOpenAchievements={() => {
              clickSfx();
              setModal('achievements');
            }}
            onOpenDailies={() => {
              clickSfx();
              setModal('dailies');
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
            remotePlayers={mpHud?.remoteMinimap}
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
            remotePlayers={mpHud?.remoteMinimap}
            onPause={() => engine?.pauseGame()}
            onCatch={() => engine?.triggerCatch()}
            onDock={() => engine?.tryDockOrDeliver()}
            onCycleCamera={() => engine?.cycleCameraView()}
            onJoystickMove={(x, y) => engine?.setVirtualJoystick(x, y)}
          />
        ))}

      {(phase === 'playing' || phase === 'paused') && mpHud?.active && (
        <MultiplayerOverlay
          language={lang}
          compact={vp.isMobile}
          reduceFlash={saveData.settings.reduceFlash}
          mpHud={mpHud}
          online={online}
          store={onlineStore}
          onUseItem={() => engine?.useMultiplayerItem()}
          onSwitchBackupNet={() => engine?.switchToBackupNet()}
        />
      )}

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
          onBuyOrEquipTrail={handleBuyOrEquipTrail}
          onBuyOrEquipFlag={handleBuyOrEquipFlag}
          onBuyOrEquipFrame={handleBuyOrEquipFrame}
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
            if (mpHud?.active) {
              onlineStore.leaveRoom();
            }
            engine?.returnToMenu();
          }}
        />
      )}

      {phase === 'result' && online.matchResult ? (
        <Suspense fallback={null}>
          <MultiplayerResultModal
            language={lang}
            result={online.matchResult}
            isHost={online.roomMeta?.hostUserId === online.userId}
            onBackToLobby={() => {
              if (online.roomMeta?.hostUserId === online.userId) {
                onlineStore.getRoomClient()?.send({ type: 'return_to_lobby' });
              }
              engine?.returnToMenu();
              setModal('lobby');
            }}
            onBackToMenu={() => {
              onlineStore.leaveRoom();
              engine?.returnToMenu();
              setModal('none');
            }}
          />
        </Suspense>
      ) : (
        phase === 'result' &&
        lastResult && (
          <ResultMenu
            result={lastResult}
            totalCoins={saveData.coins}
            language={lang}
            uiLayout={saveData.settings.uiLayout}
            onPlayAgain={() => engine?.startNewGame(snapshot.mode)}
            onBackToMenu={() => engine?.returnToMenu()}
          />
        )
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
          onBuyOrEquipTrail={handleBuyOrEquipTrail}
          onBuyOrEquipFlag={handleBuyOrEquipFlag}
          onBuyOrEquipFrame={handleBuyOrEquipFrame}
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
          signedIn={Boolean(online.userId)}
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

      <Suspense fallback={null}>
        {online.pendingMerge && (
          <SaveMergeModal
            language={lang}
            preview={online.pendingMerge}
            onChoose={(choice) => void onlineStore.resolveSaveMerge(choice)}
          />
        )}

        {modal === 'auth' && (
          <AuthModal
            language={lang}
            onSuccess={() => {
              void onlineStore.loadSignedInData();
              setModal('none');
            }}
            onClose={() => {
              clickSfx();
              setModal('none');
            }}
          />
        )}

        {modal === 'profile' && (
          <ProfileModal
            language={lang}
            saveData={saveData}
            profile={online.profile}
            configured={online.configured}
            onUpdateLocalSave={onUpdateSave}
            onRefreshProfile={() => onlineStore.refreshProfile()}
            onSignOut={async () => {
              await onlineStore.signOut();
              setModal('none');
            }}
            onOpenAuth={() => {
              clickSfx();
              setModal('auth');
            }}
            onClose={() => {
              clickSfx();
              setModal('none');
            }}
          />
        )}

        {modal === 'friends' && (
          <FriendsModal
            language={lang}
            signedIn={Boolean(online.userId)}
            friends={online.friends}
            incoming={online.incomingRequests}
            outgoing={online.outgoingRequests}
            blocked={online.blockedUsers}
            roomInvites={online.roomInvites}
            activeRoomCode={online.roomMeta?.roomCode ?? null}
            activeRoomMode={online.roomMeta?.mode ?? null}
            activeRoomMapId={online.roomMeta?.mapId ?? null}
            onRefresh={async () => {
              await onlineStore.refreshFriends();
              await onlineStore.refreshInvites();
            }}
            onAcceptRoomInvite={async (invite) => {
              await apiRequest(`/api/invites/${encodeURIComponent(invite.id)}/respond`, {
                method: 'POST',
                body: JSON.stringify({ action: 'accept' }),
              });
              await onlineStore.joinRoom(invite.room_code);
              setModal('lobby');
            }}
            onOpenAuth={() => {
              clickSfx();
              setModal('auth');
            }}
            onClose={() => {
              clickSfx();
              setModal('none');
            }}
          />
        )}

        {modal === 'lobby' && (
          <LobbyModal
            language={lang}
            saveData={saveData}
            online={online}
            store={onlineStore}
            onOpenAuth={() => {
              clickSfx();
              setModal('auth');
            }}
            onOpenFriends={() => {
              clickSfx();
              setModal('friends');
            }}
            onClose={() => {
              clickSfx();
              setModal('none');
            }}
          />
        )}

        {modal === 'achievements' && (
          <AchievementsModal
            saveData={saveData}
            onlineAchievements={online.achievements}
            signedIn={Boolean(online.userId)}
            onRefreshAchievements={() => onlineStore.refreshAchievements()}
            onClose={() => {
              clickSfx();
              setModal('none');
            }}
          />
        )}

        {modal === 'dailies' && (
          <DailyMissionsModal
            language={lang}
            signedIn={Boolean(online.userId)}
            missions={online.dailies}
            resetUtcIso={online.dailiesResetUtc}
            streak={online.dailyStreak}
            onRefresh={() => onlineStore.refreshDailies()}
            onStartLocalDaily={() => {
              setModal('none');
              engine?.startNewGame('daily_challenge');
            }}
            onOpenAuth={() => {
              clickSfx();
              setModal('auth');
            }}
            onClose={() => {
              clickSfx();
              setModal('none');
            }}
          />
        )}
      </Suspense>
    </div>
  );
};
