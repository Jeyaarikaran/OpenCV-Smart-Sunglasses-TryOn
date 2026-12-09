import { useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { getFrameColorSpec, getLensStyleSpec, getMaterialSpec } from '../data/materials';
import type { EyewearPlacement } from '../geometry/eyewearAlignment';
import type { CustomizationState, EyewearDesign } from '../types/eyewear';

function svgPathToThreeShape(d: string): THREE.Shape {
  const shape = new THREE.Shape();
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)/g) ?? [];
  let i = 0;
  let cmd = 'M';

  const num = () => Number(tokens[i++] ?? 0);

  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i++];
      if (cmd === 'Z' || cmd === 'z') {
        shape.closePath();
        continue;
      }
    }
    if (cmd === 'M') {
      const x = (num() - 500) / 100;
      const y = -(num() - 220) / 100;
      shape.moveTo(x, y);
      cmd = 'L';
    } else if (cmd === 'L') {
      const x = (num() - 500) / 100;
      const y = -(num() - 220) / 100;
      shape.lineTo(x, y);
    } else if (cmd === 'Q') {
      const qx = (num() - 500) / 100;
      const qy = -(num() - 220) / 100;
      const x = (num() - 500) / 100;
      const y = -(num() - 220) / 100;
      shape.quadraticCurveTo(qx, qy, x, y);
    } else if (cmd === 'C') {
      const c1x = (num() - 500) / 100;
      const c1y = -(num() - 220) / 100;
      const c2x = (num() - 500) / 100;
      const c2y = -(num() - 220) / 100;
      const x = (num() - 500) / 100;
      const y = -(num() - 220) / 100;
      shape.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
    } else {
      i += 1;
    }
  }
  return shape;
}

function buildRimShapeFromLens(lensShape: THREE.Shape, expand: number): THREE.Shape {
  const pts = lensShape.getPoints(44);
  if (pts.length < 3) return lensShape;
  const center = new THREE.Vector2();
  for (const p of pts) center.add(p);
  center.divideScalar(pts.length);

  const outer = new THREE.Shape();
  pts.forEach((p, idx) => {
    const dir = p.clone().sub(center).normalize();
    const op = p.clone().addScaledVector(dir, expand);
    if (idx === 0) outer.moveTo(op.x, op.y);
    else outer.lineTo(op.x, op.y);
  });
  outer.closePath();
  outer.holes.push(lensShape);
  return outer;
}

interface EyewearMeshProps {
  design: EyewearDesign;
  placement: EyewearPlacement;
  custom: CustomizationState;
  viewportWidth: number;
  viewportHeight: number;
}

