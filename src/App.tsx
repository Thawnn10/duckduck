import React, { useEffect, useMemo, useRef, useState } from 'react';
import BackgroundMusic from './game/BackgroundMusic';
import { GameEngine } from './game/GameEngine';
import { GameSnapshot, GameStateStore } from './game/GameState';
import { MAP_CATALOG } from './types/game';
import { UIManager } from './ui/UIManager';

export const App: React.FC = () => {
  const hostRef = useRef<HTMLDivElement>(null);
  const storeRef = useRef<GameStateStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = new GameStateStore();
  }

  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => storeRef.current!.getSnapshot());
  const [engine, setEngine] = useState<GameEngine | null>(null);

  useEffect(() => {
    const store = storeRef.current!;
    const unsubscribe = store.subscribe(setSnapshot);
    const host = hostRef.current;
    if (!host) return () => unsubscribe();

    const gameEngine = new GameEngine(host, store);
    setEngine(gameEngine);

    return () => {
      unsubscribe();
      gameEngine.dispose();
      setEngine(null);
    };
  }, []);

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
        onUpdateSave={(next) => storeRef.current?.setSaveData(next)}
      />
    </>
  );
};

export default App;
