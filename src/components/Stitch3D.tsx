import React from 'react';
import '@google/model-viewer'; // registers <model-viewer> custom element

// Premium glass‑morphism card with subtle floating animation
const GlassCard: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="glass-card p-6 rounded-xl shadow-2xl backdrop-blur-md">
    {children}
  </div>
);

export const Stitch3D: React.FC = () => {
  // Placeholder 3D model – replace with your own GLB URL if desired
  const modelUrl = 'https://modelviewer.dev/shared-assets/models/Astronaut.glb';
  return (
    <section className="min-h-screen flex items-center justify-center bg-gradient-to-br from-charcoal to-gold-light p-8">
      <GlassCard>
        <h1 className="font-serif text-4xl md:text-5xl text-white mb-4 text-center">
          Exclusive 3D Experience
        </h1>
        <p className="text-white/80 text-center mb-6 max-w-md mx-auto">
          Explore our collection in immersive 3D. Powered by Google Stitch and Model Viewer.
        </p>
        <model-viewer
          src={modelUrl}
          ar
          auto-rotate
          camera-controls
          style={{ width: '100%', height: '500px', background: 'transparent' }}
        ></model-viewer>
        <div className="mt-6 flex justify-center">
          <a
            href="/products"
            className="inline-flex items-center gap-2 bg-gold text-charcoal font-bold px-8 py-3 rounded-lg hover:bg-gold-light transition-colors shadow-xl"
          >
            Shop the Collection
          </a>
        </div>
      </GlassCard>
    </section>
  );
};
