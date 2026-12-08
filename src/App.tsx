import React, { useEffect, useMemo, useRef, useState } from 'react';
import BackgroundMusic from './game/BackgroundMusic';
import { GameEngine } from './game/GameEngine';
import { GameSnapshot, GameStateStore } from './game/GameState';
import { OnlineSnapshot, OnlineStore } from './online/OnlineStore';
import { MAP_CATALOG } from './types/game';
import { UIManager } from './ui/UIManager';

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement>(null);
  const storeRef = useRef<GameStateStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = new GameStateStore();
  }
  const onlineStoreRef = useRef<OnlineStore | null>(null);
  if (!onlineStoreRef.current) {
    onlineStoreRef.current = new OnlineStore(
      () => storeRef.current!.getSaveData(),
      (next) => storeRef.current!.setSaveData(next),
    );
  }

  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => storeRef.current!.getSnapshot());
  const [online, setOnline] = useState<OnlineSnapshot>(() => onlineStoreRef.current!.getSnapshot());
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const lastEnteredMatchIdRef = useRef<string | null>(null);

  useEffect(() => {
    const store = storeRef.current!;
    const onlineStore = onlineStoreRef.current!;
    const unsubscribe = store.subscribe(setSnapshot);
    const unsubOnline = onlineStore.subscribe(setOnline);
    const host = hostRef.current;
    if (!host) {
      return () => {
        unsubscribe();
        unsubOnline();
      };
    }

    const gameEngine = new GameEngine(host, store);
    setEngine(gameEngine);

    return () => {
      unsubscribe();
      unsubOnline();
      onlineStore.dispose();
      gameEngine.dispose();
      setEngine(null);
    };
  }, []);

  useEffect(() => {
    if (!online.activeMatch) {
      lastEnteredMatchIdRef.current = null;
      return;
    }
    const client = onlineStoreRef.current?.getRoomClient();
    if (!engine || !client || !online.userId) return;
    if (lastEnteredMatchIdRef.current === online.activeMatch.matchId) return;
    lastEnteredMatchIdRef.current = online.activeMatch.matchId;
    engine.enterMultiplayerMatch(online.activeMatch, client, online.userId);
  }, [engine, online.activeMatch, online.userId]);

  useEffect(() => {
    engine?.setVoiceSpeakingIds(online.voiceSpeakingUsers);
  }, [engine, online.voiceSpeakingUsers]);

  const musicUrl = useMemo(() => {
    const trackSetting = snapshot.saveData.settings.musicTrack;
    const track =
      trackSetting === 'auto'
        ? MAP_CATALOG.find((m) => m.id === snapshot.saveData.selectedMap)?.defaultMusic ?? 'meadow_morning'
        : trackSetting;
    return `/assets/audio/${track}.mp3`;
  }, [snapshot.saveData.settings.musicTrack, snapshot.saveData.selectedMap]);

  return (
    <>
      <div ref={hostRef} className="game-canvas-host" />
      <BackgroundMusic
        url={musicUrl}
        isPlaying={true}
        isMuted={snapshot.saveData.settings.musicMuted}
        volume={snapshot.saveData.settings.musicVolume}
      />
      <UIManager
        snapshot={snapshot}
        engine={engine}
        online={online}
        onlineStore={onlineStoreRef.current!}
        onUpdateSave={(next) => storeRef.current?.setSaveData(next)}
      />
    </>
  );
};

export default App;
