import React, { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
  size?: number;
  floatingZone?: boolean;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onChange,
  size = 122,
  floatingZone = false,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const activePointerId = useRef<number | null>(null);
  const maxRadius = Math.round(size * 0.35);
  const knobSize = Math.round(size * 0.42);

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius && dist > 0) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    onChange(dx / maxRadius, dy / maxRadius);
  };

  const reset = () => {
    activePointerId.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      style={{
        padding: floatingZone ? 14 : 0,
        margin: floatingZone ? -14 : 0,
        touchAction: 'none',
      }}
      onPointerDown={(e) => {
        if (activePointerId.current !== null) return;
        e.stopPropagation();
        activePointerId.current = e.pointerId;
        setActive(true);
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerId.current === e.pointerId) reset();
      }}
      onPointerCancel={(e) => {
        if (activePointerId.current === e.pointerId) reset();
      }}
    >
      <div
        ref={baseRef}
        className="ui-interactive"
        aria-label="Virtual Joystick"
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          background: active
            ? 'radial-gradient(circle, rgba(255,255,255,0.3) 0%, rgba(14,82,126,0.46) 100%)'
            : 'radial-gradient(circle, rgba(255,255,255,0.22) 0%, rgba(16,62,92,0.34) 100%)',
          border: active ? '3px solid #fde047' : '3px solid rgba(255,255,255,0.72)',
          boxShadow: active
            ? '0 0 0 4px rgba(253, 224, 71, 0.25), 0 8px 22px rgba(10, 35, 60, 0.36), inset 0 0 16px rgba(255,255,255,0.25)'
            : '0 6px 18px rgba(10, 35, 60, 0.28), inset 0 0 14px rgba(255,255,255,0.18)',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          touchAction: 'none',
          transition: 'border-color 0.14s ease, box-shadow 0.14s ease',
        }}
      >
        <span style={{ position: 'absolute', top: 8, width: 7, height: 7, borderRadius: '50%', background: 'rgba(255,255,255,0.62)' }} />
        <span style={{ position: 'absolute', bottom: 8, width: 7, height: 7, borderRadius: '50%', background: 'rgba(255,255,255,0.62)' }} />
        <span style={{ position: 'absolute', left: 8, width: 7, height: 7, borderRadius: '50%', background: 'rgba(255,255,255,0.62)' }} />
        <span style={{ position: 'absolute', right: 8, width: 7, height: 7, borderRadius: '50%', background: 'rgba(255,255,255,0.62)' }} />

        <div
          style={{
            width: knobSize,
            height: knobSize,
            borderRadius: '50%',
            background: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #c9e8fb 75%, #84c5ec 100%)',
            border: '3px solid rgba(255,255,255,0.92)',
            boxShadow: '0 4px 10px rgba(8, 36, 62, 0.35)',
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            transition: active ? 'none' : 'transform 0.14s ease-out',
            pointerEvents: 'none',
          }}
        />
      </div>
    </div>
  );
};
