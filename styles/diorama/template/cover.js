import { diorama } from '/@scenedesk/styles/diorama/engine/index.js';

const settings = await (await fetch('/@settings')).json();

export default {
  style: diorama(),
  draw(kit) {
    kit.stage({ wall: 'blush' });
    kit.chapterCard({ key: 'cv-cc', number: 'CHAPTER I', title: settings.title ?? 'Symmetry Diorama', subtitle: 'A MINIATURE STORY' });
  },
};
