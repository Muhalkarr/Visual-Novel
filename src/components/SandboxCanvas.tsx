import React from 'react';
import { CapturedReplaySession, ReplayChoiceEntry } from '../types/replaySession';
import {
  DEFAULT_SAVE_SCHEMA,
  DEFAULT_WORLD_SCHEMA,
  SaveDaoSchema,
  WorldQuestSchema,
} from '../types/studioGameSchema';
import { triggerVnClickSfx, triggerVnHoverSfx } from '../utils/retroUiSfx';
import { FullStealthGame } from './FullStealthGame';

interface SandboxCanvasProps {
  onOpenCodeGenerator: (componentId: string) => void;
  onSaveReplaySession?: (session: CapturedReplaySession) => void;
  onLogReplayChoice?: (entry: ReplayChoiceEntry) => void;
  onOpenReplayDebugger?: () => void;
  worldSchema?: WorldQuestSchema;
  saveSchema?: SaveDaoSchema;
  onSyncWorldAffinity?: (
    affectionMap: Record<string, number>,
    opts?: { forceSave?: boolean }
  ) => void;
  onOpenStudioSchemas?: () => void;
  studioModeEnabled?: boolean;
  studioUnlockAll?: boolean;
}

export const SandboxCanvas: React.FC<SandboxCanvasProps> = ({
  onOpenCodeGenerator,
  onSaveReplaySession,
  onLogReplayChoice,
  onOpenReplayDebugger,
  worldSchema = DEFAULT_WORLD_SCHEMA,
  saveSchema = DEFAULT_SAVE_SCHEMA,
  onSyncWorldAffinity,
  onOpenStudioSchemas,
  studioModeEnabled = false,
  studioUnlockAll = false,
}) => {
  return (
    <div
      onPointerOverCapture={(e) => triggerVnHoverSfx(e.target)}
      onClickCapture={(e) => triggerVnClickSfx(e.target)}
    >
      <FullStealthGame
        worldSchema={worldSchema}
        saveSchema={saveSchema}
        studioModeEnabled={studioModeEnabled}
        studioUnlockAll={studioUnlockAll}
        onOpenStudioWorld={onOpenStudioSchemas}
        onOpenStudioSave={onOpenStudioSchemas}
        onOpenCodeGenerator={onOpenCodeGenerator}
        onSaveReplaySession={onSaveReplaySession}
        onLogReplayChoice={onLogReplayChoice}
        onSyncWorldAffinity={onSyncWorldAffinity}
        onOpenReplayDebugger={onOpenReplayDebugger}
      />
    </div>
  );
};
