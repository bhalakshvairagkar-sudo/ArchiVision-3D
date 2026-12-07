import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

const OUT_DIR = path.resolve(process.cwd(), 'public/assets/models');
fs.mkdirSync(OUT_DIR, { recursive: true });

function pad4(len) {
  return (len + 3) & ~3;
}

/**
 * Packs a list of named Three.js parts `{ name, geometry, role, material }`
 * into a spec-compliant glTF 2.0 binary (.glb) buffer.
 */
function buildGlbFromParts(parts) {
  const nodes = [];
  const meshes = [];
  const materials = [];
  const accessors = [];
  const bufferViews = [];
  const binChunks = [];
  let byteOffset = 0;

  const pushBuffer = (typedArray, target) => {
    const raw = Buffer.from(
      typedArray.buffer,
      typedArray.byteOffset,
      typedArray.byteLength
    );
    const paddedLen = pad4(raw.byteLength);
    const buf = paddedLen === raw.byteLength ? raw : Buffer.concat([raw, Buffer.alloc(paddedLen - raw.byteLength)]);
    const viewIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: raw.byteLength,
      ...(target ? { target } : {}),
    });
    binChunks.push(buf);
    byteOffset += buf.byteLength;
    return viewIndex;
  };

  parts.forEach((part, idx) => {
    const geom = part.geometry.clone();
    if (!geom.getAttribute('normal')) {
      geom.computeVertexNormals();
    }
    const posAttr = geom.getAttribute('position');
    const normAttr = geom.getAttribute('normal');
    const posArr = new Float32Array(posAttr.array);
    const normArr = new Float32Array(normAttr.array);

    // Compute min/max for POSITION accessor (required by glTF 2.0 spec)
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < posArr.length; i += 3) {
      if (posArr[i] < min[0]) min[0] = posArr[i];
      if (posArr[i + 1] < min[1]) min[1] = posArr[i + 1];
      if (posArr[i + 2] < min[2]) min[2] = posArr[i + 2];
      if (posArr[i] > max[0]) max[0] = posArr[i];
      if (posArr[i + 1] > max[1]) max[1] = posArr[i + 1];
      if (posArr[i + 2] > max[2]) max[2] = posArr[i + 2];
    }

    const posView = pushBuffer(posArr, 34962);
    const normView = pushBuffer(normArr, 34962);

    const posAcc = accessors.length;
    accessors.push({
      bufferView: posView,
      componentType: 5126,
      count: posAttr.count,
      type: 'VEC3',
      min,
      max,
    });

    const normAcc = accessors.length;
    accessors.push({
      bufferView: normView,
      componentType: 5126,
      count: normAttr.count,
      type: 'VEC3',
    });

    const primAttributes = { POSITION: posAcc, NORMAL: normAcc };

    const uvAttr = geom.getAttribute('uv');
    if (uvAttr) {
      const uvArr = new Float32Array(uvAttr.array);
      const uvView = pushBuffer(uvArr, 34962);
      const uvAcc = accessors.length;
      accessors.push({
        bufferView: uvView,
        componentType: 5126,
        count: uvAttr.count,
        type: 'VEC2',
      });
      primAttributes.TEXCOORD_0 = uvAcc;
    }

    let indicesAcc;
    const indexAttr = geom.getIndex();
    if (indexAttr) {
      const idxArr = new Uint32Array(indexAttr.array);
      const idxView = pushBuffer(idxArr, 34963);
      indicesAcc = accessors.length;
      accessors.push({
        bufferView: idxView,
        componentType: 5125,
        count: idxArr.length,
        type: 'SCALAR',
      });
    }

    const matIndex = materials.length;
    const mat = part.material;
    const color = new THREE.Color(mat.color ?? '#cccccc');
    materials.push({
      name: `${part.role}__${part.name}`,
      pbrMetallicRoughness: {
        baseColorFactor: [color.r, color.g, color.b, mat.opacity ?? 1.0],
        metallicFactor: mat.metalness ?? 0.05,
        roughnessFactor: mat.roughness ?? 0.65,
      },
      ...(mat.transparent ? { alphaMode: 'BLEND' } : {}),
    });

    meshes.push({
      name: `${part.role}__${part.name}`,
      primitives: [
        {
          attributes: primAttributes,
          ...(indicesAcc !== undefined ? { indices: indicesAcc } : {}),
          material: matIndex,
        },
      ],
    });

    const node = {
      name: `${part.role}__${part.name}`,
      mesh: idx,
    };
    if (part.position) node.translation = part.position;
    if (part.rotation) {
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(part.rotation[0], part.rotation[1], part.rotation[2])
      );
      node.rotation = [q.x, q.y, q.z, q.w];
    }
    nodes.push(node);
    geom.dispose();
  });

  const gltf = {
    asset: { version: '2.0', generator: 'ArchiVision-3D-AssetPacker' },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: byteOffset }],
  };

  const jsonRaw = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPadLen = pad4(jsonRaw.byteLength);
  const jsonBuf =
    jsonPadLen === jsonRaw.byteLength
      ? jsonRaw
      : Buffer.concat([jsonRaw, Buffer.alloc(jsonPadLen - jsonRaw.byteLength, 0x20)]);

  const binBuf = Buffer.concat(binChunks);
  const totalLen = 12 + 8 + jsonBuf.byteLength + 8 + binBuf.byteLength;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.byteLength, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuf.byteLength, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);
}

