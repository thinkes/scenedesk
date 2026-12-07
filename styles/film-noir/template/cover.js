import { filmNoir } from '/@scenedesk/styles/film-noir/engine/index.js';

const settings = await (await fetch('/@settings')).json();

export default {
  style: filmNoir(),
  draw(kit) {
    kit.shadowRoom({ windowSide: 'left' });
    kit.silhouette({ key: 'cv-d', kind: 'detective', x: kit.size.w * 0.32, y: kit.size.h * 0.86, h: kit.size.h * 0.5 });
    kit.dossier({
      key: 'cv-ds',
      header: 'CASE FILE',
      lines: [settings.title ?? 'Film Noir', 'SILVER-GELATIN STUDY'],
      stamp: 'CONFIDENTIAL',
    });
  },
};
