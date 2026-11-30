import React from 'react';
import { Clock, MapPin, Sparkles } from 'lucide-react';
import { ActiveEmergentEvent } from '../engine/EmergentEventsEngine';

interface EmergentEventBannerProps {
  event: ActiveEmergentEvent | null;
  activeRoomId: string;
  onJumpToRoom?: (roomId: string) => void;
  onCompleteEvent: (event: ActiveEmergentEvent) => void;
}

export const EmergentEventBanner: React.FC<EmergentEventBannerProps> = ({
  event,
  activeRoomId,
  onJumpToRoom,
  onCompleteEvent,
}) => {
  if (!event) return null;

  const isInTargetRoom =
    activeRoomId === event.targetRoomId ||
    (event.targetRoomId === 'campus_dorm' && activeRoomId.startsWith('infil_')) ||
    (event.targetRoomId === 'campus_park' && activeRoomId === 'infil_rina_room');

  return (
    <div className="mx-2 sm:mx-6 my-1.5 rounded-xl border border-amber-500/45 bg-amber-950/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-amber-100">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-amber-200 truncate">{event.title}</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums text-rose-300 shrink-0">
              <Clock className="w-3 h-3" /> {event.remainingSec}d
            </span>
          </div>
          <p className="text-[11px] text-amber-100/80 truncate">{event.description}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {!isInTargetRoom && onJumpToRoom && (
          <button
            type="button"
            onClick={() => onJumpToRoom(event.targetRoomId)}
            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-amber-400/50 bg-slate-900/80 text-[11px] font-semibold text-amber-200 hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Ke {event.targetRoomLabel}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onCompleteEvent(event)}
          className="min-h-[36px] px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold whitespace-nowrap shrink-0"
        >
          {event.actionLabel}
        </button>
      </div>
    </div>
  );
};