function roundedBox(w, h, d, radius = 0.03) {
  const r = Math.min(radius, w * 0.25, d * 0.25);
  const shape = new THREE.Shape();
  const hw = w * 0.5;
  const hd = d * 0.5;
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: Math.min(0.015, h * 0.12),
    bevelSize: Math.min(0.015, r * 0.5),
    bevelSegments: 2,
    curveSegments: 4,
  });
  geom.rotateX(-Math.PI / 2);
  geom.center();
  return geom;
}

// All normalized models span approximately X:[-0.5..0.5], Y:[0..1], Z:[-0.5..0.5]
// so runtime scales cleanly by [item.dimensions[0], item.dimensions[1], item.dimensions[2]].

const sofaParts = [
  // Tapered legs
  ...[
    [-0.44, 0.07, -0.4],
    [0.44, 0.07, -0.4],
    [-0.44, 0.07, 0.4],
    [0.44, 0.07, 0.4],
  ].map((pos, i) => ({
    name: `leg-${i}`,
    role: 'secondary',
    geometry: new THREE.CylinderGeometry(0.022, 0.014, 0.14, 10),
    position: pos,
    material: { color: '#4e3322', roughness: 0.45, metalness: 0.08 },
  })),
  // Plinth base
  {
    name: 'plinth',
    role: 'secondary',
    geometry: new THREE.BoxGeometry(0.96, 0.09, 0.9),
    position: [0, 0.185, 0],
    material: { color: '#4e3322', roughness: 0.45 },
  },
  // 3 Plush segmented seat cushions
  ...[-0.29, 0, 0.29].map((x, i) => ({
    name: `seat-cushion-${i}`,
    role: 'primary',
    geometry: roundedBox(0.275, 0.18, 0.78, 0.045),
    position: [x, 0.34, 0.06],
    material: { color: '#39414a', roughness: 0.86 },
  })),
  // Upholstered backrest frame
  {
    name: 'back-frame',
    role: 'primary',
    geometry: roundedBox(0.98, 0.62, 0.19, 0.04),
    position: [0, 0.62, -0.38],
    material: { color: '#39414a', roughness: 0.86 },
  },
  // 3 Slanted back pillows
  ...[-0.29, 0, 0.29].map((x, i) => ({
    name: `back-pillow-${i}`,
    role: 'primary',
    geometry: roundedBox(0.265, 0.38, 0.13, 0.045),
    position: [x, 0.64, -0.24],
    rotation: [-0.14, 0, 0],
    material: { color: '#454e59', roughness: 0.88 },
  })),
  // Sculpted arms
  {
    name: 'arm-left',
    role: 'primary',
    geometry: roundedBox(0.11, 0.42, 0.94, 0.035),
    position: [-0.445, 0.44, 0],
    material: { color: '#39414a', roughness: 0.86 },
  },
  {
    name: 'arm-right',
    role: 'primary',
    geometry: roundedBox(0.11, 0.42, 0.94, 0.035),
    position: [0.445, 0.44, 0],
    material: { color: '#39414a', roughness: 0.86 },
  },
  // Accent throw pillows
  {
    name: 'throw-pillow-l',
    role: 'accent',
    geometry: roundedBox(0.14, 0.24, 0.07, 0.025),
    position: [-0.33, 0.56, -0.09],
    rotation: [-0.15, 0.4, 0.1],
    material: { color: '#dfd6c8', roughness: 0.88 },
  },
  {
    name: 'throw-pillow-r',
    role: 'accent',
    geometry: roundedBox(0.14, 0.24, 0.07, 0.025),
    position: [0.33, 0.56, -0.09],
    rotation: [-0.15, -0.4, -0.1],
    material: { color: '#dfd6c8', roughness: 0.88 },
  },
];

