import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Scissors, Sparkles, Ruler, AlertCircle, ShoppingBag, ArrowRight, ArrowLeft, Upload, CheckCircle, RotateCw, ZoomIn, ZoomOut, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface StitchStudioProps {
  addToCart: (product: {
    id: number;
    name: string;
    category: string;
    description: string;
    price: number;
    stock: number;
    image_url: string;
  }) => void;
}

// 3D Point Interface
interface Point3D {
  x: number;
  y: number;
  z: number;
}

const OUTFIT_TYPES = [
  { id: 'blouse', name: 'Saree Blouse', basePrice: 1199, desc: 'Tailored blouse with custom neck, sleeves, and lining.' },
  { id: 'suit', name: 'Salwar Kameez / Suit', basePrice: 1499, desc: 'Complete set styling including kameez (top) and salwar/palazzo.' },
  { id: 'lehenga', name: 'Lehenga Choli', basePrice: 1999, desc: 'Full custom choli (blouse) and lehenga skirt stitching with support canvas.' }
];

const FRONT_NECKLINES = [
  { id: 'round', name: 'Classic Round', cost: 0, depth: 6.5 },
  { id: 'vneck', name: 'V-Neck', cost: 0, depth: 8.0 },
  { id: 'sweetheart', name: 'Sweetheart', cost: 150, depth: 7.5 },
  { id: 'boat', name: 'Boat Neck', cost: 100, depth: 4.5 },
  { id: 'collar', name: 'High Collar / Mandarin', cost: 250, depth: 3.5 }
];

const SLEEVE_STYLES = [
  { id: 'sleeveless', name: 'Sleeveless', length: 0, cost: 0 },
  { id: 'short', name: 'Short Sleeves', length: 15, cost: 0 },
  { id: 'elbow', name: 'Elbow Length', length: 30, cost: 100 },
  { id: 'full', name: 'Full Sleeves', length: 65, cost: 200 },
  { id: 'puff', name: 'Puff Sleeves', length: 22, cost: 250 }
];

const FIT_TIERS = [
  { id: 'standard', name: 'Standard Tailoring', price: 0, desc: 'Regular machine stitching with standard lining.' },
  { id: 'premium', name: 'Boutique Premium Fitting', price: 499, desc: 'Designer tailoring including chest cups/padding, double interlocking, and canvas reinforcement.' },
  { id: 'express', name: 'Express 48hr Dispatch', price: 999, desc: 'Prioritized tailoring by senior masters, dispatched within 48 hours.' }
];

const ACCENTS = [
  { id: 'tassels', name: 'Latkan & Designer Tassels (Back Dori)', price: 199 },
  { id: 'piping', name: 'Contrast Piping Accents', price: 149 },
  { id: 'embroidery', name: 'Handwork Gota Patti Border', price: 599 },
  { id: 'lining', name: 'Designer Cotton Silk Inner Lining', price: 299 }
];

