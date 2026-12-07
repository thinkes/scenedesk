// The page facts of a film when a check runs on its own (the runner gathers them once for all checks).
import { withFilmPage } from '../engine/render/open.mjs';
import { collectFacts } from './facts.mjs';

export const pageFactsFor = (film) => withFilmPage(film.dir, (page) => collectFacts(page));
