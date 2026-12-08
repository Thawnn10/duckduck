import * as THREE from 'three';
import { Language, NPCId } from '../types/game';
import { STRINGS } from '../i18n/strings';

interface LabelEntry {
  id: NPCId;
  anchorPos: THREE.Vector3;
  sprite: THREE.Sprite;
  iconSprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  iconTexture: THREE.CanvasTexture;
}

const SHOP_STYLES: Record<NPCId, { icon: string; bg: string; border: string }> = {
  boat_builder: { icon: '⛵', bg: '#7c3f16', border: '#fde047' },
  net_maker: { icon: '🥅', bg: '#0e5884', border: '#7dd3fc' },
  duck_trader: { icon: '🦆', bg: '#92400e', border: '#fbbf24' },
};

function createBillboardTexture(title: string, subtitle: string, icon: string, bg: string, border: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;

    const r = 34;
    ctx.beginPath();
    ctx.roundRect(12, 12, 488, 104, r);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff9eb';
    ctx.font = 'bold 34px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${icon} ${title}`, 256, 48);

    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 23px Nunito, sans-serif';
    ctx.fillText(subtitle, 256, 86);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createIconBadgeTexture(icon: string, bg: string, border: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '52px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, 64, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class FloatingLabelManager {
  public readonly group = new THREE.Group();
  private entries: LabelEntry[] = [];
  private currentLang: Language = 'vi';
  private lastMounts: Partial<Record<NPCId, { pos: THREE.Vector3 }>> = {};

  public bindForMap(
    mounts: Partial<Record<NPCId, { pos: THREE.Vector3 }>>,
    lang: Language,
  ): void {
    this.lastMounts = mounts;
    this.currentLang = lang;
    this.rebuild();
  }

  public setLanguage(lang: Language): void {
    if (this.currentLang === lang) return;
    this.currentLang = lang;
    this.rebuild();
  }

  private rebuild(): void {
    this.clear();
    const s = STRINGS[this.currentLang];
    const labelMap: Record<NPCId, { title: string; sub: string }> = {
      boat_builder: { title: s.shopBoatName, sub: s.npcBoatBuilderName },
      net_maker: { title: s.shopNetName, sub: s.npcNetMakerName },
      duck_trader: { title: s.shopDuckMarketName, sub: s.npcDuckTraderName },
    };

    (['boat_builder', 'net_maker', 'duck_trader'] as NPCId[]).forEach((id) => {
      const m = this.lastMounts[id];
      if (!m) return;
      const st = SHOP_STYLES[id];
      const tex = createBillboardTexture(labelMap[id].title, labelMap[id].sub, st.icon, st.bg, st.border);
      const iconTex = createIconBadgeTexture(st.icon, st.bg, st.border);

      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(m.pos.x, m.pos.y + 4.35, m.pos.z);
      sprite.scale.set(5.6, 1.4, 1);
      sprite.renderOrder = 22;

      const iconMat = new THREE.SpriteMaterial({ map: iconTex, transparent: true, depthTest: false, depthWrite: false });
      const iconSprite = new THREE.Sprite(iconMat);
      iconSprite.position.set(m.pos.x, m.pos.y + 4.8, m.pos.z);
      iconSprite.scale.set(1.85, 1.85, 1);
      iconSprite.renderOrder = 21;
      iconSprite.visible = false;

      this.group.add(sprite, iconSprite);
      this.entries.push({
        id,
        anchorPos: m.pos.clone(),
        sprite,
        iconSprite,
        texture: tex,
        iconTexture: iconTex,
      });
    });
  }

  public update(elapsed: number, boatPos: THREE.Vector3, reduceMotion = false): void {
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      const d = Math.hypot(boatPos.x - e.anchorPos.x, boatPos.z - e.anchorPos.z);
      const bob = reduceMotion ? 0 : Math.sin(elapsed * 1.8 + i) * 0.1;

      if (d <= 34) {
        e.sprite.visible = true;
        e.iconSprite.visible = false;
        e.sprite.position.y = e.anchorPos.y + 4.35 + bob;
        (e.sprite.material as THREE.SpriteMaterial).opacity = d > 28 ? Math.max(0.2, 1 - (d - 28) / 6) : 0.96;
      } else if (d <= 72) {
        e.sprite.visible = false;
        e.iconSprite.visible = true;
        e.iconSprite.position.y = e.anchorPos.y + 4.9 + bob;
        (e.iconSprite.material as THREE.SpriteMaterial).opacity = d > 62 ? Math.max(0.15, 1 - (d - 62) / 10) : 0.9;
      } else {
        e.sprite.visible = false;
        e.iconSprite.visible = false;
      }
    }
  }

  public clear(): void {
    for (const e of this.entries) {
      e.sprite.removeFromParent();
      e.iconSprite.removeFromParent();
      (e.sprite.material as THREE.SpriteMaterial).dispose();
      (e.iconSprite.material as THREE.SpriteMaterial).dispose();
      e.texture.dispose();
      e.iconTexture.dispose();
    }
    this.entries = [];
  }

  public dispose(): void {
    this.clear();
  }
}