export const StitchStudio: React.FC<StitchStudioProps> = ({ addToCart }) => {
  const navigate = useNavigate();
  const { token } = useAuth();

  const [step, setStep] = useState(1);
  const [outfit, setOutfit] = useState('blouse');
  const [frontNeck, setFrontNeck] = useState('round');
  const [sleeves, setSleeves] = useState('short');
  const [fit, setFit] = useState('standard');
  const [selectedAccents, setSelectedAccents] = useState<string[]>([]);

  // Sizing & Measurements
  const [height, setHeight] = useState('160');
  const [weight, setWeight] = useState('60');
  const [measurements, setMeasurements] = useState({
    bust: 36,
    underbust: 30,
    waist: 28,
    hips: 38,
    shoulder: 14.5,
    frontNeckDepth: 6.5,
    backNeckDepth: 8,
    sleeveLength: 5,
    outfitLength: 15
  });

  // Image upload for AI measurement
  const [uploadingImage, setUploadingImage] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState(false);

  // 3D Canvas Refs & States
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rotationY, setRotationY] = useState(0.5); // Y-axis rotation in radians
  const [rotationX, setRotationX] = useState(0.1); // X-axis rotation in radians
  const [zoom, setZoom] = useState(1.8);
  const [isSolid, setIsSolid] = useState(false); // Wireframe vs Solid Fill
  const isDragging = useRef(false);
  const previousMousePosition = useRef({ x: 0, y: 0 });

  // Refs for 3D render engine closure variables to prevent recreation of requestAnimationFrame loop
  const rotationYRef = useRef(0.5);
  const rotationXRef = useRef(0.1);
  const zoomRef = useRef(1.8);
  const isSolidRef = useRef(false);
  const outfitRef = useRef(outfit);
  const frontNeckRef = useRef(frontNeck);
  const sleevesRef = useRef(sleeves);
  const fitRef = useRef(fit);
  const selectedAccentsRef = useRef(selectedAccents);

  // Sync state values with refs
  useEffect(() => { rotationYRef.current = rotationY; }, [rotationY]);
  useEffect(() => { rotationXRef.current = rotationX; }, [rotationX]);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { isSolidRef.current = isSolid; }, [isSolid]);
  useEffect(() => { outfitRef.current = outfit; }, [outfit]);
  useEffect(() => { frontNeckRef.current = frontNeck; }, [frontNeck]);
  useEffect(() => { sleevesRef.current = sleeves; }, [sleeves]);
  useEffect(() => { fitRef.current = fit; }, [fit]);
  useEffect(() => { selectedAccentsRef.current = selectedAccents; }, [selectedAccents]);

  const activeOutfit = OUTFIT_TYPES.find(o => o.id === outfit)!;
  const activeFrontNeck = FRONT_NECKLINES.find(n => n.id === frontNeck)!;
  const activeSleeves = SLEEVE_STYLES.find(s => s.id === sleeves)!;
  const activeFit = FIT_TIERS.find(f => f.id === fit)!;

  // Price calculations
  const basePrice = activeOutfit.basePrice;
  const neckCost = activeFrontNeck.cost;
  const sleeveCost = activeSleeves.cost;
  const fitCost = activeFit.price;
  const accentsCost = selectedAccents.reduce((sum, accId) => {
    const acc = ACCENTS.find(a => a.id === accId);
    return sum + (acc ? acc.price : 0);
  }, 0);
  const totalPrice = basePrice + neckCost + sleeveCost + fitCost + accentsCost;

  const toggleAccent = (id: string) => {
    setSelectedAccents(prev => prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]);
  };

  const handleMeasurementChange = (field: keyof typeof measurements, val: number) => {
    setMeasurements(prev => ({ ...prev, [field]: Math.max(1, Math.min(100, val)) }));
  };

  // AI Sizing estimators
  const estimateMeasurementsAI = () => {
    setUploadingImage(true);
    setAiError(null);
    setAiSuccess(false);

    setTimeout(() => {
      const h = parseFloat(height);
      const w = parseFloat(weight);

      if (isNaN(h) || isNaN(w) || h < 100 || h > 250 || w < 30 || w > 200) {
        setAiError('Please enter valid height (100-250 cm) and weight (30-200 kg).');
        setUploadingImage(false);
        return;
      }

      const bustEst = Math.round((w * 0.45) + (h * 0.1) + 8);
      const underbustEst = Math.round(bustEst * 0.83);
      const waistEst = Math.round((w * 0.35) + (h * 0.05) + 6);
      const hipsEst = Math.round((w * 0.48) + (h * 0.12) + 9);
      const shoulderEst = parseFloat(((h * 0.09) + 1).toFixed(1));
      
      let outfitLen = 14;
      if (outfit === 'suit') outfitLen = Math.round(h * 0.25);
      if (outfit === 'lehenga') outfitLen = Math.round(h * 0.08);

      setMeasurements({
        bust: bustEst,
        underbust: underbustEst,
        waist: waistEst,
        hips: hipsEst,
        shoulder: shoulderEst,
        frontNeckDepth: activeFrontNeck.depth,
        backNeckDepth: 7.5,
        sleeveLength: sleeves === 'short' ? 5 : sleeves === 'elbow' ? 10 : sleeves === 'full' ? 20 : 0,
        outfitLength: outfitLen
      });

      setUploadingImage(false);
      setAiSuccess(true);
    }, 800);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    setAiError(null);
    setAiSuccess(false);

    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await fetch('/api/ai/measure', {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to analyze body measurement');
      }

      const data = await res.json();
      if (data.success && data.measurements) {
        const m = data.measurements;
        const shoulderInches = parseFloat((m.shoulder_width_cm / 2.54).toFixed(1));
        const chestInches = Math.round(m.chest_cm / 2.54);
        const heightInches = Math.round(m.height_cm / 2.54);
        
        setMeasurements({
          bust: chestInches,
          underbust: Math.round(chestInches * 0.83),
          waist: Math.round(chestInches * 0.78),
          hips: Math.round(chestInches * 1.05),
          shoulder: shoulderInches,
          frontNeckDepth: activeFrontNeck.depth,
          backNeckDepth: 8.0,
          sleeveLength: sleeves === 'short' ? 5 : sleeves === 'elbow' ? 10 : sleeves === 'full' ? 20 : 0,
          outfitLength: outfit === 'blouse' ? 14 : outfit === 'suit' ? Math.round(heightInches * 0.55) : Math.round(heightInches * 0.6)
        });
        setAiSuccess(true);
      } else {
        throw new Error('No human pose detected in image. Please stand facing the camera.');
      }
    } catch (err: any) {
      setAiError(err.message || 'Error running body measurement engine.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAddToCart = () => {
    const desc = `Type: ${activeOutfit.name} | Front Neck: ${activeFrontNeck.name} | Sleeves: ${activeSleeves.name} | Fit: ${activeFit.name} | Accents: ${selectedAccents.length > 0 ? selectedAccents.map(a => ACCENTS.find(ac => ac.id === a)?.name).join(', ') : 'None'} | Measurements: Bust ${measurements.bust}", Waist ${measurements.waist}", Shoulder ${measurements.shoulder}", Length ${measurements.outfitLength}"`;
    const uniqueId = 999999 + (Date.now() % 100000);

    addToCart({
      id: uniqueId,
      name: `Sanskriti Custom Stitching - ${activeOutfit.name}`,
      category: 'Services',
      description: desc,
      price: totalPrice,
      stock: 999999,
      image_url: '/uploads/stitch_service.png'
    });

    navigate('/cart');
  };

  // --- PROCEDURAL 3D RENDER ENGINE ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const render = () => {
      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2 - 20;

      // 3D Grid background simulation
      ctx.strokeStyle = 'rgba(201, 168, 76, 0.08)';
      ctx.lineWidth = 1;
      for (let i = -100; i <= 100; i += 20) {
        // Horizontal lines projected
        const p1 = project({ x: -100, y: 150, z: i }, centerX, centerY);
        const p2 = project({ x: 100, y: 150, z: i }, centerX, centerY);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      // 3D coordinates projection function
      function project(p: Point3D, cx: number, cy: number) {
        // Rotate around Y axis
        const cosY = Math.cos(rotationYRef.current);
        const sinY = Math.sin(rotationYRef.current);
        let x1 = p.x * cosY - p.z * sinY;
        let z1 = p.x * sinY + p.z * cosY;

        // Rotate around X axis
        const cosX = Math.cos(rotationXRef.current);
        const sinX = Math.sin(rotationXRef.current);
        let y2 = p.y * cosX - z1 * sinX;
        let z2 = p.y * sinX + z1 * cosX;

        // Perspective division
        const fov = 400;
        const scale = (fov / (fov + z2)) * zoomRef.current;

        return {
          x: cx + x1 * scale,
          y: cy + y2 * scale,
          z: z2
        };
      }

      // Generate mannequin point layers
      const generateCircleLayer = (yVal: number, rX: number, rZ: number, count: number = 8) => {
        const layer: Point3D[] = [];
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2;
          layer.push({
            x: Math.cos(angle) * rX,
            y: yVal,
            z: Math.sin(angle) * rZ
          });
        }
        return layer;
      };

      // Mannequin rings
      const neckLayer = generateCircleLayer(-70, 10, 10);
      const shoulderLayer = generateCircleLayer(-55, 35, 18);
      const chestLayer = generateCircleLayer(-25, 30, 22);
      const waistLayer = generateCircleLayer(15, 20, 15);
      const hipsLayer = generateCircleLayer(45, 28, 20);
      
      // Bottom layer depends on outfit length
      let skirtRad = 30;
      let bottomY = 70;
      const currentOutfit = outfitRef.current;
      if (currentOutfit === 'suit') { skirtRad = 50; bottomY = 140; }
      if (currentOutfit === 'lehenga') { skirtRad = 85; bottomY = 150; }
      const bottomLayer = generateCircleLayer(bottomY, skirtRad, currentOutfit === 'blouse' ? 20 : skirtRad, 12);

      // Create sleeve structures
      const leftSleeve: Point3D[] = [];
      const rightSleeve: Point3D[] = [];
      const currentSleeves = sleevesRef.current;
      const activeSleevesObj = SLEEVE_STYLES.find(s => s.id === currentSleeves)!;
      const sLen = activeSleevesObj.length;

      if (sLen > 0) {
        // Sleeves extend from shoulders outward
        // Left shoulder is around index 4 (angle = PI), Right is index 0 (angle = 0)
        const leftBase = shoulderLayer[4];
        const rightBase = shoulderLayer[0];

        // Draw sleeve cylinders
        for (let j = 0; j <= 3; j++) {
          const ratio = j / 3;
          const currentLen = sLen * ratio;
          const currRad = 10 * (1 - ratio * 0.2); // taper sleeves slightly
          
          // Puff sleeve has a bulged middle
          const bulger = (currentSleeves === 'puff' && j === 1) ? 8 : 0;
          const sleeveY = leftBase.y + currentLen * 0.4;

          leftSleeve.push(
            { x: leftBase.x - currentLen * 0.9, y: sleeveY - bulger, z: leftBase.z + currRad },
            { x: leftBase.x - currentLen * 0.9, y: sleeveY + currRad * 0.7, z: leftBase.z }
          );

          rightSleeve.push(
            { x: rightBase.x + currentLen * 0.9, y: sleeveY - bulger, z: rightBase.z + currRad },
            { x: rightBase.x + currentLen * 0.9, y: sleeveY + currRad * 0.7, z: rightBase.z }
          );
        }
      }

      // Draw function for wireframe circles/ellipses
      const drawLayer = (layer: Point3D[], color: string, fill: boolean = false) => {
        ctx.beginPath();
        const p0 = project(layer[0], centerX, centerY);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < layer.length; i++) {
          const p = project(layer[i], centerX, centerY);
          ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        if (fill && isSolidRef.current) {
          ctx.fillStyle = 'rgba(128, 0, 32, 0.15)'; // maroon solid
          ctx.fill();
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      };

      // Draw vertical ribs (grid wireframe)
      const drawRibs = (layerA: Point3D[], layerB: Point3D[], color: string) => {
        const len = Math.min(layerA.length, layerB.length);
        ctx.strokeStyle = color;
        ctx.lineWidth = 0.8;
        for (let i = 0; i < len; i++) {
          const pA = project(layerA[i], centerX, centerY);
          const pB = project(layerB[i % layerB.length], centerX, centerY);
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.stroke();
        }
      };

      // Draw the layers
      // Mannequin Head
      ctx.beginPath();
      const headCenter = project({ x: 0, y: -95, z: 0 }, centerX, centerY);
      ctx.arc(headCenter.x, headCenter.y, 14 * zoomRef.current, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(201, 168, 76, 0.4)';
      ctx.stroke();

      // Stand rod
      const bottomCenter = project({ x: 0, y: bottomY, z: 0 }, centerX, centerY);
      const floorCenter = project({ x: 0, y: 180, z: 0 }, centerX, centerY);
      ctx.beginPath();
      ctx.moveTo(bottomCenter.x, bottomCenter.y);
      ctx.lineTo(floorCenter.x, floorCenter.y);
      ctx.strokeStyle = 'rgba(201, 168, 76, 0.3)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Floor base circle
      const floorBase = generateCircleLayer(180, 40, 20, 8);
      drawLayer(floorBase, 'rgba(201, 168, 76, 0.4)');

      // Draw body contours
      const wireColor = 'rgba(128, 0, 32, 0.45)'; // maroon transparent
      const goldColor = 'rgba(201, 168, 76, 0.6)'; // gold wire

      drawLayer(neckLayer, goldColor, true);
      drawLayer(shoulderLayer, wireColor, true);
      drawLayer(chestLayer, wireColor, true);
      drawLayer(waistLayer, wireColor, true);
      drawLayer(hipsLayer, wireColor, true);
      drawLayer(bottomLayer, goldColor, true);

      // Ribs
      drawRibs(neckLayer, shoulderLayer, 'rgba(128, 0, 32, 0.25)');
      drawRibs(shoulderLayer, chestLayer, 'rgba(128, 0, 32, 0.3)');
      drawRibs(chestLayer, waistLayer, 'rgba(128, 0, 32, 0.3)');
      drawRibs(waistLayer, hipsLayer, 'rgba(128, 0, 32, 0.3)');
      
      if (currentOutfit !== 'blouse') {
        drawRibs(hipsLayer, bottomLayer, 'rgba(128, 0, 32, 0.35)');
      } else {
        drawRibs(waistLayer, bottomLayer, 'rgba(128, 0, 32, 0.35)');
      }

      // Draw neck cutout shape overlay
      const activeFrontNeckObj = FRONT_NECKLINES.find(n => n.id === frontNeckRef.current)!;
      const nDepth = activeFrontNeckObj.depth * 5;
      const neckCut = [
        shoulderLayer[3], // left shoulder seam
        { x: 0, y: -70 + nDepth, z: 12 }, // front dip depth
        shoulderLayer[5]  // right shoulder seam
      ];
      ctx.beginPath();
      const pCut0 = project(neckCut[0], centerX, centerY);
      ctx.moveTo(pCut0.x, pCut0.y);
      for (let i = 1; i < neckCut.length; i++) {
        const p = project(neckCut[i], centerX, centerY);
        ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = '#c9a84c'; // gold highlights for designer neck
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Render Sleeves
      if (sLen > 0) {
        ctx.strokeStyle = '#c9a84c';
        ctx.lineWidth = 1.5;
        
        // Connect left sleeve
        ctx.beginPath();
        const pLS0 = project(shoulderLayer[4], centerX, centerY);
        ctx.moveTo(pLS0.x, pLS0.y);
        leftSleeve.forEach(pt => {
          const p = project(pt, centerX, centerY);
          ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        // Connect right sleeve
        ctx.beginPath();
        const pRS0 = project(shoulderLayer[0], centerX, centerY);
        ctx.moveTo(pRS0.x, pRS0.y);
        rightSleeve.forEach(pt => {
          const p = project(pt, centerX, centerY);
          ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      }

      // Latkan/Tassels Accents (Back dori)
      if (selectedAccentsRef.current.includes('tassels')) {
        const backDoriCenter = project({ x: 0, y: -45, z: -15 }, centerX, centerY);
        const latkanL = project({ x: -10, y: -10, z: -18 }, centerX, centerY);
        const latkanR = project({ x: 10, y: -10, z: -18 }, centerX, centerY);
        
        ctx.beginPath();
        ctx.moveTo(backDoriCenter.x, backDoriCenter.y);
        ctx.quadraticCurveTo(backDoriCenter.x - 8, backDoriCenter.y + 15, latkanL.x, latkanL.y);
        ctx.moveTo(backDoriCenter.x, backDoriCenter.y);
        ctx.quadraticCurveTo(backDoriCenter.x + 8, backDoriCenter.y + 15, latkanR.x, latkanR.y);
        ctx.strokeStyle = '#800020'; // maroon dori
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Little tassel boxes
        ctx.fillStyle = '#c9a84c';
        ctx.fillRect(latkanL.x - 3, latkanL.y, 6, 6);
        ctx.fillRect(latkanR.x - 3, latkanR.y, 6, 6);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, []); // Run only once on mount to establish a single render loop

  // Dragging handlers for rotation Y / X
  const handleMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true;
    previousMousePosition.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current) return;

    const deltaX = e.clientX - previousMousePosition.current.x;
    const deltaY = e.clientY - previousMousePosition.current.y;

    // Direct mutation of refs avoids high-frequency React re-renders during dragging
    rotationYRef.current += deltaX * 0.007;
    rotationXRef.current = Math.max(-0.4, Math.min(0.6, rotationXRef.current + deltaY * 0.007));

    previousMousePosition.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  return (
    <div className="bg-[#0b0a0a] min-h-screen pb-16 text-white font-sans selection:bg-gold selection:text-charcoal relative overflow-hidden">
      {/* Spacegrid backdrop */}
      <div className="absolute inset-0 bg-[radial-gradient(#1e1a17_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

      {/* Main Studio Banner */}
      <header className="relative z-10 border-b border-white/10 px-8 py-6 flex flex-wrap justify-between items-center bg-black/40 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-maroon text-gold rounded-xl shadow-lg border border-gold/15 flex-shrink-0">
            <Scissors size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-gold">Sanskriti Labs</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            </div>
            <h1 className="font-serif text-2xl tracking-wide text-white">Stitch Studio v2 <span className="text-stone-500 font-sans text-xs">3D Canvas</span></h1>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-4 md:mt-0 bg-white/5 border border-white/10 p-1.5 rounded-xl">
          {[
            { stepNum: 1, label: 'Outfit' },
            { stepNum: 2, label: 'Design' },
            { stepNum: 3, label: 'AI Size' },
            { stepNum: 4, label: 'Accents' },
            { stepNum: 5, label: 'Summary' }
          ].map(s => (
            <button key={s.stepNum} onClick={() => setStep(s.stepNum)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all
                ${step === s.stepNum ? 'bg-gold text-charcoal shadow' : 'text-stone-400 hover:text-white'}`}>
              {s.stepNum}. {s.label}
            </button>
          ))}
        </div>
      </header>

      {/* Workspace Area */}
      <div className="max-w-screen-2xl mx-auto px-6 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 relative z-10">
        
        {/* Left Side: Floating Design Nodes (inspired by stitch.withgoogle.com) */}
        <div className="lg:col-span-7 space-y-6">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="node1" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}
                className="bg-white/5 border border-white/10 backdrop-blur rounded-3xl p-6 shadow-2xl relative">
                
                <div className="flex items-center gap-2 text-gold mb-2">
                  <Sparkles size={16} />
                  <span className="text-[10px] font-black uppercase tracking-wider">Node 01 // Base Outfit Select</span>
                </div>
                <h2 className="font-serif text-3xl mb-1 text-white">Core Silhouette Blueprint</h2>
                <p className="text-stone-400 text-xs mb-8">Select your garment category. The procedural 3D mannequin will adapt its dimensions dynamically.</p>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {OUTFIT_TYPES.map(o => (
                    <div key={o.id} onClick={() => setOutfit(o.id)}
                      className={`border rounded-2xl p-5 cursor-pointer transition-all flex flex-col justify-between hover:bg-white/[0.02]
                        ${outfit === o.id ? 'border-gold bg-gold/5 shadow-lg shadow-gold/5' : 'border-white/10 bg-black/25'}`}>
                      <div>
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center mb-4 text-xs font-bold
                          ${outfit === o.id ? 'bg-gold text-charcoal' : 'bg-white/10 text-white'}`}>
                          <Scissors size={14} />
                        </span>
                        <h3 className="font-bold text-white text-base mb-1">{o.name}</h3>
                        <p className="text-stone-400 text-[11px] leading-relaxed mb-4">{o.desc}</p>
                      </div>
                      <div className="pt-2 border-t border-white/5 flex items-baseline gap-1">
                        <span className="text-[10px] text-stone-500">Stitching Base:</span>
                        <span className="text-base font-bold text-gold">₹{o.basePrice}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-6">
                  <button onClick={() => setStep(2)} className="inline-flex items-center gap-2 bg-gold text-charcoal font-bold px-8 py-3 rounded-xl hover:bg-gold-light transition-all shadow-lg shadow-gold/10 text-xs uppercase tracking-widest">
                    Next Blueprint <ArrowRight size={14} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="node2" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="space-y-6">
                
                {/* Front Neckline */}
                <div className="bg-white/5 border border-white/10 backdrop-blur rounded-3xl p-6 shadow-2xl">
                  <div className="flex items-center gap-2 text-gold mb-2">
                    <Sparkles size={16} />
                    <span className="text-[10px] font-black uppercase tracking-wider">Node 02a // Front Neck Profile</span>
                  </div>
                  <h2 className="font-serif text-2xl mb-1 text-white">Neckline Sculpting</h2>
                  <p className="text-stone-400 text-xs mb-6">Choose the neck pattern. Depth values update procedural coordinate vertices.</p>
                  
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    {FRONT_NECKLINES.map(n => (
                      <div key={n.id} onClick={() => setFrontNeck(n.id)}
                        className={`border rounded-xl p-4 text-center cursor-pointer transition-all hover:bg-white/5
                          ${frontNeck === n.id ? 'border-gold bg-gold/10 font-bold' : 'border-white/10 bg-black/25'}`}>
                        <div className="h-10 flex items-center justify-center mb-2 bg-white/5 rounded-lg border border-white/10">
                          {/* Mini neck shape */}
                          <svg className="w-16 h-8 text-gold" viewBox="0 0 100 40">
                            <path d="M 10,10 L 40,10" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2,2" fill="none" opacity="0.3" />
                            <path d="M 90,10 L 60,10" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2,2" fill="none" opacity="0.3" />
                            <path d={`M 40,10 ${n.id === 'collar' ? 'Q 50,22 60,10 L 60,3 L 40,3 Z' : n.id === 'boat' ? 'Q 50,18 60,10' : n.id === 'vneck' ? 'L 50,30 L 60,10' : n.id === 'sweetheart' ? 'Q 44,22 50,26 Q 56,22 60,10' : 'Q 50,26 60,10'}`} 
                              stroke="currentColor" strokeWidth="1.8" fill={n.id === 'collar' ? '#c9a84c' : 'none'} />
                          </svg>
                        </div>
                        <p className="text-[11px] text-white truncate mb-0.5">{n.name}</p>
                        <p className="text-[9px] text-gold font-semibold">{n.cost > 0 ? `+₹${n.cost}` : 'Free'}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Sleeves */}
                <div className="bg-white/5 border border-white/10 backdrop-blur rounded-3xl p-6 shadow-2xl">
                  <div className="flex items-center gap-2 text-gold mb-2">
                    <Sparkles size={16} />
                    <span className="text-[10px] font-black uppercase tracking-wider">Node 02b // Sleeve Extension</span>
                  </div>
                  <h2 className="font-serif text-2xl mb-1 text-white">Sleeve Extensions</h2>
                  <p className="text-stone-400 text-xs mb-6">Select lengths. Arm cylindrical ribs scale in real-time inside the engine.</p>
                  
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    {SLEEVE_STYLES.map(s => (
                      <div key={s.id} onClick={() => setSleeves(s.id)}
                        className={`border rounded-xl p-4 text-center cursor-pointer transition-all hover:bg-white/5
                          ${sleeves === s.id ? 'border-gold bg-gold/10 font-bold' : 'border-white/10 bg-black/25'}`}>
                        <div className="h-10 flex items-center justify-center mb-2 bg-white/5 rounded-lg border border-white/10">
                          {/* Mini sleeves */}
                          <svg className="w-16 h-8 text-gold" viewBox="0 0 100 40">
                            <rect x="35" y="5" width="30" height="30" rx="3" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2,2" opacity="0.3" />
                            {s.id !== 'sleeveless' && (
                              <>
                                <path d={s.id === 'puff' ? 'M 35,12 Q 22,8 20,20 L 35,22' : s.id === 'full' ? 'M 35,12 L 10,25 L 12,32 L 35,20' : s.id === 'elbow' ? 'M 35,12 L 20,20 L 22,28 L 35,20' : 'M 35,12 L 25,18 L 27,24 L 35,20'} 
                                  stroke="currentColor" strokeWidth="1.8" fill="none" />
                                <path d={s.id === 'puff' ? 'M 65,12 Q 78,8 80,20 L 65,22' : s.id === 'full' ? 'M 65,12 L 90,25 L 88,32 L 65,20' : s.id === 'elbow' ? 'M 65,12 L 80,20 L 78,28 L 65,20' : 'M 65,12 L 75,18 L 73,24 L 65,20'} 
                                  stroke="currentColor" strokeWidth="1.8" fill="none" />
                              </>
                            )}
                          </svg>
                        </div>
                        <p className="text-[11px] text-white truncate mb-0.5">{s.name}</p>
                        <p className="text-[9px] text-gold font-semibold">{s.cost > 0 ? `+₹${s.cost}` : 'Free'}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button onClick={() => setStep(1)} className="inline-flex items-center gap-2 border border-white/20 text-stone-300 px-6 py-3 rounded-xl hover:bg-white/5 transition-colors text-xs font-semibold uppercase tracking-wider">
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button onClick={() => setStep(3)} className="inline-flex items-center gap-2 bg-gold text-charcoal font-bold px-8 py-3 rounded-xl hover:bg-gold-light transition-all shadow-lg text-xs uppercase tracking-widest">
                    AI Sizing <ArrowRight size={14} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="node3" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="space-y-6">
                
                {/* AI Size Assistant Box */}
                <div className="bg-gradient-to-br from-gold/15 to-stone-900 border border-gold/30 rounded-3xl p-6 text-white shadow-2xl relative overflow-hidden">
                  <div className="absolute right-0 bottom-0 opacity-[0.03] scale-150 rotate-[-15deg] pointer-events-none">
                    <Ruler size={160} />
                  </div>
                  
                  <div className="flex items-center gap-2 text-gold mb-3">
                    <Sparkles size={18} />
                    <span className="text-xs font-black uppercase tracking-widest">Node 03 // AI Dimension Analysis</span>
                  </div>
                  
                  <h3 className="font-serif text-2xl text-white mb-2">Google AI-Powered Fit Master</h3>
                  <p className="text-stone-400 text-[11px] mb-6 max-w-xl">Enter parameters to run proportional regression sizing or upload a full-body picture to query MediaPipe pose extraction nodes.</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end mb-6">
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-stone-400 block mb-1">Height (cm)</label>
                      <input type="number" value={height} onChange={e => setHeight(e.target.value)} placeholder="e.g. 165"
                        className="w-full h-11 px-4 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/20 focus:outline-none focus:border-gold text-sm" />
                    </div>
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-wider text-stone-400 block mb-1">Weight (kg)</label>
                      <input type="number" value={weight} onChange={e => setWeight(e.target.value)} placeholder="e.g. 58"
                        className="w-full h-11 px-4 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/20 focus:outline-none focus:border-gold text-sm" />
                    </div>
                    <div>
                      <button onClick={estimateMeasurementsAI} disabled={uploadingImage}
                        className="w-full h-11 bg-gold text-charcoal font-bold rounded-xl text-xs uppercase tracking-widest hover:bg-gold-light transition-all flex items-center justify-center gap-2 disabled:bg-stone-800">
                        {uploadingImage ? 'Calculating...' : 'Run Sizer'} <Sparkles size={12} />
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-white/15 pt-5">
                    <p className="text-white/40 text-[10px] font-bold uppercase tracking-wider mb-2 text-center">POSE RECONSTRUCTION VIA IMAGE</p>
                    <div className="flex justify-center">
                      <label className="inline-flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/15 text-white text-xs font-semibold px-6 py-3 rounded-xl cursor-pointer transition-colors shadow">
                        <Upload size={14} />
                        {uploadingImage ? 'Analyzing Node...' : 'Analyze Full Body Pose'}
                        <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" disabled={uploadingImage} />
                      </label>
                    </div>
                  </div>

                  {aiSuccess && (
                    <div className="mt-4 flex items-center gap-2 text-emerald-400 bg-emerald-950/20 border border-emerald-800/30 p-3 rounded-xl text-xs">
                      <CheckCircle size={15} /> Regression sizing model completed! Dimensions populated.
                    </div>
                  )}

                  {aiError && (
                    <div className="mt-4 flex items-center gap-2 text-rose-400 bg-rose-950/20 border border-rose-800/30 p-3 rounded-xl text-xs">
                      <AlertCircle size={15} /> {aiError}
                    </div>
                  )}
                </div>

                {/* Dimensions Editor */}
                <div className="bg-white/5 border border-white/10 backdrop-blur rounded-3xl p-6 shadow-2xl">
                  <h2 className="font-serif text-2xl text-white mb-2">Review Blueprint Specs (Inches)</h2>
                  <p className="text-stone-400 text-xs mb-6">Coordinate data values for the custom stitch Master.</p>
                  
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                    {[
                      { key: 'bust', label: 'Bust' },
                      { key: 'underbust', label: 'Underbust' },
                      { key: 'waist', label: 'Waist' },
                      { key: 'hips', label: 'Hips' },
                      { key: 'shoulder', label: 'Shoulder Width' },
                      { key: 'frontNeckDepth', label: 'Front Neck' },
                      { key: 'backNeckDepth', label: 'Back Neck' },
                      { key: 'sleeveLength', label: 'Sleeve Length' },
                      { key: 'outfitLength', label: 'Outfit Length' }
                    ].map(f => (
                      <div key={f.key}>
                        <div className="flex justify-between text-xs font-semibold text-stone-300 mb-1.5">
                          <span>{f.label}</span>
                          <span className="text-gold font-bold">{measurements[f.key as keyof typeof measurements]}"</span>
                        </div>
                        <input
                          type="range"
                          min={f.key === 'shoulder' || f.key === 'frontNeckDepth' || f.key === 'backNeckDepth' ? 3 : 10}
                          max={f.key === 'shoulder' ? 22 : f.key === 'frontNeckDepth' || f.key === 'backNeckDepth' ? 12 : 60}
                          step={f.key === 'shoulder' ? 0.5 : 1}
                          value={measurements[f.key as keyof typeof measurements]}
                          onChange={e => handleMeasurementChange(f.key as keyof typeof measurements, parseFloat(e.target.value))}
                          className="w-full accent-gold"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button onClick={() => setStep(2)} className="inline-flex items-center gap-2 border border-white/20 text-stone-300 px-6 py-3 rounded-xl hover:bg-white/5 transition-colors text-xs font-semibold uppercase tracking-wider">
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button onClick={() => setStep(4)} className="inline-flex items-center gap-2 bg-gold text-charcoal font-bold px-8 py-3 rounded-xl hover:bg-gold-light transition-all shadow-lg text-xs uppercase tracking-widest">
                    Fitting Tiers <ArrowRight size={14} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div key="node4" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="space-y-6">
                
                {/* Fit Tiers */}
                <div className="bg-white/5 border border-white/10 backdrop-blur rounded-3xl p-6 shadow-2xl">
                  <div className="flex items-center gap-2 text-gold mb-2">
                    <Sparkles size={16} />
                    <span className="text-[10px] font-black uppercase tracking-wider">Node 04a // Finishing Level</span>
                  </div>
                  <h2 className="font-serif text-2xl mb-1 text-white">Boutique Fit Tiers</h2>
                  <p className="text-stone-400 text-xs mb-6">Choose tailoring structure grade.</p>
                  
                  <div className="space-y-3">
                    {FIT_TIERS.map(f => (
                      <div key={f.id} onClick={() => setFit(f.id)}
                        className={`border rounded-2xl p-4 cursor-pointer transition-all flex items-center justify-between
                          ${fit === f.id ? 'border-gold bg-gold/5 shadow' : 'border-white/10 bg-black/25'}`}>
                        <div className="flex items-start gap-3">
                          <input type="radio" checked={fit === f.id} onChange={() => {}} className="accent-gold mt-1" />
                          <div>
                            <p className="text-sm font-bold text-white">{f.name}</p>
                            <p className="text-stone-400 text-[11px] mt-0.5 leading-relaxed">{f.desc}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-gold text-sm">{f.price > 0 ? `+₹${f.price}` : 'Included'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Accents */}
                <div className="bg-white/5 border border-white/10 backdrop-blur rounded-3xl p-6 shadow-2xl">
                  <div className="flex items-center gap-2 text-gold mb-2">
                    <Sparkles size={16} />
                    <span className="text-[10px] font-black uppercase tracking-wider">Node 04b // Design Accents</span>
                  </div>
                  <h2 className="font-serif text-2xl mb-1 text-white">Detailing Add-ons</h2>
                  <p className="text-stone-400 text-xs mb-6 font-medium">Inject boutique accents into the blueprint.</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {ACCENTS.map(acc => {
                      const active = selectedAccents.includes(acc.id);
                      return (
                        <div key={acc.id} onClick={() => toggleAccent(acc.id)}
                          className={`border rounded-2xl p-4 cursor-pointer transition-all flex items-center justify-between hover:bg-white/5
                            ${active ? 'border-gold bg-gold/10' : 'border-white/10 bg-black/25'}`}>
                          <div className="flex items-center gap-3">
                            <input type="checkbox" checked={active} onChange={() => {}} className="accent-gold" />
                            <span className="text-xs font-bold text-white">{acc.name}</span>
                          </div>
                          <span className="text-xs font-bold text-gold">+₹{acc.price}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button onClick={() => setStep(3)} className="inline-flex items-center gap-2 border border-white/20 text-stone-300 px-6 py-3 rounded-xl hover:bg-white/5 transition-colors text-xs font-semibold uppercase tracking-wider">
                    <ArrowLeft size={14} /> Back
                  </button>
                  <button onClick={() => setStep(5)} className="inline-flex items-center gap-2 bg-gold text-charcoal font-bold px-8 py-3 rounded-xl hover:bg-gold-light transition-all shadow-lg text-xs uppercase tracking-widest">
                    Summary <ArrowRight size={14} />
                  </button>
                </div>
              </motion.div>
            )}

            {step === 5 && (
              <motion.div key="node5" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="space-y-6">
                
                {/* Summary Box */}
                <div className="bg-white/5 border border-white/10 backdrop-blur rounded-3xl p-6 shadow-2xl">
                  <div className="flex items-center gap-2 text-gold mb-2">
                    <Sparkles size={16} />
                    <span className="text-[10px] font-black uppercase tracking-wider">Node 05 // Compilation Blueprint</span>
                  </div>
                  <h2 className="font-serif text-3xl mb-4 text-white">Garment Specification Board</h2>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-b border-white/10 pb-6">
                    <div className="space-y-3.5">
                      <p className="text-[10px] font-black uppercase tracking-widest text-stone-500">Design Board Node Inputs</p>
                      
                      <div className="grid grid-cols-2 text-xs py-1.5 border-b border-white/5">
                        <span className="text-stone-400 font-medium">Garment Class</span>
                        <span className="text-white font-bold text-right">{activeOutfit.name}</span>
                      </div>
                      
                      <div className="grid grid-cols-2 text-xs py-1.5 border-b border-white/5">
                        <span className="text-stone-400 font-medium">Neck Design</span>
                        <span className="text-white font-bold text-right">{activeFrontNeck.name} {neckCost > 0 && `(+₹${neckCost})`}</span>
                      </div>
                      
                      <div className="grid grid-cols-2 text-xs py-1.5 border-b border-white/5">
                        <span className="text-stone-400 font-medium">Sleeves Style</span>
                        <span className="text-white font-bold text-right">{activeSleeves.name} {sleeveCost > 0 && `(+₹${sleeveCost})`}</span>
                      </div>

                      <div className="grid grid-cols-2 text-xs py-1.5 border-b border-white/5">
                        <span className="text-stone-400 font-medium">Fitting Tier</span>
                        <span className="text-white font-bold text-right">{activeFit.name} {fitCost > 0 && `(+₹${fitCost})`}</span>
                      </div>

                      <div className="grid grid-cols-2 text-xs py-1.5">
                        <span className="text-stone-400 font-medium">Boutique Accents</span>
                        <span className="text-white font-bold text-right truncate">
                          {selectedAccents.length > 0 ? selectedAccents.map(a => ACCENTS.find(ac => ac.id === a)?.name.split(' ')[0]).join(', ') : 'None'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-stone-500 mb-3.5">Vector Sizing Dimensions (Inches)</p>
                      
                      <div className="bg-black/40 rounded-2xl p-4 grid grid-cols-3 gap-y-3 gap-x-2 text-center text-xs border border-white/5">
                        {Object.entries(measurements).map(([k, val]) => (
                          <div key={k} className="bg-white/5 rounded-xl p-2 border border-white/5">
                            <p className="text-[9px] text-stone-400 uppercase font-black tracking-wider truncate">
                              {k === 'frontNeckDepth' ? 'Front Neck' : k === 'backNeckDepth' ? 'Back Neck' : k === 'sleeveLength' ? 'Sleeve' : k === 'outfitLength' ? 'Length' : k}
                            </p>
                            <p className="text-xs font-black text-gold mt-0.5">{val}"</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-[10px] text-stone-400 font-medium uppercase tracking-widest">Calculated Tailoring Fee</p>
                      <p className="text-3xl font-bold text-gold">₹{totalPrice.toLocaleString('en-IN')}</p>
                    </div>
                    <button onClick={handleAddToCart}
                      className="inline-flex items-center gap-3 bg-gold hover:bg-gold-light text-charcoal font-bold px-8 py-4 rounded-xl transition-all shadow-xl shadow-gold/5 text-xs uppercase tracking-widest">
                      <ShoppingBag size={16} /> Compile & Add to Cart
                    </button>
                  </div>
                </div>

                <div className="flex justify-between pt-2">
                  <button onClick={() => setStep(4)} className="inline-flex items-center gap-2 border border-white/20 text-stone-300 px-6 py-3 rounded-xl hover:bg-white/5 transition-colors text-xs font-semibold uppercase tracking-wider">
                    <ArrowLeft size={14} /> Back
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Side: Procedural 3D Canvas rendering Mannequin */}
        <div className="lg:col-span-5">
          <div className="bg-white/5 border border-white/10 backdrop-blur rounded-3xl p-6 shadow-2xl sticky top-28 flex flex-col justify-between h-[660px]">
            <div>
              <div className="flex items-center justify-between text-stone-400 text-[10px] font-bold uppercase tracking-widest mb-4">
                <span className="flex items-center gap-1.5"><Scissors size={12} /> Interactive 3D Spatial Canvas</span>
                <span className="px-2 py-0.5 bg-gold/10 text-gold rounded border border-gold/25 font-mono text-[9px] uppercase tracking-normal">G-Stitch Engine</span>
              </div>

              {/* Dynamic 3D Canvas Box */}
              <div className="w-full aspect-[3/4] max-h-[380px] bg-black/60 rounded-2xl flex items-center justify-center relative border border-white/10 overflow-hidden shadow-inner cursor-grab active:cursor-grabbing"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}>
                
                <canvas ref={canvasRef} width={340} height={380} className="w-full h-full block" />

                {/* 3D view interactive instructions & tool buttons */}
                <div className="absolute top-3 right-3 flex flex-col gap-1.5">
                  <button onClick={() => setZoom(z => Math.min(3, z + 0.15))} className="p-2 bg-black/75 hover:bg-gold hover:text-charcoal border border-white/10 text-stone-300 rounded-lg transition-colors" title="Zoom In"><ZoomIn size={14} /></button>
                  <button onClick={() => setZoom(z => Math.max(1, z - 0.15))} className="p-2 bg-black/75 hover:bg-gold hover:text-charcoal border border-white/10 text-stone-300 rounded-lg transition-colors" title="Zoom Out"><ZoomOut size={14} /></button>
                  <button onClick={() => setIsSolid(s => !s)} className={`p-2 border border-white/10 rounded-lg transition-colors ${isSolid ? 'bg-gold text-charcoal' : 'bg-black/75 hover:bg-gold hover:text-charcoal text-stone-300'}`} title="Toggle Solid/Wireframe"><Eye size={14} /></button>
                   <button onClick={() => { rotationYRef.current = 0.5; rotationXRef.current = 0.1; setRotationY(0.5); setRotationX(0.1); }} className="p-2 bg-black/75 hover:bg-gold hover:text-charcoal border border-white/10 text-stone-300 rounded-lg transition-colors" title="Reset View"><RotateCw size={14} /></button>
                </div>

                <div className="absolute bottom-3 left-3 bg-black/60 px-2.5 py-1 rounded-lg border border-white/10 text-[9px] font-bold text-stone-400 flex items-center gap-1 shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold animate-pulse"></span>
                  Drag to rotate 3D mannequin
                </div>
              </div>

              {/* Selections brief */}
              <div className="mt-5 text-left bg-black/30 border border-white/5 rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-stone-500 font-medium">Outfit Node:</span>
                  <span className="text-white font-bold">{activeOutfit.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500 font-medium">Front Neckline:</span>
                  <span className="text-white font-bold">{activeFrontNeck.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500 font-medium">Sleeves Node:</span>
                  <span className="text-white font-bold">{activeSleeves.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500 font-medium">Fitting Layer:</span>
                  <span className="text-white font-bold">{activeFit.name}</span>
                </div>
              </div>
            </div>

            {/* Total Pricing panel */}
            <div className="border-t border-white/10 pt-5">
              <div className="flex items-baseline justify-between mb-4">
                <span className="text-[10px] font-semibold text-stone-500 uppercase tracking-widest">Active Blueprint Fee</span>
                <span className="text-3xl font-bold text-gold">₹{totalPrice.toLocaleString('en-IN')}</span>
              </div>
              <button
                onClick={() => setStep(5)}
                disabled={step === 5}
                className="w-full bg-gold hover:bg-gold-light text-charcoal font-bold py-3.5 rounded-xl text-xs uppercase tracking-widest transition-all disabled:bg-stone-800 disabled:text-stone-500 shadow shadow-gold/5">
                Compile Specs Sheet
              </button>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};
