import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface Dice3DModalProps {
  mode: 'roll' | 'loading';
  onRollComplete?: (value: number) => void;
  onClose?: () => void;
}

function easeOutCubic(x: number): number {
  return 1 - Math.pow(1 - x, 3);
}

function generateFaceQuaternions(geometry: THREE.BufferGeometry): THREE.Quaternion[] {
  const faceQuaternions: THREE.Quaternion[] = [];
  const targetVector = new THREE.Vector3(0, 0, 1);
  const posAttr = geometry.getAttribute('position');
  const vertices: THREE.Vector3[] = [];

  for (let i = 0; i < posAttr.count; i += 1) {
    const v = new THREE.Vector3();
    v.fromBufferAttribute(posAttr, i);
    vertices.push(v);
  }

  for (let i = 0; i < vertices.length; i += 3) {
    const plane = new THREE.Plane().setFromCoplanarPoints(
      vertices[i],
      vertices[i + 1],
      vertices[i + 2],
    );
    const q = new THREE.Quaternion().setFromUnitVectors(plane.normal, targetVector);
    faceQuaternions.push(q);
  }
  return faceQuaternions;
}

export default function Dice3DModal({
  mode,
  onRollComplete,
  onClose,
}: Dice3DModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [result, setResult] = useState<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setResult(null);

    const width = 192;
    const height = 192;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    camera.position.z = 1.75;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setSize(width, height);
    } catch {
      // Headless / WebGL-unavailable fallback
      if (mode === 'roll') {
        const rolled = Math.floor(Math.random() * 20) + 1;
        setResult(rolled);
        onRollComplete?.(rolled);
        const timer = window.setTimeout(() => onClose?.(), 650);
        return () => window.clearTimeout(timer);
      }
      return;
    }

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);
    const pointLight = new THREE.PointLight(0xffffff, 1.0);
    pointLight.position.set(2, 3, 4);
    scene.add(pointLight);

    const geometry = new THREE.IcosahedronGeometry(1, 0);
    const faceQuaternions = generateFaceQuaternions(geometry);
    const material = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      roughness: 0.4,
      metalness: 0.2,
    });
    const die = new THREE.Mesh(geometry, material);
    scene.add(die);

    const edges = new THREE.EdgesGeometry(geometry);
    const lineMaterial = new THREE.LineBasicMaterial({ color: 0xffffff });
    const wireframe = new THREE.LineSegments(edges, lineMaterial);
    die.add(wireframe);

    let rafId = 0;
    let closeTimer: number | null = null;

    if (mode === 'roll') {
      const rolled = Math.floor(Math.random() * 20) + 1;
      const targetQ = faceQuaternions[(rolled - 1) % faceQuaternions.length].clone();
      const sourceQ = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() - 0.5,
          Math.random() - 0.5,
        ).normalize(),
        (Math.random() * 3 + 4) * 2 * Math.PI,
      );
      die.quaternion.copy(sourceQ);

      const startTime = performance.now();
      const duration = 1100;

      const animate = (now: number) => {
        const progress = Math.min(1, (now - startTime) / duration);
        die.quaternion.slerpQuaternions(sourceQ, targetQ, easeOutCubic(progress));
        renderer?.render(scene, camera);

        if (progress < 1) {
          rafId = requestAnimationFrame(animate);
        } else {
          setResult(rolled);
          onRollComplete?.(rolled);
          closeTimer = window.setTimeout(() => onClose?.(), 650);
        }
      };

      rafId = requestAnimationFrame(animate);
    } else {
      const animate = () => {
        die.rotation.x += 0.02;
        die.rotation.y += 0.025;
        renderer?.render(scene, camera);
        rafId = requestAnimationFrame(animate);
      };
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      cancelAnimationFrame(rafId);
      if (closeTimer !== null) window.clearTimeout(closeTimer);
      geometry.dispose();
      material.dispose();
      edges.dispose();
      lineMaterial.dispose();
      renderer?.dispose();
    };
  }, [mode, onRollComplete, onClose]);

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      role="dialog"
      aria-label={mode === 'roll' ? 'Rolling d20' : 'Loading compendium'}
      onClick={() => mode === 'roll' && onClose?.()}
    >
      <div className="relative w-48 h-48 flex items-center justify-center">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
        {result !== null && (
          <div className="relative z-10 text-white text-6xl font-bold text-readable pointer-events-none result-reveal-animation">
            {result}
          </div>
        )}
      </div>
    </div>
  );
}
