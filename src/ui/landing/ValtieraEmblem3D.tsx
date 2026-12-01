import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

type Props = {
  /** 'hero' = interactive 3D emblem + scatter; 'closing' = calm particle reconstruction */
  variant?: 'hero' | 'closing';
  className?: string;
};

/**
 * Build the exact VALTIÉRA angular V silhouette as a THREE.Shape.
 * Proportions and chamfered left shoulder match /images/valtiera-logo.png.
 */
function createValtieraVShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Outer left top corner -> curved shoulder -> inner apex -> right stroke
  s.moveTo(-1.18, 0.86);
  s.lineTo(-0.74, 0.86);
  // Smooth architectural shoulder curve on left arm's inner-top edge
  s.bezierCurveTo(-0.56, 0.86, -0.47, 0.78, -0.37, 0.62);
  // Inner left stroke down to inner V vertex
  s.lineTo(0.02, -0.10);
  // Inner right stroke up to top-right inner corner
  s.lineTo(0.76, 0.92);
  // Top-right angled cut
  s.lineTo(1.16, 0.92);
  // Outer right stroke down to bottom V apex
  s.lineTo(0.08, -0.92);
  // Crisp bottom apex to outer left stroke
  s.lineTo(-0.08, -0.92);
  s.closePath();
  return s;
}

/**
 * Sample N points inside/along the VALTIÉRA V silhouette for the particle scatter system.
 */
function sampleVParticles(count: number) {
  const positions = new Float32Array(count * 3);
  const homes = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const phases = new Float32Array(count);

  const silver = new THREE.Color('#C5C6D0');
  const bright = new THREE.Color('#F3F1F6');
  const violet = new THREE.Color('#8060E8');
  const tmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const isLeftArm = i % 2 === 0;
    const t = Math.random(); // 0 = bottom apex, 1 = top
    const spread = (Math.random() - 0.5);
    let x = 0;
    let y = 0;

    if (isLeftArm) {
      // Left arm from (-0.02, -0.88) to (-0.96, 0.84)
      const widthAtT = 0.24 + 0.14 * t;
      x = THREE.MathUtils.lerp(-0.02, -0.88, t) + spread * widthAtT;
      y = THREE.MathUtils.lerp(-0.88, 0.84, t) + (Math.random() - 0.5) * 0.08;
      // Add slight shoulder curve bias near top
      if (t > 0.78) x -= (t - 0.78) * 0.45;
    } else {
      // Right arm from (0.04, -0.88) to (0.96, 0.90)
      const widthAtT = 0.18 + 0.08 * t;
      x = THREE.MathUtils.lerp(0.04, 0.94, t) + spread * widthAtT;
      y = THREE.MathUtils.lerp(-0.88, 0.90, t) + (Math.random() - 0.5) * 0.06;
    }

    // 18% of particles form a subtle orbital halo around the V
    const isHalo = i % 6 === 0;
    if (isHalo) {
      x += (Math.random() - 0.5) * 0.55;
      y += (Math.random() - 0.5) * 0.55;
    }

    const z = (Math.random() - 0.5) * (isHalo ? 0.55 : 0.22);

    homes[i * 3] = x;
    homes[i * 3 + 1] = y;
    homes[i * 3 + 2] = z;

    positions[i * 3] = x + (Math.random() - 0.5) * 1.4;
    positions[i * 3 + 1] = y + (Math.random() - 0.5) * 1.4;
    positions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.9;

    // Color assignment: right upper stroke carries the restrained violet accent
    const inVioletZone = !isLeftArm && t > 0.42 && x > 0.25;
    if (inVioletZone && Math.random() < 0.78) {
      tmp.copy(violet).lerp(bright, Math.random() * 0.3);
    } else if (Math.random() < 0.28) {
      tmp.copy(bright);
    } else {
      tmp.copy(silver).multiplyScalar(0.75 + Math.random() * 0.35);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
    phases[i] = Math.random() * Math.PI * 2;
  }

  return { positions, homes, colors, phases };
}

/**
 * Create a procedural studio reflection environment for metallic silver & violet facets.
 */
function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#050507');

  const panelGeo = new THREE.PlaneGeometry(6, 2.5);
  const keyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#F3F1F6'), side: THREE.DoubleSide });
  const keyPanel = new THREE.Mesh(panelGeo, keyMat);
  keyPanel.position.set(-3.5, 2.6, 3.2);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  const rimMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#C5C6D0'), side: THREE.DoubleSide });
  const rimPanel = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.4), rimMat);
  rimPanel.position.set(0, -3.5, 2.5);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  const violetMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8060E8'), side: THREE.DoubleSide });
  const violetPanel = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), violetMat);
  violetPanel.position.set(4.0, 2.2, 2.0);
  violetPanel.lookAt(0, 0, 0);
  envScene.add(violetPanel);

  const renderTarget = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  panelGeo.dispose();
  keyMat.dispose();
  rimMat.dispose();
  violetMat.dispose();
  return renderTarget.texture;
}