function EyewearMeshGroup({ design, placement, custom, viewportWidth, viewportHeight }: EyewearMeshProps) {
  const matSpec = getMaterialSpec(custom.frameMaterial);
  const fColor = getFrameColorSpec(custom.frameColor);
  const lSpec = getLensStyleSpec(custom.lensStyle);

  const geometries = useMemo(() => {
    const leftShape = svgPathToThreeShape(design.leftLensPath);
    const hasRight = design.rimStyle !== 'shield';
    const rightShape = hasRight ? svgPathToThreeShape(design.rightLensPath) : null;

    const rimExpand = Math.max(0.05, design.frameThickness / 110);
    const leftRimShape = buildRimShapeFromLens(leftShape, rimExpand);
    const rightRimShape = rightShape ? buildRimShapeFromLens(rightShape, rimExpand) : null;

    const lensExtrude = { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 };
    const frameExtrude = { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 3 };

    const leftLensGeo = new THREE.ExtrudeGeometry(leftShape, lensExtrude);
    const rightLensGeo = rightShape ? new THREE.ExtrudeGeometry(rightShape, lensExtrude) : null;
    const leftRimGeo = new THREE.ExtrudeGeometry(leftRimShape, frameExtrude);
    const rightRimGeo = rightRimShape ? new THREE.ExtrudeGeometry(rightRimShape, frameExtrude) : null;
    const bridgeGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.05, 12);
    const templeGeo = new THREE.BoxGeometry(0.09, 0.12, 3.6);
    const occluderGeo = new THREE.SphereGeometry(2.8, 32, 24);
    occluderGeo.scale(0.86, 1.18, 0.92);

    return { leftLensGeo, rightLensGeo, leftRimGeo, rightRimGeo, bridgeGeo, templeGeo, occluderGeo };
  }, [design]);

  useEffect(() => {
    return () => {
      geometries.leftLensGeo.dispose();
      geometries.rightLensGeo?.dispose();
      geometries.leftRimGeo.dispose();
      geometries.rightRimGeo?.dispose();
      geometries.bridgeGeo.dispose();
      geometries.templeGeo.dispose();
      geometries.occluderGeo.dispose();
    };
  }, [geometries]);

  // Map 2D pixel viewport center into calibrated 3D camera frustum coordinates (camera z = 14, fov = 36deg).
  const fovRad = (36 * Math.PI) / 180;
  const distZ = 14;
  const worldH = 2 * Math.tan(fovRad / 2) * distZ;
  const worldW = worldH * (Math.max(1, viewportWidth) / Math.max(1, viewportHeight));

  const worldX = ((placement.centerX / Math.max(1, viewportWidth)) - 0.5) * worldW;
  const worldY = (0.5 - (placement.centerY / Math.max(1, viewportHeight))) * worldH;
  const scaleFactor = ((placement.widthPx / Math.max(1, viewportWidth)) * worldW) / 10.0;

  const pitchRad = (-placement.pitchDeg * Math.PI) / 180;
  const yawRad = (-placement.yawDeg * Math.PI) / 180;
  const rollRad = (-placement.rollDeg * Math.PI) / 180;

  const effLensOpacity = Math.max(0.08, Math.min(0.95, custom.lensOpacity * custom.tintIntensity * lSpec.defaultAlpha));

  return (
    <group
      position={[worldX, worldY, 0]}
      rotation={[pitchRad, yawRad, rollRad]}
      scale={[scaleFactor, scaleFactor, scaleFactor]}
      visible={placement.visibilityAlpha > 0.04}
    >
      {/* Depth-only face occluder sphere positioned behind the bridge so rear temples hide behind temples */}
      <mesh geometry={geometries.occluderGeo} position={[0, -0.35, -2.75]} renderOrder={0}>
        <meshBasicMaterial colorWrite={false} depthWrite={true} />
      </mesh>

      {/* Independent Lenses */}
      <mesh geometry={geometries.leftLensGeo} position={[0, 0, 0.04]} renderOrder={2}>
        <meshPhysicalMaterial
          color={lSpec.topHex}
          roughness={lSpec.mirrored ? 0.08 : 0.16}
          metalness={lSpec.mirrored ? 0.82 : 0.12}
          clearcoat={1.0}
          transparent
          opacity={effLensOpacity * placement.visibilityAlpha}
        />
      </mesh>
      {geometries.rightLensGeo && (
        <mesh geometry={geometries.rightLensGeo} position={[0, 0, 0.04]} renderOrder={2}>
          <meshPhysicalMaterial
            color={lSpec.topHex}
            roughness={lSpec.mirrored ? 0.08 : 0.16}
            metalness={lSpec.mirrored ? 0.82 : 0.12}
            clearcoat={1.0}
            transparent
            opacity={effLensOpacity * placement.visibilityAlpha}
          />
        </mesh>
      )}

      {/* Independent Frame Rims */}
      {design.rimStyle !== 'rimless' && (
        <>
          <mesh geometry={geometries.leftRimGeo} renderOrder={1}>
            <meshPhysicalMaterial
              color={fColor.hex}
              roughness={matSpec.roughness}
              metalness={matSpec.metalness}
              clearcoat={matSpec.clearcoat}
              transparent={matSpec.frameAlpha < 1}
              opacity={matSpec.frameAlpha * placement.visibilityAlpha}
            />
          </mesh>
          {geometries.rightRimGeo && (
            <mesh geometry={geometries.rightRimGeo} renderOrder={1}>
              <meshPhysicalMaterial
                color={fColor.hex}
                roughness={matSpec.roughness}
                metalness={matSpec.metalness}
                clearcoat={matSpec.clearcoat}
                transparent={matSpec.frameAlpha < 1}
                opacity={matSpec.frameAlpha * placement.visibilityAlpha}
              />
            </mesh>
          )}
        </>
      )}

      {/* Bridge */}
      <mesh geometry={geometries.bridgeGeo} position={[0, 0.25, 0.08]} rotation={[0, 0, Math.PI / 2]} renderOrder={1}>
        <meshPhysicalMaterial
          color={fColor.hex}
          roughness={matSpec.roughness}
          metalness={matSpec.metalness}
          clearcoat={matSpec.clearcoat}
          transparent={matSpec.frameAlpha < 1}
          opacity={matSpec.frameAlpha * placement.visibilityAlpha}
        />
      </mesh>

      {/* Left & Right Temple Arms extending along -Z */}
      <mesh
        geometry={geometries.templeGeo}
        position={[(design.leftTempleAnchor[0] - 500) / 100, -(design.leftTempleAnchor[1] - 220) / 100, -1.75]}
        renderOrder={1}
      >
        <meshPhysicalMaterial
          color={fColor.hex}
          roughness={matSpec.roughness}
          metalness={matSpec.metalness}
          clearcoat={matSpec.clearcoat}
          transparent={matSpec.frameAlpha < 1}
          opacity={matSpec.frameAlpha * placement.visibilityAlpha}
        />
      </mesh>
      <mesh
        geometry={geometries.templeGeo}
        position={[(design.rightTempleAnchor[0] - 500) / 100, -(design.rightTempleAnchor[1] - 220) / 100, -1.75]}
        renderOrder={1}
      >
        <meshPhysicalMaterial
          color={fColor.hex}
          roughness={matSpec.roughness}
          metalness={matSpec.metalness}
          clearcoat={matSpec.clearcoat}
          transparent={matSpec.frameAlpha < 1}
          opacity={matSpec.frameAlpha * placement.visibilityAlpha}
        />
      </mesh>
    </group>
  );
}

export interface ThreeEyewearOverlayProps {
  design: EyewearDesign;
  placement: EyewearPlacement | null;
  custom: CustomizationState;
  viewportWidth: number;
  viewportHeight: number;
}

export function ThreeEyewearOverlay({
  design,
  placement,
  custom,
  viewportWidth,
  viewportHeight,
}: ThreeEyewearOverlayProps) {
  return (
    <div className="pointer-events-none absolute inset-0">
      <Canvas
        gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
        camera={{ position: [0, 0, 14], fov: 36, near: 0.1, far: 100 }}
        dpr={[1, 2]}
        style={{ background: 'transparent' }}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[4, 6, 10]} intensity={1.9} />
        <directionalLight position={[-5, -2, 6]} intensity={0.7} color="#22d3ee" />
        {placement && (
          <EyewearMeshGroup
            design={design}
            placement={placement}
            custom={custom}
            viewportWidth={viewportWidth}
            viewportHeight={viewportHeight}
          />
        )}
      </Canvas>
    </div>
  );
}