const bedParts = [
  // Timber legs
  ...[
    [-0.45, 0.08, -0.46],
    [0.45, 0.08, -0.46],
    [-0.45, 0.08, 0.46],
    [0.45, 0.08, 0.46],
  ].map((pos, i) => ({
    name: `leg-${i}`,
    role: 'secondary',
    geometry: new THREE.CylinderGeometry(0.022, 0.016, 0.16, 10),
    position: pos,
    material: { color: '#4e3322', roughness: 0.44 },
  })),
  // Bed platform & side rails
  {
    name: 'platform',
    role: 'secondary',
    geometry: new THREE.BoxGeometry(0.98, 0.12, 0.98),
    position: [0, 0.22, 0],
    material: { color: '#4e3322', roughness: 0.46 },
  },
  // Architectural slatted headboard
  {
    name: 'headboard-panel',
    role: 'secondary',
    geometry: roundedBox(1.0, 0.72, 0.07, 0.02),
    position: [0, 0.64, -0.465],
    material: { color: '#5c3c28', roughness: 0.48 },
  },
  // Upholstered headboard insert
  {
    name: 'headboard-cushion',
    role: 'primary',
    geometry: roundedBox(0.9, 0.46, 0.04, 0.025),
    position: [0, 0.66, -0.425],
    material: { color: '#d7cfc2', roughness: 0.85 },
  },
  // Plump beveled mattress
  {
    name: 'mattress',
    role: 'linen',
    geometry: roundedBox(0.9, 0.22, 0.9, 0.04),
    position: [0, 0.39, 0.02],
    material: { color: '#f3efe8', roughness: 0.9 },
  },
  // Duvet cover layer
  {
    name: 'duvet',
    role: 'primary',
    geometry: roundedBox(0.92, 0.14, 0.62, 0.04),
    position: [0, 0.46, 0.17],
    material: { color: '#dfd6c8', roughness: 0.88 },
  },
  // Textured foot runner
  {
    name: 'runner',
    role: 'accent',
    geometry: roundedBox(0.94, 0.04, 0.18, 0.015),
    position: [0, 0.535, 0.34],
    material: { color: '#5e6b68', roughness: 0.86 },
  },
  // Two pillows
  ...[-0.22, 0.22].map((x, i) => ({
    name: `pillow-${i}`,
    role: 'linen',
    geometry: roundedBox(0.35, 0.11, 0.2, 0.045),
    position: [x, 0.56, -0.3],
    rotation: [0.16, 0, 0],
    material: { color: '#f8f5ef', roughness: 0.88 },
  })),
];

