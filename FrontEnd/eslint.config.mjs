import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypeScript from 'eslint-config-next/typescript';

const config = [
  ...nextCoreWebVitals,
  ...nextTypeScript,
  { ignores: ['.next/**', 'node_modules/**', 'public/mediapipe/wasm/**', 'public/virtual-try-on/draco/**'] },
];

export default config;
