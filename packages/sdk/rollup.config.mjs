import typescript from '@rollup/plugin-typescript';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terser from '@rollup/plugin-terser';
import dts from 'rollup-plugin-dts';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));
const name = 'MonitorSDK'; // UMD 全局变量名

const input = 'src/index.ts';

const banner = `/*!
 * ${pkg.name} v${pkg.version}
 * ${pkg.description}
 */`;

/** JS 产物：ESM + CJS + UMD（含压缩版） */
const jsBundles = [
  {
    input,
    output: [
      // ESM
      { file: pkg.module, format: 'es', banner, sourcemap: true, exports: 'named' },
      // CJS
      { file: pkg.main, format: 'cjs', banner, sourcemap: true, exports: 'named' },
      // UMD（压缩）
      {
        file: pkg.unpkg,
        format: 'umd',
        name,
        banner,
        sourcemap: true,
        exports: 'named',
        plugins: [terser()],
      },
      // UMD（未压缩，便于调试）
      {
        file: 'dist/index.umd.js',
        format: 'umd',
        name,
        banner,
        sourcemap: true,
        exports: 'named',
      },
    ],
    plugins: [
      resolve(),
      commonjs(),
      typescript({ tsconfig: './tsconfig.json', declaration: false }),
    ],
    onwarn(warning, warn) {
      // 忽略循环依赖等无害警告
      if (warning.code === 'CIRCULAR_DEPENDENCY') return;
      warn(warning);
    },
  },
];

/** 类型声明产物 */
const dtsBundle = {
  input,
  output: [{ file: pkg.types, format: 'es' }],
  plugins: [dts()],
};

export default [...jsBundles, dtsBundle];