const kitchenCounterParts = [
  // Toe kick
  {
    name: 'toekick',
    role: 'hardware',
    geometry: new THREE.BoxGeometry(0.98, 0.09, 0.86),
    position: [0, 0.045, -0.03],
    material: { color: '#262b33', roughness: 0.55, metalness: 0.2 },
  },
  // Main cabinetry carcass
  {
    name: 'carcass',
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.99, 0.82, 0.92),
    position: [0, 0.5, -0.02],
    material: { color: '#6b4d38', roughness: 0.48 },
  },
  // 4 Recessed shaker cabinet fronts + brushed metal pulls
  ...[-0.36, -0.12, 0.12, 0.36].flatMap((x, i) => [
    {
      name: `door-front-${i}`,
      role: 'primary',
      geometry: new THREE.BoxGeometry(0.22, 0.72, 0.025),
      position: [x, 0.5, 0.45],
      material: { color: '#7a5941', roughness: 0.46 },
    },
    {
      name: `pull-${i}`,
      role: 'hardware',
      geometry: new THREE.BoxGeometry(0.015, 0.14, 0.02),
      position: [x + (i % 2 === 0 ? 0.08 : -0.08), 0.68, 0.472],
      material: { color: '#cbd5e1', metalness: 0.88, roughness: 0.22 },
    },
  ]),
  // Bullnose stone countertop slab
  {
    name: 'countertop',
    role: 'secondary',
    geometry: roundedBox(1.0, 0.06, 0.98, 0.015),
    position: [0, 0.94, 0],
    material: { color: '#e3ded4', roughness: 0.22, metalness: 0.05 },
  },
  // Undermount stainless steel sink rim & bowl
  {
    name: 'sink-basin',
    role: 'hardware',
    geometry: new THREE.BoxGeometry(0.24, 0.02, 0.56),
    position: [-0.24, 0.975, 0.02],
    material: { color: '#94a3b8', metalness: 0.82, roughness: 0.25 },
  },
  // Swan-neck chrome mixer faucet stem + spout
  {
    name: 'faucet-post',
    role: 'hardware',
    geometry: new THREE.CylinderGeometry(0.012, 0.016, 0.16, 12),
    position: [-0.24, 1.05, -0.3],
    material: { color: '#e2e8f0', metalness: 0.92, roughness: 0.16 },
  },
  {
    name: 'faucet-spout',
    role: 'hardware',
    geometry: new THREE.CylinderGeometry(0.009, 0.009, 0.18, 10),
    position: [-0.24, 1.12, -0.22],
    rotation: [Math.PI * 0.45, 0, 0],
    material: { color: '#e2e8f0', metalness: 0.92, roughness: 0.16 },
  },
  // Glass 4-burner induction hob
  {
    name: 'cooktop',
    role: 'hardware',
    geometry: new THREE.BoxGeometry(0.28, 0.015, 0.58),
    position: [0.24, 0.975, 0.02],
    material: { color: '#111827', metalness: 0.4, roughness: 0.12 },
  },
];

const kitchenIslandParts = [
  {
    name: 'toekick',
    role: 'hardware',
    geometry: new THREE.BoxGeometry(0.9, 0.09, 0.82),
    position: [0, 0.045, 0],
    material: { color: '#262b33', roughness: 0.55 },
  },
  {
    name: 'island-core',
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.94, 0.82, 0.82),
    position: [0, 0.5, 0.04],
    material: { color: '#4e3322', roughness: 0.45 },
  },
  // Vertical wood fluting along front face
  ...Array.from({ length: 9 }, (_, i) => ({
    name: `flute-${i}`,
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.045, 0.78, 0.025),
    position: [-0.4 + i * 0.1, 0.5, 0.46],
    material: { color: '#61412c', roughness: 0.44 },
  })),
  // Waterfall stone top & side aprons
  {
    name: 'waterfall-top',
    role: 'secondary',
    geometry: roundedBox(1.0, 0.07, 0.98, 0.015),
    position: [0, 0.945, 0],
    material: { color: '#e3ded4', roughness: 0.2, metalness: 0.05 },
  },
  {
    name: 'waterfall-left',
    role: 'secondary',
    geometry: new THREE.BoxGeometry(0.035, 0.92, 0.94),
    position: [-0.482, 0.46, 0],
    material: { color: '#e3ded4', roughness: 0.2 },
  },
  {
    name: 'waterfall-right',
    role: 'secondary',
    geometry: new THREE.BoxGeometry(0.035, 0.92, 0.94),
    position: [0.482, 0.46, 0],
    material: { color: '#e3ded4', roughness: 0.2 },
  },
];