export default function ValtieraEmblem3D({ variant = 'hero', className = '' }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth || 520, 260);
    const height = Math.max(container.clientHeight || 520, 260);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0, variant === 'hero' ? 4.6 : 4.9);

    const envMap = createStudioEnvironment(renderer);
    scene.environment = envMap;

    // Studio lighting
    const ambient = new THREE.AmbientLight('#F3F1F6', 0.35);
    const keyLight = new THREE.DirectionalLight('#FFFFFF', 2.4);
    keyLight.position.set(-3, 3.5, 4);
    const fillLight = new THREE.DirectionalLight('#C5C6D0', 1.1);
    fillLight.position.set(2.5, -2.5, 3);
    const violetRim = new THREE.PointLight('#8060E8', 4.5, 10);
    violetRim.position.set(2.4, 1.8, 2.2);
    scene.add(ambient, keyLight, fillLight, violetRim);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Extruded 3D Official V Emblem with per-vertex metallic silver + violet right-stroke finish
    const shape = createValtieraVShape();
    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.065,
      bevelSize: 0.045,
      bevelSegments: 4,
      curveSegments: 24,
    });
    extrudeGeo.center();

    // Paint vertex colors so left arm & lower right are brushed silver, upper-right diagonal facet is violet
    const posAttr = extrudeGeo.attributes.position;
    const vColors = new Float32Array(posAttr.count * 3);
    const silverBase = new THREE.Color('#D4D5DF');
    const silverDark = new THREE.Color('#8A8C99');
    const violetAccent = new THREE.Color('#8060E8');
    const violetBright = new THREE.Color('#A88BFF');
    const c = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      // Diagonal facet line matching the official logo's violet cut on the right stroke
      const diag = vy - 0.55 * vx;
      if (vx > 0.14 && diag > -0.18) {
        const blend = THREE.MathUtils.clamp((diag + 0.18) / 0.55, 0, 1);
        c.copy(silverBase).lerp(violetAccent, blend);
        if (vy > 0.45) c.lerp(violetBright, 0.35);
      } else {
        const shade = THREE.MathUtils.clamp((vx + 1.2) / 2.2, 0, 1);
        c.copy(silverDark).lerp(silverBase, 0.45 + shade * 0.55);
      }
      vColors[i * 3] = c.r;
      vColors[i * 3 + 1] = c.g;
      vColors[i * 3 + 2] = c.b;
    }
    extrudeGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));

    const emblemMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      metalness: 0.92,
      roughness: 0.17,
      clearcoat: 0.55,
      clearcoatRoughness: 0.14,
      reflectivity: 1.0,
      envMapIntensity: 1.35,
    });

    const emblemMesh = new THREE.Mesh(extrudeGeo, emblemMat);
    rootGroup.add(emblemMesh);

    // Subtle precision wireframe edge accent (very restrained, 0.12 opacity)
    const edgesGeo = new THREE.EdgesGeometry(extrudeGeo, 28);
    const edgesMat = new THREE.LineBasicMaterial({
      color: '#C5C6D0',
      transparent: true,
      opacity: 0.14,
    });
    const edges = new THREE.LineSegments(edgesGeo, edgesMat);
    emblemMesh.add(edges);

    // 2. Particle Scatter System forming the V silhouette
    const particleCount = isMobile ? 850 : variant === 'hero' ? 2100 : 1400;
    const { positions, homes, colors, phases } = sampleVParticles(particleCount);
    const velocities = new Float32Array(particleCount * 3);

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const particleMat = new THREE.PointsMaterial({
      size: isMobile ? 0.026 : 0.022,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const particles = new THREE.Points(particleGeo, particleMat);
    rootGroup.add(particles);

    // Interaction state (pointer scatter + drag rotation + scroll dispersion)
    let isDragging = false;
    let isHovering = false;
    let prevPointerX = 0;
    let prevPointerY = 0;
    let targetRotX = 0.04;
    let targetRotY = -0.14;
    let rotVelX = 0;
    let rotVelY = 0;
    const pointerNDC = new THREE.Vector2(99, 99);
    let scrollDisperse = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevPointerX = e.clientX;
      prevPointerY = e.clientY;
    };
    const onPointerUp = () => {
      isDragging = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      isHovering = true;

      if (isDragging) {
        const dx = e.clientX - prevPointerX;
        const dy = e.clientY - prevPointerY;
        rotVelY = dx * 0.0065;
        rotVelX = dy * 0.0055;
        targetRotY += rotVelY;
        targetRotX = THREE.MathUtils.clamp(targetRotX + rotVelX, -0.65, 0.65);
        prevPointerX = e.clientX;
        prevPointerY = e.clientY;
      }
    };
    const onPointerLeave = () => {
      isHovering = false;
      isDragging = false;
      pointerNDC.set(99, 99);
    };
    const onScroll = () => {
      if (variant !== 'hero') return;
      const ratio = Math.min(window.scrollY / Math.max(window.innerHeight, 600), 1.2);
      scrollDisperse = ratio;
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('scroll', onScroll, { passive: true });

    const onResize = () => {
      if (!container || !renderer) return;
      const w = Math.max(container.clientWidth, 260);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation loop
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (!prefersReducedMotion) {
        // Gentle idle breathing + drag inertia
        if (!isDragging) {
          rotVelX *= 0.92;
          rotVelY *= 0.92;
          targetRotX = THREE.MathUtils.lerp(targetRotX, 0.04 + Math.sin(t * 0.55) * 0.05, 0.03);
          targetRotY += rotVelY;
          const idleY = Math.sin(t * 0.42) * 0.22 - 0.1;
          rootGroup.rotation.y = THREE.MathUtils.lerp(
            rootGroup.rotation.y,
            isHovering ? targetRotY + pointerNDC.x * 0.18 : idleY + (targetRotY + 0.14) * 0.35,
            0.05
          );
          rootGroup.rotation.x = THREE.MathUtils.lerp(
            rootGroup.rotation.x,
            isHovering ? targetRotX - pointerNDC.y * 0.12 : targetRotX,
            0.05
          );
        } else {
          rootGroup.rotation.y = THREE.MathUtils.lerp(rootGroup.rotation.y, targetRotY, 0.22);
          rootGroup.rotation.x = THREE.MathUtils.lerp(rootGroup.rotation.x, targetRotX, 0.22);
        }

        // Update particles: cursor scatter + spring return to V silhouette + scroll dispersion
        const pArr = particleGeo.attributes.position.array as Float32Array;
        const pxWorld = pointerNDC.x * 1.85;
        const pyWorld = pointerNDC.y * 1.55;
        const scatterRadius = isHovering ? 0.85 : 0.0;

        for (let i = 0; i < particleCount; i++) {
          const i3 = i * 3;
          const hx = homes[i3] * (1 + scrollDisperse * 0.55);
          const hy = homes[i3 + 1] * (1 + scrollDisperse * 0.35) + scrollDisperse * 0.3;
          const hz = homes[i3 + 2] + Math.sin(t * 1.1 + phases[i]) * 0.04;

          let px = pArr[i3];
          let py = pArr[i3 + 1];
          let pz = pArr[i3 + 2];

          // Spring toward home silhouette
          let vx = velocities[i3] + (hx - px) * 0.042;
          let vy = velocities[i3 + 1] + (hy - py) * 0.042;
          let vz = velocities[i3 + 2] + (hz - pz) * 0.042;

          // Subtle computational orbital drift
          vx += Math.cos(t * 0.8 + phases[i]) * 0.0007;
          vy += Math.sin(t * 0.9 + phases[i]) * 0.0007;

          // Pointer repulsion scatter
          if (scatterRadius > 0) {
            const dx = px - pxWorld;
            const dy = py - pyWorld;
            const distSq = dx * dx + dy * dy;
            if (distSq < scatterRadius * scatterRadius && distSq > 0.0001) {
              const dist = Math.sqrt(distSq);
              const force = (1 - dist / scatterRadius) * 0.048;
              vx += (dx / dist) * force;
              vy += (dy / dist) * force;
              vz += (Math.random() - 0.5) * force * 0.5;
            }
          }

          vx *= 0.84;
          vy *= 0.84;
          vz *= 0.84;

          px += vx;
          py += vy;
          pz += vz;

          pArr[i3] = px;
          pArr[i3 + 1] = py;
          pArr[i3 + 2] = pz;

          velocities[i3] = vx;
          velocities[i3 + 1] = vy;
          velocities[i3 + 2] = vz;
        }
        particleGeo.attributes.position.needsUpdate = true;
      }

      renderer!.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      extrudeGeo.dispose();
      edgesGeo.dispose();
      edgesMat.dispose();
      emblemMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      envMap.dispose();
      renderer?.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
    };
  }, [variant]);

  if (webglFailed) {
    return (
      <div className={`emblem-fallback ${className}`} aria-label="VALTIÉRA metallic V emblem">
        <img src="/images/valtiera-logo.png" alt="VALTIÉRA official emblem" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`emblem-3d-stage ${className}`}
      aria-label="Interactive 3D VALTIÉRA metallic V emblem"
    />
  );
}
