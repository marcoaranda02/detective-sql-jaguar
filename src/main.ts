import './ui/styles.css';
import { CHAPTER_1_LEVELS } from './game/levels/chapter1';
import { CHAPTER_2_LEVELS } from './game/levels/chapter2';
import { CHAPTER_3_LEVELS } from './game/levels/chapter3';
import { CHAPTER_4_LEVELS } from './game/levels/chapter4';
import { CHAPTER_5_LEVELS } from './game/levels/chapter5';
import { CHAPTER_6_LEVELS } from './game/levels/chapter6';
import { BRIDGE_LEVELS, LEVEL_ZERO } from './game/levels/zeroAndBridges';
import { NoirAudio } from './scene/audio';
import { NoirOfficeScene } from './scene/NoirOfficeScene';
import { AppShell } from './ui/AppShell';

async function bootstrap(): Promise<void> {
  const root = document.getElementById('app');
  const sceneHost = document.getElementById('scene-canvas-host');
  if (!root || !sceneHost) return;

  let scene3d: NoirOfficeScene | null = null;
  let audio: NoirAudio | null = null;

  // Ordered campaign: Level 0 -> Chapter 1 interleaved with P1–P5 -> Chapters 2..6
  const allLevels = [
    LEVEL_ZERO,
    ...CHAPTER_1_LEVELS,
    ...BRIDGE_LEVELS,
    ...CHAPTER_2_LEVELS,
    ...CHAPTER_3_LEVELS,
    ...CHAPTER_4_LEVELS,
    ...CHAPTER_5_LEVELS,
    ...CHAPTER_6_LEVELS,
  ].sort((a, b) => a.order - b.order);

  const shell = new AppShell(root, allLevels, {
    onLevelChanged: (level) => {
      scene3d?.highlightRoom(level.evidence.roomId);
    },
    onEvidenceUnlocked: (_level, totalCompleted) => {
      scene3d?.setEvidenceCount(totalCompleted);
      audio?.playSuccessChime();
    },
    onFocusCamera: (focus) => {
      scene3d?.focusCamera(focus);
    },
    onPrintRequested: () => {
      audio?.playPrinterSound();
      scene3d?.triggerPrintPaper();
    },
    onPrintCollected: () => {
      scene3d?.clearPrintedPaper();
    },
    onMuteChanged: (muted) => {
      audio?.setMuted(muted);
    },
    onTrackChanged: (track) => {
      audio?.setTrack(track);
    },
    onVolumeChanged: (volume) => {
      audio?.setVolume(volume);
    },
    onReducedMotionChanged: (reduced) => {
      scene3d?.setReducedMotion(reduced);
    },
  });

  await shell.mount();

  const progress = shell.getProgress();
  audio = new NoirAudio(progress.muted, progress.musicTrack, progress.musicVolume);
  window.addEventListener(
    'pointerdown',
    () => {
      audio?.startRainOnGesture();
    },
    { once: true },
  );

  scene3d = new NoirOfficeScene(
    sceneHost,
    {
      onInteract: (target) => {
        if (target === 'computer') {
          shell.setOfficeView(false);
        } else if (target === 'notebook') {
          shell.toggleNotebook(true);
        } else if (target === 'postit') {
          shell.revealNextHint();
        } else if (target === 'folder') {
          shell.openCaseFolder();
        } else if (target === 'printer') {
          shell.openPrinterTray();
        } else if (target === 'briefcase') {
          shell.openBriefcase();
        } else if (target === 'window') {
          shell.setWindowView(true);
        } else if (target === 'corkboard') {
          shell.openTablero();
        } else if (target === 'cabinet') {
          shell.openArchivero();
        } else if (target === 'museum') {
          shell.setMuseumDioramaView(true);
        } else if (target === 'schema') {
          shell.setSchemaDioramaView(true);
        } else if (target === 'encyclopedia') {
          shell.openEncyclopedia();
        } else if (target === 'radio') {
          shell.openSettings();
        } else if (target === 'mastery') {
          shell.openMastery();
        } else if (target === 'about') {
          shell.openAcerca();
        }
      },
      onHoverLabel: (label) => {
        shell.setHoverTip(label);
      },
      onKeyTyped: () => {
        audio?.playKeyClick();
      },
      onThunder: () => {
        audio?.playThunder();
      },
      onMonitorRect: (rect) => {
        shell.syncMonitorScreenRect(rect);
      },
    },
    progress.reducedMotion,
  );

  scene3d.init();
  shell.setOfficeView(true);
  scene3d.setEvidenceCount(progress.completedLevels.length);
  scene3d.highlightRoom(shell.getCurrentLevel().evidence.roomId);
}

void bootstrap();
