// Where does the published Windows app keep the save of a 3DS game when that is the first game it ever opens?
// It runs on GitHub's Windows, with the installed app and its own default folders. There is no game here: it opens the free
// programs of cartridge.mjs, and the 3DS one writes in its save how many times it has been started.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { idleDs, sessionsCartridge, TITLE } from './cartridge.mjs';

if (!process.env.CI || process.platform !== 'win32') throw new Error('This deletes the saves of the account: only on GitHub');
const { APPDATA, LOCALAPPDATA, RUNNER_TEMP } = process.env;
const exe = join(LOCALAPPDATA, 'sslink', 'app-0.17.0', 'ss-link.exe');
const data = join(APPDATA, 'ss-link');
const azahar = join(APPDATA, 'Azahar');
const zeros = '0'.repeat(32);
const saveIn = (folder) => join(folder, 'sdmc', 'Nintendo 3DS', zeros, zeros, 'title', ...TITLE, 'data', '00000001', 'main');
const short = (path) => path.replace(APPDATA, '%APPDATA%').replaceAll(zeros, '000…0');

const roms = join(RUNNER_TEMP, 'programs');
const shots = join(RUNNER_TEMP, 'shots');
for (const folder of [roms, shots]) mkdirSync(folder, { recursive: true });
writeFileSync(join(roms, 'Sessions.3ds'), sessionsCartridge());
writeFileSync(join(roms, 'Idle.nds'), idleDs());

const files = (folder) =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && /^main$|\.sav|\.bak/.test(f.name))
        .map((f) => join(f.parentPath, f.name))
    : [];

function show() {
  console.log(`   ${short(join(data, 'saves'))} exists: ${existsSync(join(data, 'saves')) ? 'yes' : 'NO'}`);
  const found = [...files(azahar), ...files(data)];
  for (const file of found) console.log(`   ${short(file)}  =  "${readFileSync(file, 'latin1').slice(0, 16).trim()}"`);
  if (!found.length) console.log('   no save anywhere');
}

let shot = 0;
function play(what, rom) {
  console.log(`\n== ${what}`);
  const png = join(shots, `${++shot}.png`);
  const { status, signal, error } = spawnSync(exe, [`--rom=${join(roms, rom)}`, `--screenshot=${png}`, '--after=25000'], { timeout: 120_000, encoding: 'utf8' });
  const text = existsSync(`${png}.txt`) ? readFileSync(`${png}.txt`, 'utf8').replace(/\s+/g, ' ').slice(0, 260) : '(no window)';
  console.log(`   the app closed: ${error ? error.code : (signal ?? status)} · its window said: ${text}`);
  show();
}
const clean = () => [data, azahar].forEach((folder) => rmSync(folder, { recursive: true, force: true, maxRetries: 10 }));

console.log('Before the first launch:', readdirSync(APPDATA).filter((name) => /ss-link|azahar/i.test(name)));
play('1. First launch ever, and the first game is a 3DS one', 'Sessions.3ds');
play('2. The same game again', 'Sessions.3ds');
play('3. A DS game', 'Idle.nds');
play('4. The 3DS game again', 'Sessions.3ds');

console.log('\n== 5. The way back: the file from the account, as the .sav of the app');
cpSync(saveIn(azahar), join(data, 'saves', 'Sessions.sav'));
play('5b. The 3DS game again', 'Sessions.3ds');

clean();
mkdirSync(dirname(saveIn(azahar)), { recursive: true });
writeFileSync(saveIn(azahar), 'sessions: 7     ');
console.log('\n== 6. Another player: ss-link is new, but Azahar itself has a save of that game with 7 sessions');
show();
play('6b. First launch of ss-link, with that game', 'Sessions.3ds');

clean();
mkdirSync(join(data, 'saves'), { recursive: true });
play('7. First launch again, but with an empty `saves` folder already there', 'Sessions.3ds');
