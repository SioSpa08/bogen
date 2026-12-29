import plex from '../../node_modules/@fontsource/ibm-plex-sans/LICENSE?raw';
import katex from '../../node_modules/katex/LICENSE?raw';
import freehand from '../../node_modules/perfect-freehand/LICENSE?raw';
import planck from '../../node_modules/planck/LICENSE.txt?raw';
import workbox from '../../node_modules/workbox-window/LICENSE?raw';
import phosphor from '../icons/LICENSE?raw';

/** Alles Fremde, das in der App steckt, mit dem vollständigen Text aus dem jeweiligen Paket. */
export const LIZENZEN: Array<{ name: string; art: string; text: string }> = [
  { name: 'IBM Plex Sans', art: 'SIL Open Font License 1.1', text: plex },
  { name: 'KaTeX', art: 'MIT', text: katex },
  { name: 'Planck.js', art: 'MIT', text: planck },
  { name: 'perfect-freehand', art: 'MIT', text: freehand },
  { name: 'Phosphor Icons', art: 'MIT', text: phosphor },
  { name: 'Workbox', art: 'MIT', text: workbox },
  {
    name: 'Hershey Fonts',
    art: 'frei mit Nennung',
    text: 'The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U. S. National Bureau of Standards.\n\nThe format of the Font data in this distribution was originally created by James Hurt, Cognition, Inc., 900 Technology Park Drive, Billerica, MA 01821.',
  },
];