// Sculpted ceramic vessel basin using LatheGeometry
const basinProfile = [
  new THREE.Vector2(0.0, 0.0),
  new THREE.Vector2(0.14, 0.0),
  new THREE.Vector2(0.2, 0.06),
  new THREE.Vector2(0.21, 0.11),
  new THREE.Vector2(0.185, 0.11),
  new THREE.Vector2(0.175, 0.04),
  new THREE.Vector2(0.03, 0.015),
  new THREE.Vector2(0.0, 0.015),
];

const vanityParts = [
  // Floating wall-mounted vanity cabinet
  {
    name: 'cabinet',
    role: 'primary',
    geometry: roundedBox(0.96, 0.34, 0.9, 0.02),
    position: [0, 0.3, 0],
    material: { color: '#9c734e', roughness: 0.46 },
  },
  // Two drawer handles
  ...[-0.22, 0.22].map((x, i) => ({
    name: `drawer-pull-${i}`,
    role: 'hardware',
    geometry: new THREE.BoxGeometry(0.18, 0.014, 0.025),
    position: [x, 0.35, 0.46],
    material: { color: '#d4af37', metalness: 0.85, roughness: 0.24 },
  })),
  // Stone vanity slab
  {
    name: 'slab',
    role: 'secondary',
    geometry: roundedBox(0.99, 0.035, 0.94, 0.01),
    position: [0, 0.485, 0],
    material: { color: '#ece8e1', roughness: 0.2 },
  },
  // Vessel ceramic bowl
  {
    name: 'vessel-sink',
    role: 'linen',
    geometry: new THREE.LatheGeometry(basinProfile, 18),
    position: [0, 0.505, 0.05],
    material: { color: '#f8fafc', roughness: 0.14 },
  },
  // Chrome mixer tap
  {
    name: 'tap',
    role: 'hardware',
    geometry: new THREE.CylinderGeometry(0.012, 0.016, 0.14, 10),
    position: [0, 0.57, -0.22],
    material: { color: '#e2e8f0', metalness: 0.92, roughness: 0.15 },
  },
  // Framed architectural mirror
  {
    name: 'mirror-frame',
    role: 'hardware',
    geometry: new THREE.BoxGeometry(0.84, 0.42, 0.04),
    position: [0, 0.82, -0.44],
    material: { color: '#272c35', metalness: 0.72, roughness: 0.32 },
  },
  {
    name: 'mirror-glass',
    role: 'glass',
    geometry: new THREE.BoxGeometry(0.78, 0.38, 0.018),
    position: [0, 0.82, -0.415],
    material: { color: '#d9e7ef', metalness: 0.94, roughness: 0.06 },
  },
];

// Sculpted ceramic toilet pedestal via LatheGeometry
const toiletBaseProfile = [
  new THREE.Vector2(0.0, 0.0),
  new THREE.Vector2(0.22, 0.0),
  new THREE.Vector2(0.19, 0.26),
  new THREE.Vector2(0.28, 0.45),
  new THREE.Vector2(0.27, 0.5),
  new THREE.Vector2(0.2, 0.48),
  new THREE.Vector2(0.12, 0.34),
  new THREE.Vector2(0.0, 0.34),
];

const toiletParts = [
  {
    name: 'bowl-pedestal',
    role: 'linen',
    geometry: new THREE.LatheGeometry(toiletBaseProfile, 18),
    position: [0, 0, 0.08],
    material: { color: '#f8fafc', roughness: 0.16 },
  },
  {
    name: 'seat-lid',
    role: 'linen',
    geometry: roundedBox(0.56, 0.04, 0.62, 0.18),
    position: [0, 0.515, 0.08],
    material: { color: '#f1f5f9', roughness: 0.18 },
  },
  {
    name: 'cistern',
    role: 'linen',
    geometry: roundedBox(0.58, 0.46, 0.28, 0.04),
    position: [0, 0.72, -0.28],
    material: { color: '#f8fafc', roughness: 0.16 },
  },
  {
    name: 'flush-button',
    role: 'hardware',
    geometry: new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12),
    position: [0, 0.955, -0.28],
    material: { color: '#e2e8f0', metalness: 0.9, roughness: 0.16 },
  },
];

