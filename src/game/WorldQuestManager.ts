import {
  DUCK_CATALOG,
  DuckSpeciesId,
  MapId,
  SaveData,
  WORLD_QUESTS,
  WorldQuestState,
} from '../types/game';
import { buildQuestCheckpointBuoy } from './models/IslandProps';

export interface ActiveQuestCheckpoint {
  x: number;
  z: number;
  radius: number;
  label: string;
  visited: boolean;
  rig: ReturnType<typeof buildQuestCheckpointBuoy>;
}

export class WorldQuestManager {
  public state: WorldQuestState = {
    mapId: 'green_valley',
    primary: 0,
    secondary: 0,
    completed: false,
    rewardClaimed: false,
  };
  private checkpoints: ActiveQuestCheckpoint[] = [];

  public loadMapQuest(
    mapId: MapId,
    saveData: SaveData,
    rawCheckpoints: { x: number; z: number; radius: number; label: string; rig: ReturnType<typeof buildQuestCheckpointBuoy> }[],
  ): void {
    const def = WORLD_QUESTS[mapId];
    const done = saveData.completedQuests.includes(mapId);
    const savedProg = saveData.questProgress[mapId];

    this.state = {
      mapId,
      primary: done ? def.targetPrimary : Math.min(def.targetPrimary, savedProg?.primary ?? 0),
      secondary: done
        ? def.targetSecondary ?? 0
        : Math.min(def.targetSecondary ?? 0, savedProg?.secondary ?? 0),
      completed: done,
      rewardClaimed: done,
    };

    this.checkpoints = rawCheckpoints.map((cp, idx) => {
      const visited = done || (def.kind === 'visit_checkpoints' || def.kind === 'explore_and_rare' || def.kind === 'wind_route' || def.kind === 'storm_master'
        ? (def.kind === 'storm_master' ? idx < this.state.secondary : idx < this.state.primary)
        : false);
      cp.rig.setVisited(visited);
      return { ...cp, visited };
    });
  }

  public getActiveCheckpoints(): ActiveQuestCheckpoint[] {
    return this.checkpoints;
  }

  public isGateUnlocked(saveData: SaveData): boolean {
    return (
      this.state.completed ||
      saveData.completedQuests.includes(this.state.mapId) ||
      saveData.unlockedGates.includes(this.state.mapId)
    );
  }

  private checkComplete(): boolean {
    const def = WORLD_QUESTS[this.state.mapId];
    const okPrimary = this.state.primary >= def.targetPrimary;
    const okSec = def.targetSecondary === undefined || this.state.secondary >= def.targetSecondary;
    if (okPrimary && okSec && !this.state.completed) {
      this.state.completed = true;
      return true;
    }
    return false;
  }

  public onDucksSold(soldCount: number): { progressChanged: boolean; questJustCompleted: boolean } {
    if (soldCount <= 0 || this.state.completed) {
      return { progressChanged: false, questJustCompleted: false };
    }
    const def = WORLD_QUESTS[this.state.mapId];
    if (def.kind !== 'sell_ducks') {
      return { progressChanged: false, questJustCompleted: false };
    }
    this.state.primary = Math.min(def.targetPrimary, this.state.primary + soldCount);
    const questJustCompleted = this.checkComplete();
    return { progressChanged: true, questJustCompleted };
  }

  public onDuckCaught(species: DuckSpeciesId): { progressChanged: boolean; questJustCompleted: boolean } {
    if (this.state.completed) return { progressChanged: false, questJustCompleted: false };
    const def = WORLD_QUESTS[this.state.mapId];
    const rarity = DUCK_CATALOG[species].rarity;
    let changed = false;

    if (def.kind === 'catch_ducks') {
      if (this.state.primary < def.targetPrimary) {
        this.state.primary += 1;
        changed = true;
      }
    } else if (def.kind === 'explore_and_rare' && def.targetSecondary) {
      if ((rarity === 'special' || rarity === 'rare') && this.state.secondary < def.targetSecondary) {
        this.state.secondary += 1;
        changed = true;
      }
    } else if (def.kind === 'storm_master') {
      if (this.state.primary < def.targetPrimary) {
        this.state.primary += 1;
        changed = true;
      }
    }

    if (!changed) return { progressChanged: false, questJustCompleted: false };
    const questJustCompleted = this.checkComplete();
    return { progressChanged: true, questJustCompleted };
  }

  public onBoatMove(
    x: number,
    z: number,
    onboardCount: number,
    elapsed: number,
  ): { checkpointHit: string | null; progressChanged: boolean; questJustCompleted: boolean } {
    let checkpointHit: string | null = null;
    let changed = false;
    const def = WORLD_QUESTS[this.state.mapId];

    if (def.kind === 'wind_route' && def.targetSecondary !== undefined && !this.state.completed) {
      const clampedOnboard = Math.min(def.targetSecondary, onboardCount);
      if (clampedOnboard !== this.state.secondary) {
        this.state.secondary = clampedOnboard;
        changed = true;
      }
    }

    for (let i = 0; i < this.checkpoints.length; i++) {
      const cp = this.checkpoints[i];
      if (!cp.visited) {
        cp.rig.ringMat.opacity = 0.65 + Math.sin(elapsed * 3.8 + i) * 0.25;
      }
      if (cp.visited || this.state.completed) continue;

      const d = Math.hypot(x - cp.x, z - cp.z);
      if (d <= cp.radius) {
        // Wind route requires carrying enough onboard ducks
        if (def.kind === 'wind_route' && def.targetSecondary && onboardCount < def.targetSecondary) {
          continue;
        }
        cp.visited = true;
        cp.rig.setVisited(true);
        checkpointHit = cp.label;
        changed = true;

        if (def.kind === 'storm_master' && def.targetSecondary) {
          this.state.secondary = Math.min(def.targetSecondary, this.state.secondary + 1);
        } else if (
          def.kind === 'visit_checkpoints' ||
          def.kind === 'explore_and_rare' ||
          def.kind === 'wind_route'
        ) {
          this.state.primary = Math.min(def.targetPrimary, this.state.primary + 1);
        }
      }
    }

    if (!changed) return { checkpointHit: null, progressChanged: false, questJustCompleted: false };
    const questJustCompleted = this.checkComplete();
    return { checkpointHit, progressChanged: true, questJustCompleted };
  }
}
