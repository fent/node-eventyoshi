import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withCodSpeed } from '@codspeed/tinybench-plugin';
import { Bench } from 'tinybench';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EventYoshi = require(path.resolve(__dirname, '..'));

const makeYoshi = (count) => {
  const yoshi = new EventYoshi();
  const children = new Array(count);
  for (let i = 0; i < count; i++) {
    const ee = new EventEmitter();
    ee.compute = (x) => x + 1;
    children[i] = ee;
    yoshi.add(ee);
  }
  yoshi.proxy('compute');
  return { yoshi, children };
};

const { yoshi: yoshiEmit, children: emitChildren } = makeYoshi(20);
let emitCount = 0;
yoshiEmit.on('data', () => {
  emitCount++;
});

const { yoshi: yoshiProxy } = makeYoshi(20);

const childEmitBurst = () => {
  for (let i = 0; i < 1000; i++) {
    emitChildren[i % 20].emit('data', i);
  }
  return emitCount;
};

const yoshiEmitBurst = () => {
  for (let i = 0; i < 500; i++) {
    yoshiEmit.emit('data', i);
  }
  return emitCount;
};

const addRemoveChurn = () => {
  const yoshi = new EventYoshi();
  yoshi.on('a', () => {});
  yoshi.on('b', () => {});
  yoshi.on('c', () => {});
  const children = new Array(50);
  for (let i = 0; i < 50; i++) {
    children[i] = new EventEmitter();
    yoshi.add(children[i]);
  }
  for (let i = 0; i < 50; i++) {
    yoshi.remove(children[i]);
  }
  return yoshi.children.size;
};

const proxyCalls = () => {
  let out;
  for (let i = 0; i < 500; i++) {
    out = yoshiProxy.compute(i);
  }
  return out.length;
};

const useCodSpeed = process.argv.includes('--codspeed');
const bench = useCodSpeed
  ? withCodSpeed(new Bench())
  : new Bench({ time: 200 });

bench.add('child emit -> yoshi (1000 events, 20 children)', childEmitBurst);
bench.add('yoshi emit -> 20 children (500 events)', yoshiEmitBurst);
bench.add('add + remove 50 children (3 events)', addRemoveChurn);
bench.add('proxy method across 20 children (500 calls)', proxyCalls);

bench.runSync();
console.table(bench.table());
