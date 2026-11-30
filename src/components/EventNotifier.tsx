import React, { useEffect, useState } from 'react';
import { Clock, MapPin, Maximize2, Minimize2, Sparkles } from 'lucide-react';
import { ActiveEmergentEvent } from '../engine/EmergentEventsEngine';

export interface EventNotifierProps {
  event: ActiveEmergentEvent | null;
  activeRoomId: string;
  onJumpToRoom?: (roomId: string) => void;
  onCompleteEvent: (event: ActiveEmergentEvent) => void;
}

export const EventNotifier: React.FC<EventNotifierProps> = ({
  event,
  activeRoomId,
  onJumpToRoom,
  onCompleteEvent,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

  // Expand cleanly whenever a new event spawns
  useEffect(() => {
    if (!event?.id) return;
    setIsCollapsed(false);
  }, [event?.id]);

  // Auto-collapse into a compact corner chip after 5 seconds when idle
  useEffect(() => {
    if (!event || isCollapsed || isHovering) return;
    const timer = window.setTimeout(() => {
      setIsCollapsed(true);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [event, isCollapsed, isHovering]);

  if (!event) return null;

  const isInTargetRoom =
    activeRoomId === event.targetRoomId ||
    (event.targetRoomId === 'campus_dorm' && activeRoomId.startsWith('infil_')) ||
    (event.targetRoomId === 'campus_park' && activeRoomId === 'infil_rina_room');

  if (isCollapsed) {
    return (
      <div className="fixed bottom-[72px] right-3 sm:right-5 z-40">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          aria-label={`Buka detail event ${event.title}`}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-500/60 bg-[#101420]/95 backdrop-blur-md text-amber-100 shadow-2xl hover:border-amber-400 transition-transform duration-150 active:scale-95 inline-flex items-center gap-2 text-xs font-mono"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="font-bold text-amber-200 max-w-[120px] truncate">
            {event.title}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums text-rose-300 shrink-0">
            <Clock className="w-3 h-3" />
            {event.remainingSec}d
          </span>
          <Maximize2 className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        </button>
      </div>
    );
  }

  return (
    <aside
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      className="fixed bottom-[72px] right-3 sm:right-5 z-40 w-[min(92vw,330px)] rounded-2xl border border-amber-500/55 bg-[#101420]/96 backdrop-blur-md p-3 shadow-2xl space-y-2.5 text-xs font-mono text-amber-100 transition-all duration-150"
      aria-label="Notifikasi Event Kampus"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                Event Kampus
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums text-rose-300">
                <Clock className="w-3 h-3" />
                {event.remainingSec}d
              </span>
            </div>
            <h4 className="font-bold text-white text-xs leading-snug truncate mt-0.5">
              {event.title}
            </h4>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsCollapsed(true)}
          aria-label="Ciutkan kartu event"
          title="Ciutkan"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900/80 text-slate-300 hover:text-white shrink-0"
        >
          <Minimize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-[11px] text-slate-300 leading-relaxed font-['DM_Sans']">
        {event.description}
      </p>

      <div className="flex items-center gap-2 pt-0.5">
        {!isInTargetRoom && onJumpToRoom && (
          <button
            type="button"
            onClick={() => onJumpToRoom(event.targetRoomId)}
            className="min-h-[44px] flex-1 px-2.5 py-2 rounded-xl border border-amber-400/50 bg-slate-900/90 text-[11px] font-semibold text-amber-200 hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{event.targetRoomLabel}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onCompleteEvent(event)}
          className="min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold whitespace-nowrap"
        >
          {event.actionLabel}
        </button>
      </div>
    </aside>
  );
};
