"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";

export type OrbSceneKind = "minimal" | "western" | "marble" | "wabi" | "grid";

function cssVar(name: string): string {
  if (typeof window === "undefined") return "#888888";
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || "#888888";
}

function OrbMesh({ scene, score }: { scene: OrbSceneKind; score: number | null }) {
  const group = useRef<THREE.Group>(null);
  const colors = useMemo(
    () => ({ accent: cssVar("--accent"), accent2: cssVar("--accent-2"), fg: cssVar("--fg") }),
    // Warna dibaca ulang hanya saat taste/mode berubah lewat key dari parent.
    [],
  );
  const energy = score == null ? 0.5 : Math.min(1, Math.max(0, score / 100));

  useFrame((state, delta) => {
    if (!group.current) return;
    group.current.rotation.y += delta * (0.15 + energy * 0.35);
    group.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.3) * 0.12;
  });

  return (
    <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.5}>
      <group ref={group}>
        {scene === "western" ? (
          <>
            <mesh>
              <dodecahedronGeometry args={[1.05, 0]} />
              <meshStandardMaterial color={colors.accent} roughness={0.85} metalness={0.05} flatShading />
            </mesh>
            <mesh rotation={[Math.PI / 2.4, 0, 0.3]}>
              <torusGeometry args={[1.45, 0.045, 12, 64]} />
              <meshStandardMaterial color={colors.accent2} roughness={0.4} metalness={0.6} />
            </mesh>
          </>
        ) : scene === "marble" ? (
          <>
            <mesh>
              <sphereGeometry args={[1.05, 48, 48]} />
              <meshStandardMaterial color={colors.fg} roughness={0.35} metalness={0.1} />
            </mesh>
            <mesh rotation={[Math.PI / 2.2, 0, -0.2]}>
              <torusGeometry args={[1.42, 0.035, 12, 72]} />
              <meshStandardMaterial color={colors.accent} roughness={0.3} metalness={0.8} />
            </mesh>
          </>
        ) : scene === "wabi" ? (
          <>
            <mesh scale={[1, 0.92, 1.05]}>
              <icosahedronGeometry args={[1.05, 1]} />
              <meshStandardMaterial color={colors.accent} roughness={1} metalness={0} flatShading />
            </mesh>
            <mesh scale={0.55 + energy * 0.3} position={[0.55, 0.5, 0.4]}>
              <icosahedronGeometry args={[0.5, 0]} />
              <meshStandardMaterial color={colors.accent2} roughness={0.9} flatShading />
            </mesh>
          </>
        ) : scene === "grid" ? (
          <>
            <mesh>
              <sphereGeometry args={[1.1, 24, 24]} />
              <meshBasicMaterial color={colors.accent} wireframe transparent opacity={0.55} />
            </mesh>
            <mesh scale={0.45 + energy * 0.35}>
              <sphereGeometry args={[0.8, 32, 32]} />
              <meshStandardMaterial color={colors.accent2} emissive={colors.accent2} emissiveIntensity={0.7} roughness={0.4} />
            </mesh>
          </>
        ) : (
          <>
            <mesh>
              <sphereGeometry args={[1.05, 48, 48]} />
              <meshStandardMaterial color={colors.accent} roughness={0.32} metalness={0.55} emissive={colors.accent} emissiveIntensity={0.08 + energy * 0.12} />
            </mesh>
            <mesh scale={0.3 + energy * 0.25} position={[0.7, 0.65, 0.55]}>
              <sphereGeometry args={[0.42, 24, 24]} />
              <meshStandardMaterial color={colors.accent2} roughness={0.5} metalness={0.3} />
            </mesh>
          </>
        )}
      </group>
    </Float>
  );
}

export function OrbScene({ scene, score, active }: { scene: OrbSceneKind; score: number | null; active: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 4.2], fov: 42 }}
      frameloop={active ? "always" : "never"}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} />
      <pointLight position={[-4, -2, 2]} intensity={0.7} color="#ffffff" />
      <OrbMesh key={scene} scene={scene} score={score} />
    </Canvas>
  );
}
