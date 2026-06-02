/**
 * Global type augmentations for Sanskriti Boutique.
 *
 * Declares custom HTML elements so TypeScript / JSX does not raise
 * TS2339 "Property does not exist on type JSX.IntrinsicElements".
 */

import 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      /**
       * @google/model-viewer custom element.
       * Full attribute reference: https://modelviewer.dev/docs/index.html
       */
      'model-viewer': React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement> & {
          src?: string;
          alt?: string;
          ar?: boolean | '';
          'auto-rotate'?: boolean | '';
          'camera-controls'?: boolean | '';
          'shadow-intensity'?: string | number;
          exposure?: string | number;
          'environment-image'?: string;
          poster?: string;
          loading?: 'auto' | 'lazy' | 'eager';
          reveal?: 'auto' | 'interaction' | 'manual';
        },
        HTMLElement
      >;
    }
  }
}
