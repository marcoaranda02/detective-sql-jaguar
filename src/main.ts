import './ui/styles.css';
import { CHAPTER_1_LEVELS } from './game/levels/chapter1';
import { AppShell } from './ui/AppShell';

async function bootstrap(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) return;
  const shell = new AppShell(root, CHAPTER_1_LEVELS);
  await shell.mount();
}

void bootstrap();
