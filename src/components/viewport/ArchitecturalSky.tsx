import { Environment, Lightformer } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { LightingEnvironmentConfig } from '@/engine/lighting/presets';

export function ArchitecturalSky({ env }: { env: LightingEnvironmentConfig }) {
  const uniforms = useMemo(
    () => ({
      uZenith: { value: new THREE.Color(env.skyZenithColor) },
      uHorizon: { value: new THREE.Color(env.skyHorizonColor) },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  uniforms.uZenith.value.set(env.skyZenithColor);
  uniforms.uHorizon.value.set(env.skyHorizonColor);

  return (
    <>
      {/* Smooth gradient sky dome matching architectural photography horizon */}
      <mesh scale={[110, 110, 110]}>
        <sphereGeometry args={[1, 32, 20]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={`
            varying vec3 vWorldPos;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform vec3 uZenith;
            uniform vec3 uHorizon;
            varying vec3 vWorldPos;
            void main() {
              float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
              vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* Procedural IBL reflections for realistic glass, brushed steel, stone & oiled wood */}
      <Environment
        frames={1}
        resolution={256}
        environmentIntensity={env.envIntensity}
      >
        <Lightformer
          form="rect"
          intensity={2.2}
          color={env.skyHorizonColor}
          scale={[30, 12, 1]}
          position={[0, 12, 20]}
          target={[0, 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color={env.skyZenithColor}
          scale={[30, 30, 1]}
          position={[0, 25, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#ffe2ba"
          scale={[14, 6, 1]}
          position={[-16, 4, 12]}
          target={[0, 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          color="#a8c3e0"
          scale={[18, 8, 1]}
          position={[18, 6, -14]}
          target={[0, 2, 0]}
        />
      </Environment>
    </>
  );
}