const showerParts = [
  // Low stone shower tray
  {
    name: 'tray',
    role: 'secondary',
    geometry: roundedBox(0.98, 0.06, 0.98, 0.02),
    position: [0, 0.03, 0],
    material: { color: '#d7d3cb', roughness: 0.4 },
  },
  // Linear drain strip
  {
    name: 'drain',
    role: 'hardware',
    geometry: new THREE.BoxGeometry(0.76, 0.008, 0.06),
    position: [0, 0.062, -0.34],
    material: { color: '#94a3b8', metalness: 0.85, roughness: 0.22 },
  },
  // Chrome shower riser pipe & rainfall disc
  {
    name: 'riser-pipe',
    role: 'hardware',
    geometry: new THREE.CylinderGeometry(0.015, 0.015, 0.72, 10),
    position: [0, 0.56, -0.44],
    material: { color: '#e2e8f0', metalness: 0.92, roughness: 0.16 },
  },
  {
    name: 'rain-head',
    role: 'hardware',
    geometry: new THREE.CylinderGeometry(0.14, 0.14, 0.025, 18),
    position: [0, 0.92, -0.22],
    material: { color: '#e2e8f0', metalness: 0.92, roughness: 0.16 },
  },
  // Brushed aluminum framing & tempered glass panel
  {
    name: 'frame-post',
    role: 'hardware',
    geometry: new THREE.BoxGeometry(0.03, 0.96, 0.03),
    position: [0.47, 0.5, 0.47],
    material: { color: '#334155', metalness: 0.75, roughness: 0.28 },
  },
  {
    name: 'glass-screen',
    role: 'glass',
    geometry: new THREE.BoxGeometry(0.018, 0.94, 0.95),
    position: [0.47, 0.5, 0],
    material: { color: '#bfe2f2', roughness: 0.08, metalness: 0.1, opacity: 0.34, transparent: true },
  },
];

// Normalized door leaf [X: -0.5..0.5, Y: 0..1, Z: -0.5..0.5]
const doorParts = [
  // Outer stiles + top/bottom/mid rails
  {
    name: 'stile-left',
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.14, 1.0, 0.92),
    position: [-0.43, 0.5, 0],
    material: { color: '#4e3322', roughness: 0.44 },
  },
  {
    name: 'stile-right',
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.14, 1.0, 0.92),
    position: [0.43, 0.5, 0],
    material: { color: '#4e3322', roughness: 0.44 },
  },
  {
    name: 'rail-top',
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.72, 0.08, 0.92),
    position: [0, 0.96, 0],
    material: { color: '#4e3322', roughness: 0.44 },
  },
  {
    name: 'rail-mid',
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.72, 0.09, 0.92),
    position: [0, 0.42, 0],
    material: { color: '#4e3322', roughness: 0.44 },
  },
  {
    name: 'rail-bot',
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.72, 0.1, 0.92),
    position: [0, 0.05, 0],
    material: { color: '#4e3322', roughness: 0.44 },
  },
  // Recessed inner architectural panels
  {
    name: 'panel-upper',
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.72, 0.46, 0.56),
    position: [0, 0.69, 0],
    material: { color: '#5b3c28', roughness: 0.48 },
  },
  {
    name: 'panel-lower',
    role: 'primary',
    geometry: new THREE.BoxGeometry(0.72, 0.28, 0.56),
    position: [0, 0.24, 0],
    material: { color: '#5b3c28', roughness: 0.48 },
  },
];

const ASSETS = [
  ['sofa-modern.glb', sofaParts],
  ['bed-queen.glb', bedParts],
  ['kitchen-counter.glb', kitchenCounterParts],
  ['kitchen-island.glb', kitchenIslandParts],
  ['bathroom-vanity.glb', vanityParts],
  ['bathroom-toilet.glb', toiletParts],
  ['bathroom-shower.glb', showerParts],
  ['door-architectural.glb', doorParts],
];

for (const [fileName, parts] of ASSETS) {
  const glb = buildGlbFromParts(parts);
  const fullPath = path.join(OUT_DIR, fileName);
  fs.writeFileSync(fullPath, glb);
  console.log(`Generated ${fileName} (${glb.byteLength} bytes, ${parts.length} parts)`);
}
